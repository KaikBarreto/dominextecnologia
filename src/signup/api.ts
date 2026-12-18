// Chamadas da página leve do /cadastro, com fetch puro (sem supabase-js no
// carregamento inicial). Só a chave pública (anon) é usada; quem decide
// vendedor, empresa e validação é sempre o servidor.
import { getAcquisitionAttribution } from '@/lib/acquisitionAttribution';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

const headers = () => ({
  apikey: ANON_KEY,
  Authorization: `Bearer ${ANON_KEY}`,
  'Content-Type': 'application/json',
});

export async function callFunction<T = Record<string, unknown>>(
  name: string,
  body: unknown,
  timeoutMs = 15000,
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

/** true = e-mail já tem conta; false = livre; null = não deu pra conferir. */
export async function isEmailTaken(email: string): Promise<boolean | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_email_available`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ _email: email }),
    });
    if (!res.ok) return null;
    const available = await res.json();
    return available === false ? true : available === true ? false : null;
  } catch {
    return null;
  }
}

/** Token opaco de 256 bits (base64url, 43 caracteres). */
export function newOpaqueToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** UTMs do último toque + presença (não o valor) do fbclid. */
export function currentUtm(): Record<string, string | boolean> {
  const touch = getAcquisitionAttribution()?.last_touch;
  if (!touch) return {};
  const utm: Record<string, string | boolean> = {};
  if (touch.source) utm.utm_source = touch.source;
  if (touch.medium) utm.utm_medium = touch.medium;
  if (touch.campaign) utm.utm_campaign = touch.campaign;
  if (touch.content) utm.utm_content = touch.content;
  if (touch.term) utm.utm_term = touch.term;
  if (touch.click_ids?.fbclid) utm.has_fbclid = true;
  return utm;
}

// ── Token do cadastro iniciado (mesmo navegador atualiza o mesmo registro) ──
const LEAD_KEY = 'dominex_signup_lead_v1';

export function leadToken(): string {
  try {
    const stored = localStorage.getItem(LEAD_KEY);
    if (stored && TOKEN_RE.test(stored)) return stored;
    const fresh = newOpaqueToken();
    localStorage.setItem(LEAD_KEY, fresh);
    return fresh;
  } catch {
    return (window as unknown as { __dnxLeadToken?: string }).__dnxLeadToken
      ??= newOpaqueToken();
  }
}

export function clearLeadToken(): void {
  try {
    localStorage.removeItem(LEAD_KEY);
  } catch {
    // ignora
  }
}

// ── Reserva do vendedor do rodízio (mesmo contrato do hook da SPA) ──────────
// Mesma chave de storage de src/hooks/useSignupSalespersonReservation.ts: quem
// passou pelos dois fluxos continua com o mesmo vendedor.
const SELLER_KEY = 'dominex_signup_seller_v1';
const SELLER_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface SellerReservation {
  token: string;
  ref: string | null;
  whatsapp: string;
}

function readSellerToken(): string | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SELLER_KEY) || 'null') as { token?: string; saved_at?: number } | null;
    if (!parsed?.token || !TOKEN_RE.test(parsed.token)) return null;
    const age = Date.now() - Number(parsed.saved_at);
    if (!(age >= 0 && age < SELLER_TTL_MS)) {
      localStorage.removeItem(SELLER_KEY);
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

function storeSellerToken(token: string, reused: boolean): void {
  try {
    if (reused && readSellerToken() === token) return;
    localStorage.setItem(SELLER_KEY, JSON.stringify({ token, saved_at: Date.now() }));
  } catch {
    // modo privado: vale só nesta aba
  }
}

interface ReserveResponse {
  status?: string;
  token?: string | null;
  ref?: string | null;
  salesperson?: { whatsapp?: string | null } | null;
}

function toReservation(data: ReserveResponse | null): SellerReservation | null {
  const whatsapp = data?.salesperson?.whatsapp?.replace(/\D/g, '');
  if (data?.status !== 'reserved' || !data.token || !TOKEN_RE.test(data.token) || !whatsapp) return null;
  return { token: data.token, ref: data.ref ?? null, whatsapp };
}

export function createSellerReservation(enabled: boolean, onChange: (r: SellerReservation | null) => void) {
  let current: SellerReservation | null = null;
  let inflight: Promise<SellerReservation | null> | null = null;
  let failed = false;

  const set = (next: SellerReservation | null) => {
    current = next;
    onChange(next);
  };

  // Restaura sem criar reserva nova (visita sem interação não gasta a vez).
  const restore = () => {
    if (!enabled) return;
    const stored = readSellerToken();
    if (!stored) return;
    inflight = callFunction<ReserveResponse>('reserve-signup-salesperson', { token: stored, restore_only: true })
      .then(({ data }) => {
        if (data?.status === 'none') {
          try { localStorage.removeItem(SELLER_KEY); } catch { /* ignora */ }
        }
        const restored = toReservation(data);
        if (restored) set(restored);
        return restored;
      })
      .finally(() => { inflight = null; });
  };

  const reserve = async (retryAfterFailure = true): Promise<SellerReservation | null> => {
    if (!enabled) return null;
    if (current) return current;
    if (inflight) {
      const pending = await inflight;
      if (pending) return pending;
    }
    if (failed && !retryAfterFailure) return null;
    const stored = readSellerToken();
    inflight = callFunction<ReserveResponse>('reserve-signup-salesperson', {
      token: stored,
      restore_only: false,
      utm: currentUtm(),
    }).then(({ data }) => {
      const result = toReservation(data);
      if (result) {
        storeSellerToken(result.token, result.token === stored);
        set(result);
      } else {
        failed = true;
      }
      return result;
    }).finally(() => { inflight = null; });
    return inflight;
  };

  return { restore, reserve, get: () => current };
}
