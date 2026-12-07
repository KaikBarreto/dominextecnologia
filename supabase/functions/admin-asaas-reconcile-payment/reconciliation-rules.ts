import { resolveChargeTerms } from "../create-asaas-payment/billing-rules.ts";

export interface ReconciliationBillingContext {
  billing_cycle?: string | null;
  pending_subscription_value?: number | null;
}

export interface LegacyAuthorizationRow {
  id?: string | null;
  asaas_payment_id?: string | null;
  created_at?: string | null;
}

export interface CheckoutAttemptAuthorizationRow {
  id?: string | null;
  asaas_authorization_id?: string | null;
  asaas_payment_id?: string | null;
  checkout_status?: string | null;
  created_at?: string | null;
}

export interface ReconciliationAuthorizationCandidate {
  authorizationId: string;
  source: "checkout_attempt" | "legacy_payment";
  sourceId: string;
  attemptId: string | null;
  linkedPaymentId: string | null;
  createdAt: string | null;
}

const RECOVERABLE_CHECKOUT_STATUSES = new Set([
  "PENDING",
  "CREATED",
  "ACTIVE",
  "COMPLETED",
]);

function nonEmptyText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Reúne a fonte canônica atual (tentativas de checkout) e o formato legado,
 * priorizando a tentativa quando a mesma autorização aparece nas duas tabelas.
 */
export function resolveAuthorizationCandidates(
  checkoutAttempts: CheckoutAttemptAuthorizationRow[],
  legacyRows: LegacyAuthorizationRow[],
): ReconciliationAuthorizationCandidate[] {
  const candidates = new Map<string, ReconciliationAuthorizationCandidate>();

  for (const row of checkoutAttempts) {
    const authorizationId = nonEmptyText(row.asaas_authorization_id);
    const sourceId = nonEmptyText(row.id);
    const checkoutStatus = nonEmptyText(row.checkout_status)?.toUpperCase();
    if (
      !authorizationId || !sourceId || !checkoutStatus ||
      !RECOVERABLE_CHECKOUT_STATUSES.has(checkoutStatus)
    ) continue;

    candidates.set(authorizationId, {
      authorizationId,
      source: "checkout_attempt",
      sourceId,
      attemptId: sourceId,
      linkedPaymentId: nonEmptyText(row.asaas_payment_id),
      createdAt: nonEmptyText(row.created_at),
    });
  }

  for (const row of legacyRows) {
    const authorizationId = nonEmptyText(row.asaas_payment_id);
    const sourceId = nonEmptyText(row.id);
    if (
      !authorizationId || !sourceId || authorizationId.startsWith("pay_") ||
      authorizationId.startsWith("sub_") || candidates.has(authorizationId)
    ) continue;

    candidates.set(authorizationId, {
      authorizationId,
      source: "legacy_payment",
      sourceId,
      attemptId: null,
      linkedPaymentId: null,
      createdAt: nonEmptyText(row.created_at),
    });
  }

  return [...candidates.values()].sort((left, right) =>
    (right.createdAt ?? "").localeCompare(left.createdAt ?? "")
  );
}

/**
 * Espelha a formação do valor feita no checkout, sem confiar no valor enviado
 * pelo cliente. `effectiveMonthlyValue` vem da RPC canônica, que já considera
 * preço personalizado e promoções itemizadas ativas.
 */
export function resolveExpectedReconciliationAmount(
  company: ReconciliationBillingContext,
  effectiveMonthlyValue: unknown,
): number | null {
  const pendingRenewalValue = Number(company.pending_subscription_value) || 0;
  const monthlyBase = pendingRenewalValue > 0
    ? pendingRenewalValue
    : Number(effectiveMonthlyValue) || 0;

  if (!(monthlyBase > 0)) return null;

  return resolveChargeTerms(
    "PIX",
    company.billing_cycle === "yearly" ? "yearly" : "monthly",
    monthlyBase,
    monthlyBase,
  ).expectedAmount;
}
