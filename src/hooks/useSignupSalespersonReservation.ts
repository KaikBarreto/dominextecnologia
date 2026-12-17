import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getAcquisitionAttribution } from '@/lib/acquisitionAttribution';

// Reserva do vendedor do rodízio para o visitante do /cadastro.
//
// Regra (um lead = um vendedor): o vendedor é sorteado no servidor, pelo MESMO
// rodízio do self-register, na primeira intenção do visitante (clique no float
// do WhatsApp, primeiro campo digitado ou envio do cadastro). Daí em diante o
// float mostra o WhatsApp dessa pessoa e a empresa nasce com ela.
//
// O navegador guarda só o token opaco devolvido pela edge (7 dias). Nunca o id
// do vendedor: quem decide vendedor e empresa é sempre o servidor.

const STORAGE_KEY = 'dominex_signup_seller_v1';
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export interface SignupSalespersonReservation {
  token: string;
  ref: string | null;
  salespersonName: string | null;
  whatsapp: string;
}

interface StoredToken {
  token: string;
  saved_at: number;
}

interface EdgeResponse {
  status?: string;
  token?: string | null;
  ref?: string | null;
  salesperson?: { name?: string | null; whatsapp?: string | null } | null;
}

function readStoredToken(): string | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as StoredToken | null;
    if (!parsed || !TOKEN_RE.test(parsed.token ?? '')) return null;
    const age = Date.now() - Number(parsed.saved_at);
    if (!(age >= 0 && age < TTL_MS)) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

function storeToken(token: string, keepOriginalDate: boolean): void {
  try {
    if (keepOriginalDate && readStoredToken() === token) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, saved_at: Date.now() } satisfies StoredToken));
  } catch {
    // modo privado/sem storage: a reserva vale só nesta aba
  }
}

function clearStoredToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignora
  }
}

/** UTMs do último toque + presença (não o valor) do fbclid. */
function currentUtm(): Record<string, string | boolean> {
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

async function callEdge(token: string | null, restoreOnly: boolean): Promise<EdgeResponse | null> {
  try {
    const { data, error } = await supabase.functions.invoke('reserve-signup-salesperson', {
      body: { token, restore_only: restoreOnly, utm: restoreOnly ? undefined : currentUtm() },
    });
    if (error || !data || typeof data !== 'object') return null;
    return data as EdgeResponse;
  } catch {
    return null;
  }
}

function toReservation(data: EdgeResponse | null): SignupSalespersonReservation | null {
  if (data?.status !== 'reserved' || !data.token || !TOKEN_RE.test(data.token)) return null;
  const whatsapp = data.salesperson?.whatsapp?.replace(/\D/g, '');
  if (!whatsapp) return null;
  return {
    token: data.token,
    ref: data.ref ?? null,
    salespersonName: data.salesperson?.name ?? null,
    whatsapp,
  };
}

/**
 * @param enabled false quando o cadastro veio por link de vendedor: o lead já
 * tem dono e o rodízio não pode ser consumido.
 */
export function useSignupSalespersonReservation(enabled: boolean) {
  const [reservation, setReservation] = useState<SignupSalespersonReservation | null>(null);
  const reservationRef = useRef<SignupSalespersonReservation | null>(null);
  const inflight = useRef<Promise<SignupSalespersonReservation | null> | null>(null);
  const failedOnce = useRef(false);

  const apply = useCallback((next: SignupSalespersonReservation | null) => {
    reservationRef.current = next;
    setReservation(next);
  }, []);

  // Volta de outro dia no mesmo navegador: restaura sem criar reserva nova
  // (visita sem interação nunca avança o rodízio).
  useEffect(() => {
    if (!enabled) return;
    const stored = readStoredToken();
    if (!stored) return;
    let cancelled = false;
    const run = (async () => {
      const data = await callEdge(stored, true);
      if (data?.status === 'none') clearStoredToken();
      const restored = toReservation(data);
      if (!cancelled && restored) apply(restored);
      return restored;
    })();
    inflight.current = run;
    run.finally(() => {
      if (inflight.current === run) inflight.current = null;
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, apply]);

  /**
   * Garante a reserva (idempotente). `retryAfterFailure=false` evita chamar a
   * edge a cada tecla quando a primeira tentativa já não achou vendedor.
   */
  const reserve = useCallback(
    async (retryAfterFailure = true): Promise<SignupSalespersonReservation | null> => {
      if (!enabled) return null;
      if (reservationRef.current) return reservationRef.current;
      if (inflight.current) {
        const pending = await inflight.current;
        if (pending) return pending;
      }
      if (failedOnce.current && !retryAfterFailure) return null;

      const run = (async () => {
        const stored = readStoredToken();
        const result = toReservation(await callEdge(stored, false));
        if (result) {
          storeToken(result.token, result.token === stored);
          apply(result);
        } else {
          failedOnce.current = true;
        }
        return result;
      })();
      inflight.current = run;
      try {
        return await run;
      } finally {
        if (inflight.current === run) inflight.current = null;
      }
    },
    [enabled, apply],
  );

  return { reservation, reserve };
}
