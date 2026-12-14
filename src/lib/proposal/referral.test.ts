import { describe, expect, it } from 'vitest';
import { calculateProposalTotals, createProposalUnit } from '@/lib/publicProposal';
import { simulateProposalReferral, type ProposalReferralCycle } from './referral';

const unit = createProposalUnit('Matriz', 'start');
const totals = (price = 547, installments = 3) => calculateProposalTotals(
  [unit], [{ code: 'start', price }], [], 0,
  { monthlyDiscount: { mode: 'amount', value: 150 }, installments },
);

describe('indicação na proposta Dominex', () => {
  const cases: [ProposalReferralCycle, ProposalReferralCycle, number, number, number, number][] = [
    // indicado, indicante, primeira cobrança, crédito usado, renovação, saldo
    ['monthly', 'monthly', 277.9, 119.1, 277.9, 0],
    ['monthly', 'annual', 277.9, 119.1, 3692.1, 0],
    ['monthly', 'biennial', 277.9, 119.1, 7026.9, 0],
    ['annual', 'monthly', 3430.08, 198.5, 198.5, 182.62],
    ['annual', 'annual', 3430.08, 381.12, 3430.08, 0],
    ['annual', 'biennial', 3430.08, 381.12, 6764.88, 0],
    ['biennial', 'monthly', 6788.7, 198.5, 198.5, 158.8],
    ['biennial', 'annual', 6788.7, 357.3, 3453.9, 0],
    ['biennial', 'biennial', 6788.7, 357.3, 6788.7, 0],
  ];
  it.each(cases)('cruza %s com %s após os descontos comerciais', (referred, referrer, firstPayment, appliedCredit, nextPayment, remainingCredit) => {
    const result = simulateProposalReferral(totals(), referred, referrer);
    expect(result.referred.firstPayment).toBe(firstPayment);
    expect(result.referrer).toMatchObject({ appliedCredit, nextPayment, remainingCredit });
    expect(result.referrer.credit).toBe(result.referred.extraDiscount);
    expect(result.referrer.credit).toBeCloseTo(appliedCredit + remainingCredit, 2);
  });
  it('mantém o teto e o saldo exatos para valores com centavos ímpares', () => {
    expect(simulateProposalReferral(totals(450.03), 'annual', 'monthly').referrer)
      .toEqual({ total: 300.03, credit: 288.03, appliedCredit: 150.01, nextPayment: 150.02, remainingCredit: 138.02 });
  });
  it('usa o total do contrato, independentemente das parcelas', () => {
    expect(simulateProposalReferral(totals(547, 6), 'annual', 'monthly'))
      .toEqual(simulateProposalReferral(totals(), 'annual', 'monthly'));
  });
  it('não oferece crédito sem valor de assinatura', () => {
    expect(simulateProposalReferral(calculateProposalTotals([], [], [], 0), 'annual', 'monthly'))
      .toEqual({ referred: { total: 0, extraDiscount: 0, firstPayment: 0 }, referrer: { total: 0, credit: 0, appliedCredit: 0, nextPayment: 0, remainingCredit: 0 } });
  });
});
