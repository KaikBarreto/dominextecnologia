import { describe, it, expect } from "vitest";
import {
  calculateProposalTotals,
  createProposalUnit,
  parsePublicProposal,
  serializePublicProposal,
} from "@/lib/publicProposal";
import { quoteProposalPeriod, allocateProposalAmount } from "./period";
const unit = createProposalUnit("Matriz", "start");
const catalog = [{ code: "start", price: 547 }];
describe("prazo da proposta Dominex", () => {
  it("preserva o mensal negociado e aplica cada desconto uma única vez", () => {
    const totals = calculateProposalTotals([unit], catalog, [], 0, {
      monthlyDiscount: { mode: "amount", value: 150 },
    });
    expect(quoteProposalPeriod(totals)).toMatchObject({
      full: 4764,
      total: 3811.2,
      pixInstallment: 1270.4,
    });
    expect(quoteProposalPeriod(totals, "biennial")).toMatchObject({
      full: 9528,
      total: 7146,
      discountPercent: 25,
      pixInstallment: 2382,
      savings: 5982,
    });
    expect(quoteProposalPeriod(totals)).toMatchObject({ total: 3811.2 });
    expect(totals.monthly).toBe(397);
  });
  it("mantém o desconto anual em reais ao alternar o período e compartilhar", () => {
    const state = parsePublicProposal(
      new URLSearchParams("ad=300&at=r&periodo=bianual&md=10&x=6"),
    );
    const parsed = parsePublicProposal(serializePublicProposal(state));
    expect(parsed.billingPeriod).toBe("biennial");
    expect(parsed.annualDiscount).toEqual({ mode: "amount", value: 300 });
    expect(parsed.monthlyDiscount).toEqual({ mode: "percent", value: 10 });
    expect(parsed.installments).toBe(6);
    expect(serializePublicProposal(state).get("periodo")).toBe("bianual");
    expect(parsePublicProposal(new URLSearchParams()).billingPeriod).toBe(
      "annual",
    );
    expect(
      serializePublicProposal({ ...state, billingPeriod: "annual" }).has(
        "periodo",
      ),
    ).toBe(false);
  });
  it("distribui descontos globais por unidade sem perder centavos", () => {
    for (const total of [0, 100.01, 100.02, 7146, 3453.39]) {
      const parts = allocateProposalAmount(total, [197, 347, 548]);
      expect(Math.round(parts.reduce((a, b) => a + b, 0) * 100)).toBe(
        Math.round(total * 100),
      );
    }
    expect(allocateProposalAmount(100.01, [1, 1, 1])).toEqual([
      33.34, 33.34, 33.33,
    ]);
    expect(allocateProposalAmount(0, [0, 0])).toEqual([0, 0]);
  });
});
