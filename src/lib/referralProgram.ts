import { supabase } from "@/integrations/supabase/client";

/**
 * Indique e Ganhe v2 — tipos e chamadas das RPCs.
 * Regras e valores vêm do servidor (`referral_program_rules`, extrato em
 * `referral_credit_entries`); a tela só apresenta.
 */

export interface ReferralRules {
  monthly_percent: number;
  yearly_percent: number;
  renewal_limit_percent: number;
  guarantee_days: number;
}

export type ReferralStatus =
  | "awaiting_payment"
  | "in_guarantee"
  | "released"
  | "cancelled"
  | "legacy_rewarded";

export type ReferralEntryKind = "credit" | "usage" | "reversal" | "adjustment";

export interface ReferralItem {
  id: string;
  company_name: string;
  status: ReferralStatus;
  program_version: number;
  created_at: string;
  paid_at: string | null;
  releases_at: string | null;
  referred_cycle: "monthly" | "yearly" | null;
  referred_discount_percent: number | null;
  contract_installments: number | null;
  credit_amount: number;
}

export interface ReferralEntry {
  id: string;
  kind: ReferralEntryKind;
  amount: number;
  available_at: string;
  created_at: string;
  notes: string | null;
  source_amount: number | null;
  percent_applied: number | null;
  company_name?: string | null;
}

export interface ReferralBalance {
  available: number;
  pending: number;
  earned: number;
  used: number;
}

export interface MyReferralProgram {
  referral_code: string | null;
  billing_cycle: string | null;
  rules: ReferralRules;
  balance: ReferralBalance;
  referrals: ReferralItem[];
  entries: ReferralEntry[];
}

export interface AdminReferralItem extends Omit<ReferralItem, "company_name"> {
  raw_status: string;
  cancel_reason: string | null;
  referrer_company_id: string;
  referrer_name: string | null;
  referred_company_id: string;
  referred_name: string | null;
  referred_billing_cycle: string | null;
  referred_subscription_value: number | null;
  referred_subscription_status: string | null;
}

export interface AdminReferralBalance {
  company_id: string;
  company_name: string;
  billing_cycle: string | null;
  subscription_value: number | null;
  subscription_expires_at: string | null;
  available: number;
  pending: number;
  used: number;
}

export interface AdminReferralEntry extends ReferralEntry {
  company_id: string;
  charge_reference: string | null;
  company_payment_id: string | null;
}

export interface AdminReferralOverview {
  rules: ReferralRules;
  referrals: AdminReferralItem[];
  balances: AdminReferralBalance[];
  entries: AdminReferralEntry[];
}

type RpcResult = { data: unknown; error: { message: string } | null };
type RpcClient = { rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<RpcResult> };

/** As RPCs novas ainda não estão nos tipos gerados; o contrato está acima. */
async function callRpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as RpcClient).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

const toNumber = (value: unknown) => Number(value ?? 0) || 0;

function normalizeBalance(balance: Partial<Record<keyof ReferralBalance, unknown>> | null | undefined): ReferralBalance {
  return {
    available: toNumber(balance?.available),
    pending: toNumber(balance?.pending),
    earned: toNumber(balance?.earned),
    used: toNumber(balance?.used),
  };
}

export async function fetchMyReferralProgram(): Promise<MyReferralProgram> {
  const data = await callRpc<MyReferralProgram>("referral_my_program");
  return {
    ...data,
    balance: normalizeBalance(data.balance),
    referrals: (data.referrals ?? []).map((r) => ({ ...r, credit_amount: toNumber(r.credit_amount) })),
    entries: (data.entries ?? []).map((e) => ({ ...e, amount: toNumber(e.amount) })),
  };
}

export async function fetchAdminReferralOverview(): Promise<AdminReferralOverview> {
  const data = await callRpc<AdminReferralOverview>("admin_referral_overview");
  return {
    ...data,
    referrals: (data.referrals ?? []).map((r) => ({ ...r, credit_amount: toNumber(r.credit_amount) })),
    balances: (data.balances ?? []).map((b) => ({
      ...b,
      available: toNumber(b.available),
      pending: toNumber(b.pending),
      used: toNumber(b.used),
    })),
    entries: (data.entries ?? []).map((e) => ({ ...e, amount: toNumber(e.amount) })),
  };
}

export const adminReferralActions = {
  link: (referrerCompanyId: string, referredCompanyId: string) =>
    callRpc<string>("admin_referral_link", {
      p_referrer_company_id: referrerCompanyId,
      p_referred_company_id: referredCompanyId,
    }),
  registerUsage: (args: { companyId: string; amount: number; chargeAmount: number; chargeReference: string; notes?: string }) =>
    callRpc<string>("admin_referral_register_usage", {
      p_company_id: args.companyId,
      p_amount: args.amount,
      p_charge_amount: args.chargeAmount,
      p_charge_reference: args.chargeReference,
      p_notes: args.notes ?? null,
    }),
  adjust: (companyId: string, amount: number, notes: string) =>
    callRpc<string>("admin_referral_adjust", { p_company_id: companyId, p_amount: amount, p_notes: notes }),
  cancel: (referralId: string, reason: string) =>
    callRpc<void>("admin_referral_cancel", { p_referral_id: referralId, p_reason: reason }),
  reprocess: (referralId: string) =>
    callRpc<Array<{ payment_id: string; result: string }>>("admin_referral_reprocess", { p_referral_id: referralId }),
};

export async function lookupReferralCode(code: string): Promise<{ company_name: string; rules: ReferralRules } | null> {
  const trimmed = code.trim();
  if (trimmed.length < 4) return null;
  return callRpc<{ company_name: string; rules: ReferralRules } | null>("referral_code_lookup", { p_code: trimmed });
}

export function buildReferralLink(code: string, origin = typeof window !== "undefined" ? window.location.origin : "") {
  return `${origin}/cadastro?ref=${encodeURIComponent(code)}`;
}

/** Quanto do saldo abate de uma cobrança, respeitando o teto do programa. */
export function referralUsageForCharge(available: number, chargeAmount: number, limitPercent: number) {
  const availableCents = Math.max(0, Math.round(available * 100));
  const limitCents = Math.floor(Math.max(0, Math.round(chargeAmount * 100)) * limitPercent / 100);
  return Math.min(availableCents, limitCents) / 100;
}

/** Rótulos em português (painel admin, que não é traduzido). A tela do cliente usa i18n. */
export const REFERRAL_STATUS_META: Record<ReferralStatus, { label: string; className: string }> = {
  awaiting_payment: { label: "Aguardando contratação", className: "bg-slate-600 text-white" },
  in_guarantee: { label: "Em garantia", className: "bg-amber-500 text-white" },
  released: { label: "Crédito liberado", className: "bg-emerald-600 text-white" },
  cancelled: { label: "Cancelada", className: "bg-red-600 text-white" },
  legacy_rewarded: { label: "Régua antiga", className: "bg-zinc-500 text-white" },
};

export const REFERRAL_ENTRY_META: Record<ReferralEntryKind, { label: string; className: string }> = {
  credit: { label: "Crédito", className: "bg-emerald-600 text-white" },
  usage: { label: "Usado na renovação", className: "bg-blue-600 text-white" },
  reversal: { label: "Estorno", className: "bg-red-600 text-white" },
  adjustment: { label: "Ajuste", className: "bg-violet-600 text-white" },
};

export const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
