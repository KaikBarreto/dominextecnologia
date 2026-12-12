import type { ProposalTotals } from "@/lib/publicProposal";

export type ProposalBillingPeriod = "annual" | "biennial";
export const BIENNIAL_DISCOUNT_PERCENT = 25;
const cents = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;
export const proposalPeriodLabels = (
  period: ProposalBillingPeriod = "annual",
) =>
  period === "biennial"
    ? {
        months: 24,
        name: "Bianual",
        plan: "Plano bianual",
        suffix: "/24 meses",
        savings: "em 24 meses",
      }
    : {
        months: 12,
        name: "Anual",
        plan: "Plano anual",
        suffix: "/ano",
        savings: "por ano",
      };

export interface ProposalTerm {
  full: number;
  total: number;
  savings: number;
  discount: number;
  discountPercent: number;
  pixInstallment: number;
}

/** O mensal negociado da Dominex continua sendo a base da condição de prazo. */
export function quoteProposalPeriod(
  totals: ProposalTotals,
  period: ProposalBillingPeriod = "annual",
): ProposalTerm {
  if (period === "annual")
    return {
      full: totals.yearlyNegotiatedBase,
      total: totals.yearlyDiscounted,
      savings: totals.savings,
      discount: totals.annualDiscountAmount,
      discountPercent:
        totals.yearlyNegotiatedBase > 0
          ? cents(
              (totals.annualDiscountAmount / totals.yearlyNegotiatedBase) * 100,
            )
          : 0,
      pixInstallment: totals.pixInstallment,
    };
  const full = cents(totals.monthly * 24);
  const discount = cents((full * BIENNIAL_DISCOUNT_PERCENT) / 100);
  const total = cents(full - discount);
  return {
    full,
    total,
    discount,
    discountPercent: BIENNIAL_DISCOUNT_PERCENT,
    savings: cents(totals.monthlyFull * 24 - total),
    pixInstallment: cents(total / totals.installments),
  };
}

/** Distribuição em centavos preserva a soma, inclusive descontos em reais globais. */
export function allocateProposalAmount(
  total: number,
  monthlyPrices: number[],
): number[] {
  const weight = monthlyPrices.reduce(
    (sum, value) => sum + Math.max(0, value),
    0,
  );
  if (!weight) return monthlyPrices.map(() => 0);
  const target = Math.round(total * 100);
  const shares = monthlyPrices.map(
    (value) => (target * Math.max(0, value)) / weight,
  );
  const allocated = shares.map(Math.floor);
  const remainder = target - allocated.reduce((sum, value) => sum + value, 0);
  const order = shares
    .map((value, index) => ({ index, rest: value - allocated[index] }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (let i = 0; i < remainder; i++)
    allocated[order[i % order.length].index]++;
  return allocated.map((value) => value / 100);
}
