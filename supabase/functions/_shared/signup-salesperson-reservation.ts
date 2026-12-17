// Reserva de vendedor do /cadastro — helpers puros compartilhados entre a edge
// pública `reserve-signup-salesperson` e o `self-register`.
//
// O navegador só conhece um token opaco (32 bytes aleatórios em base64url).
// O banco guarda apenas o SHA-256 dele; vendedor e empresa são decididos no
// servidor. Ver supabase/migrations/20261217120000_signup_salesperson_reservations.sql.

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/** Token opaco aceito do cliente (base64url de 32 bytes, sem padding). */
export function isValidReservationToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_RE.test(value);
}

/** Gera um token novo (256 bits) em base64url. */
export function generateReservationToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** SHA-256 hex do token. Token tem 256 bits de entropia, então dispensa salt. */
export async function hashReservationToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Token do body, já validado e convertido em hash (ou null). */
export async function reservationTokenHashFromBody(value: unknown): Promise<string | null> {
  return isValidReservationToken(value) ? await hashReservationToken(value) : null;
}

/**
 * Número do vendedor no formato do wa.me: só dígitos, com DDI 55 quando o
 * cadastro do vendedor veio sem DDI (mesma régua de get_landing_whatsapp_numbers).
 */
export function toWhatsAppDigits(phone: unknown): string | null {
  if (typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
}

/** Só o primeiro nome do vendedor vai para o site público. */
export function publicSalespersonName(name: unknown): string | null {
  if (typeof name !== 'string') return null;
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first ? first.slice(0, 40) : null;
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

/** UTMs conhecidas + presença de fbclid (o valor do clique não é guardado). */
export function sanitizeReservationUtm(value: unknown): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  const raw = value as Record<string, unknown>;
  for (const key of UTM_KEYS) {
    const v = raw[key];
    if (typeof v === 'string') {
      const clean = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200);
      if (clean) out[key] = clean;
    }
  }
  if (raw.has_fbclid === true) out.has_fbclid = true;
  return out;
}
