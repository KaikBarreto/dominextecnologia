// Reserva pública do vendedor do rodízio para o visitante do /cadastro.
//
// Pública (sem JWT): o visitante ainda não tem conta. A edge é a única fronteira:
//   • o cliente manda só o token opaco que já tinha (ou nada) + UTMs;
//   • o vendedor sai do MESMO rodízio do self-register, dentro da RPC
//     service-role `reserve_signup_salesperson` (nunca do payload);
//   • a resposta expõe apenas o primeiro nome e o WhatsApp comercial do
//     vendedor, o código curto da reserva e o token — nunca o id do vendedor;
//   • rate limit por hash com salt do IP (60 chamadas/h, 10 reservas novas/h).
//
// `restore_only=true` (carregamento da página) devolve a reserva válida e nunca
// cria outra: visita sem interação não gasta a vez de nenhum vendedor.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';
import {
  generateReservationToken,
  hashReservationToken,
  isValidReservationToken,
  publicSalespersonName,
  sanitizeReservationUtm,
  toWhatsAppDigits,
} from '../_shared/signup-salesperson-reservation.ts';

const readClientIp = (req: Request): string | null => {
  const candidates = [
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
    req.headers.get('cf-connecting-ip')?.trim(),
    req.headers.get('x-real-ip')?.trim(),
  ];
  const ip = candidates.find((candidate) => candidate && candidate.length <= 64) ?? '';
  return ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null;
};

const hashIp = async (ip: string): Promise<string> => {
  const salt = Deno.env.get('SELF_REGISTER_RATE_LIMIT_SALT')
    ?? Deno.env.get('LEAD_CAPTURE_IP_SALT')
    ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    ?? '';
  if (!salt) throw new Error('rate_limit_salt_unavailable');
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${salt}\0signup-seller-ip\0${ip}`),
  );
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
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

  const restoreOnly = body.restore_only === true;
  const incomingToken = isValidReservationToken(body.token) ? body.token : null;
  // Sem token não há o que restaurar: responde sem tocar no banco.
  if (restoreOnly && !incomingToken) return json({ status: 'none' });

  const clientIp = readClientIp(req);
  // Sem IP identificável não há como limitar abuso → falha fechado (o site
  // cai no WhatsApp oficial e o cadastro segue no rodízio normal).
  if (!clientIp) return json({ status: 'unavailable' });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const newToken = restoreOnly ? null : generateReservationToken();
    const { data, error } = await supabaseAdmin.rpc('reserve_signup_salesperson', {
      p_token_hash: incomingToken ? await hashReservationToken(incomingToken) : null,
      p_new_token_hash: newToken ? await hashReservationToken(newToken) : null,
      p_ip_hash: await hashIp(clientIp),
      p_utm: sanitizeReservationUtm(body.utm),
      p_restore_only: restoreOnly,
    });

    if (error) {
      console.error('[reserve-signup-salesperson] Falha na RPC:', error.message);
      return json({ status: 'unavailable' });
    }

    const result = (data ?? {}) as Record<string, unknown>;
    if (result.status === 'rate_limited') return json({ status: 'rate_limited' }, 429);
    if (result.status !== 'reserved') {
      // none / no_salesperson / invalid: o front usa o WhatsApp oficial.
      return json({ status: result.status === 'none' ? 'none' : 'unavailable' });
    }

    const whatsapp = toWhatsAppDigits(result.salesperson_phone);
    if (!whatsapp) {
      console.error('[reserve-signup-salesperson] Vendedor reservado sem WhatsApp válido.');
      return json({ status: 'unavailable' });
    }

    return json({
      status: 'reserved',
      // Reserva reaproveitada devolve o MESMO token que o navegador mandou.
      token: result.reused === true ? incomingToken : newToken,
      ref: typeof result.ref_code === 'string' ? result.ref_code : null,
      salesperson: {
        name: publicSalespersonName(result.salesperson_name),
        whatsapp,
      },
    });
  } catch (err) {
    console.error('[reserve-signup-salesperson] Erro interno:', err instanceof Error ? err.message : 'desconhecido');
    return json({ status: 'unavailable' });
  }
});
