import type { ProposalTotals } from '@/lib/publicProposal';
import { quoteProposalPeriod, type ProposalBillingPeriod } from './period';

export type ProposalReferralCycle = 'monthly' | ProposalBillingPeriod;

/** Prévia comercial exclusiva do simulador; não é a regra da cobrança em produção. */
export const PROPOSAL_REFERRAL_PERCENT: Record<ProposalReferralCycle, number> = {
  monthly: 30,
  annual: 10,
  biennial: 5,
};
export const PROPOSAL_REFERRAL_RENEWAL_LIMIT_PERCENT = 50;

const toCents = (value: number) => Math.round(value * 100);

function cycleTotal(totals: ProposalTotals, cycle: ProposalReferralCycle): number {
  return cycle === 'monthly' ? totals.monthly : quoteProposalPeriod(totals, cycle).total;
}

/**
 * Uma nova empresa com a mesma configuração da proposta. Os descontos comerciais
 * vêm da cotação canônica da Dominex. Só o benefício extra
 * é calculado aqui, em centavos, sem confundir parcela com total do contrato.
 */
export function simulateProposalReferral(
  totals: ProposalTotals,
  referredCycle: ProposalReferralCycle,
  referrerCycle: ProposalReferralCycle,
) {
  const referredTotal = toCents(cycleTotal(totals, referredCycle));
  const renewalTotal = toCents(cycleTotal(totals, referrerCycle));
  const extraDiscount = Math.round(referredTotal * PROPOSAL_REFERRAL_PERCENT[referredCycle] / 100);
  const renewalLimit = Math.floor(renewalTotal * PROPOSAL_REFERRAL_RENEWAL_LIMIT_PERCENT / 100);
  const appliedCredit = Math.min(extraDiscount, renewalLimit);

  return {
    referred: {
      total: referredTotal / 100,
      extraDiscount: extraDiscount / 100,
      firstPayment: (referredTotal - extraDiscount) / 100,
    },
    referrer: {
      total: renewalTotal / 100,
      credit: extraDiscount / 100,
      appliedCredit: appliedCredit / 100,
      nextPayment: (renewalTotal - appliedCredit) / 100,
      remainingCredit: (extraDiscount - appliedCredit) / 100,
    },
  };
}
