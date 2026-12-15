import { describe, expect, it } from "vitest";
import {
  goodsAssessmentBreakdown,
  goodsAssessmentComparison,
  type GoodsAssessmentGroup,
  goodsAssessmentRole,
  summarizeGoodsAssessment,
} from "./goodsAssessment";
const group = (
  over: Partial<GoodsAssessmentGroup> = {},
): GoodsAssessmentGroup => ({
  origin: "emitida",
  valid: "true",
  has_group: "true",
  purpose: "1",
  direction: "1",
  quantity: 1,
  ibs: 1,
  cbs: 105,
  ibs_sn: 0,
  cbs_sn: 0,
  ...over,
});
describe("conferência fiscal sem apropriação presumida", () => {
  it("separa venda, redução de venda, compra e recusa do comprador", () => {
    const r = summarizeGoodsAssessment([
      group(),
      group({
        purpose: "5",
        direction: "0",
        credit_type: "04",
        ibs: 0.1,
        cbs: 10.5,
      }),
      group({ origin: "recebida" }),
      group({ purpose: "6", debit_type: "09", ibs: 0.2, cbs: 21 }),
    ]);
    expect(r).toEqual({ debito: 95.4, creditoPotencial: 84.8, pendentes: 0 });
  });
  it("crédito do DAS do fornecedor é potencial; não vira crédito disponível nem débito próprio", () => {
    expect(
      goodsAssessmentRole(
        group({ origin: "recebida", ibs: 0, cbs: 0, cbs_sn: 15 }),
      ),
    ).toBe("credito_potencial");
    expect(
      summarizeGoodsAssessment([
        group({ origin: "recebida", ibs: 0, cbs: 0, cbs_sn: 15 }),
      ]).creditoPotencial,
    ).toBe(15);
  });
  it.each([
    { valid: null },
    { has_group: "false" },
    { purpose: "6", debit_type: "07" },
    { ibs: -1, cbs: 10 },
    { cbs: NaN },
    { origin: "recebida", purpose: "5", direction: "0", credit_type: "05" },
  ])("sem prova completa ou regra conhecida vira pendência: %o", (over) => {
    expect(summarizeGoodsAssessment([group({ ...over, quantity: 3 })])).toEqual(
      { debito: 0, creditoPotencial: 0, pendentes: 3 },
    );
  });
  it("nota de entrada própria não presume crédito e não esconde redução maior que compras do mês", () => {
    expect(goodsAssessmentRole(group({ direction: "0" }))).toBe("conferir");
    expect(
      summarizeGoodsAssessment([group({ purpose: "6", debit_type: "09" })])
        .creditoPotencial,
    ).toBe(-106);
  });
});

describe("projeções para os gráficos", () => {
  it("mantém a mesma conta e inclui o crédito do Simples em cada imposto, sem criar débito próprio do DAS", () => {
    const groups = [
      group({ ibs_sn: 5, cbs_sn: 30 }),
      group({ origin: "recebida", ibs_sn: 2, cbs_sn: 15 }),
      group({
        purpose: "5",
        direction: "0",
        credit_type: "04",
        ibs: .1,
        cbs: 10.5,
      }),
    ];
    const result = goodsAssessmentBreakdown(groups);
    expect(result.total).toEqual(summarizeGoodsAssessment(groups));
    expect(result.ibs.debito).toBe(.9);
    expect(result.cbs.debito).toBe(94.5);
    expect(result.ibs.creditoPotencial).toBe(3);
    expect(result.cbs.creditoPotencial).toBe(120);
    expect(result.ibs.creditoPotencial + result.cbs.creditoPotencial).toBe(
      result.total.creditoPotencial,
    );
  });
  it("um imposto ausente não é consertado pela projeção do outro", () => {
    const result = goodsAssessmentBreakdown([
      group({ ibs: null as unknown as number, cbs: 100, quantity: 2 }),
    ]);
    expect(result.total.pendentes).toBe(2);
    expect(result.cbs.debito).toBe(0);
    expect(result.ibs.debito).toBe(0);
  });
  it("preserva ajustes negativos e não inventa percentual sem débitos positivos", () => {
    const result = goodsAssessmentBreakdown([
      group({ purpose: "6", debit_type: "09" }),
    ]);
    expect(result.cbs.creditoPotencial).toBe(-105);
    expect(goodsAssessmentComparison(0, 15).ratio).toBeNull();
    expect(goodsAssessmentComparison(100, -15)).toMatchObject({
      ratio: null,
      negative: true,
    });
    expect(goodsAssessmentComparison(0, 0).ratio).toBe(0);
  });
  it("mostra a segunda volta quando os créditos potenciais superam os débitos", () => {
    expect(goodsAssessmentComparison(100, 145)).toMatchObject({
      ratio: 1.45,
      fraction: 1,
      excess: expect.closeTo(.45),
    });
  });
});
