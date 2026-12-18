// Cadastro iniciado (/cadastro): grava o contato assim que o WhatsApp fica
// completo e válido, e atualiza o mesmo registro a cada campo válido.
//
// Pública (o visitante ainda não tem conta). Fronteira de segurança:
//   • honeypot: campo `website` preenchido = robô → responde ok sem gravar;
//   • rate limit por hash com salt do IP (60 chamadas/h, 10 registros novos/h);
//   • o servidor valida e normaliza cada campo; campo inválido é descartado
//     (nunca grava texto parcial) e o vendedor sai do servidor (dono atual >
//     reserva do rodízio), nunca do payload;
//   • resposta devolve só o id do registro (eventID do pixel) e se foi criado.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';
import { reservationTokenHashFromBody, sanitizeReservationUtm } from '../_shared/signup-salesperson-reservation.ts';
import { sanitizeSignupLeadInput } from '../_shared/signup-lead.ts';

const readClientIp = (req: Request): string | null => {
  const candidates = [
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
    req.headers.get('cf-connecting-ip')?.trim(),
    req.headers.get('x-real-ip')?.trim(),
  ];
  const ip = candidates.find((candidate) => candidate && candidate.length <= 64) ?? '';
  return ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null;
};

const sha256Hex = async (value: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

const hashIp = async (ip: string): Promise<string> => {
  const salt = Deno.env.get('SELF_REGISTER_RATE_LIMIT_SALT')
    ?? Deno.env.get('LEAD_CAPTURE_IP_SALT')
    ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    ?? '';
  if (!salt) throw new Error('rate_limit_salt_unavailable');
  return sha256Hex(`${salt}\0signup-lead-ip\0${ip}`);
};

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  // Honeypot: humano nunca vê o campo. Robô recebe "ok" e nada é gravado.
  if (typeof body.website === 'string' && body.website.trim() !== '') return json({ status: 'saved' });

  const input = sanitizeSignupLeadInput(body);
  if (!input) return json({ status: 'invalid' }, 400);

  const clientIp = readClientIp(req);
  if (!clientIp) return json({ status: 'unavailable' });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const { data, error } = await supabaseAdmin.rpc('upsert_signup_lead', {
      p_token_hash: await sha256Hex(input.token),
      p_ip_hash: await hashIp(clientIp),
      p_phone: input.phone,
      p_country_code: input.countryCode,
      p_contact_name: input.contactName,
      p_email: input.email,
      p_company_name: input.companyName,
      p_stage: input.stage,
      p_utm: sanitizeReservationUtm(body.utm),
      p_reservation_token_hash: await reservationTokenHashFromBody(body.reservation_token),
    });
    if (error) {
      console.error('[signup-lead] Falha na RPC:', error.message);
      return json({ status: 'unavailable' });
    }
    const result = (data ?? {}) as Record<string, unknown>;
    if (result.status === 'rate_limited') return json({ status: 'rate_limited' }, 429);
    if (result.status !== 'saved') return json({ status: 'invalid' }, 400);
    return json({
      status: 'saved',
      lead_id: typeof result.lead_id === 'string' ? result.lead_id : null,
      created: result.created === true,
    });
  } catch (err) {
    console.error('[signup-lead] Erro interno:', err instanceof Error ? err.message : 'desconhecido');
    return json({ status: 'unavailable' });
  }
});
