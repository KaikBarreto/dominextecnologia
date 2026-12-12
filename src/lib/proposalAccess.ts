import { supabase } from "@/integrations/supabase/client";

// RPCs deliberately do not accept a caller identity or a role from the browser.
const rpc = supabase.rpc.bind(supabase) as unknown as (
  name: "can_access_proposals" | "get_proposal_access_grant" | "set_proposal_access",
  args?: { p_user_id: string; p_allowed?: boolean },
) => PromiseLike<{ data: unknown; error: unknown }>;

export async function canAccessProposals(): Promise<boolean> {
  const { data, error } = await rpc("can_access_proposals");
  if (error) throw new Error("Não foi possível confirmar a permissão de propostas.");
  return data === true;
}
export async function getProposalAccessGrant(userId: string): Promise<boolean> {
  const { data, error } = await rpc("get_proposal_access_grant", { p_user_id: userId });
  if (error) throw new Error("Não foi possível consultar a permissão de propostas.");
  return data === true;
}
export async function setProposalAccess(userId: string, allowed: boolean): Promise<void> {
  const { error } = await rpc("set_proposal_access", { p_user_id: userId, p_allowed: allowed });
  if (error) throw new Error("Não foi possível atualizar a permissão de propostas.");
}

const RETURN_KEY = "proposal-login-return";
export function rememberProposalReturnTo(value: string): void {
  if (/^\/proposta(?:[?#]|$)/.test(value) && value.length <= 16384) {
    try { sessionStorage.setItem(RETURN_KEY, value); } catch { /* Login still works without session storage. */ }
  }
}
/** Only a known local simulator route is accepted; mandatory auth screens win. */
export function proposalLoginDestination(fallback: string): string {
  if (["/force-password-change", "/redefinir-senha", "/alterar-senha"].includes(fallback)) return fallback;
  try {
    const value = sessionStorage.getItem(RETURN_KEY);
    return value && /^\/proposta(?:[?#]|$)/.test(value) && value.length <= 16384 ? value : fallback;
  } catch { return fallback; }
}
export function clearProposalReturnTo(): void {
  try { sessionStorage.removeItem(RETURN_KEY); } catch { /* Optional navigation preference. */ }
}
