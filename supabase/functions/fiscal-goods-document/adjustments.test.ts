import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  bindGoodsAdjustment,
  type GoodsAdjustment,
  prefillGoodsAdjustment,
} from "../_shared/goods-adjustments.ts";
import { inboundAdjustmentSource } from "../_shared/goods-inbound-adjustment.ts";
const serve = Deno.serve;
Deno.serve = (() => ({})) as any;
const { normalizeDraft, buildMotorDocument } = await import("./index.ts");
Deno.serve = serve;
const CNPJ = "11222333000181",
  KEY = "332612" + CNPJ + "55" + "001" + "000000123" + "1" + "12345678" + "0";
const source = () => ({
  id: "11111111-1111-4111-8111-111111111111",
  fiscal_config_id: "11111111-1111-4111-8111-111111111112",
  status: "authorized",
  official_status: "autorizada",
  access_key: KEY,
  environment: 2,
  draft_payload: normalizeDraft({
    model: 55,
    direction: "saida",
    sourceType: "manual",
    stockId: "11111111-1111-4111-8111-111111111113",
    party: {
      name: "Empresa ficticia",
      document: "22333444000182",
      state: "RJ",
      stateRegistration: "12345678",
    },
    items: [{
      id: "11111111-1111-4111-8111-111111111114",
      inventoryId: "11111111-1111-4111-8111-111111111115",
      description: "Peça fictícia",
      ncm: "84159090",
      unit: "UN",
      quantity: 2,
      unitPrice: 100,
      total: 200,
      icmsCode: "00",
      icmsRate: 20,
      pisCst: "01",
      pisRate: 1.65,
      cofinsCst: "01",
      cofinsRate: 7.6,
    }],
    payments: [],
  }),
});
const option = (
  purpose: 5 | 6,
  type: string,
  origin: "issued" | "received" = "issued",
): GoodsAdjustment => ({
  purpose,
  type,
  origin,
  sourceId: source().id,
  onlyIbsCbs: true,
});
const company = { document: CNPJ, state: "RJ" };
const fiscal = {
  regime_tributario: "lucro_real",
  fiscal_ambiente: "homologacao",
};

for (
  const [purpose, type, origin] of [
    [5, "03", "issued"],
    [5, "04", "issued"],
    [5, "06", "issued"],
    [6, "04", "issued"],
    [6, "09", "received"],
  ] as const
) {
  Deno.test(`ajuste ${purpose}/${type}: referência, finalidade e pagamento chegam ao payload real`, () => {
    const original = source();
    const draft = prefillGoodsAdjustment(
      original,
      option(purpose, type, origin),
    );
    if (purpose === 6 && type === "04") {
      Object.assign(draft.items[0], { unitPrice: 5, total: 5 });
    }
    const bound = normalizeDraft(bindGoodsAdjustment(draft, original));
    const { payload } = buildMotorDocument(
      bound,
      company,
      fiscal,
      1,
      123,
      "2026-12-15T15:00:00Z",
    );
    assertEquals(payload.finalidade, purpose);
    assertEquals(
      (payload as any)[purpose === 5 ? "tipoNotaCredito" : "tipoNotaDebito"],
      type,
    );
    assertEquals(payload.pagamentos, [{ aVista: true, meio: "90", valor: 0 }]);
    if (purpose === 5 && ["03", "04"].includes(type)) {
      assertEquals((payload as any).notaReferenciada, {
        nfe: [{ chave: KEY }],
      });
      assert(!("dfeReferenciado" in payload.itens[0]));
    } else {
      assert(!("notaReferenciada" in payload));
      assertEquals(payload.itens[0].dfeReferenciado, {
        chaveAcesso: KEY,
        numero: 1,
      });
    }
    assert(!("icms" in payload.itens[0].tributos));
    assertEquals(payload.total.valorIcms, 0);
    assertEquals(
      payload.total.valorNfe,
      purpose === 6 && type === "04" ? 5 : 200,
    );
  });
}
Deno.test("desconto e multa não herdam material; retorno usa material e local da origem", () => {
  for (
    const [purpose, type] of [[5, "04"], [6, "04"], [5, "03"], [
      5,
      "06",
    ]] as const
  ) {
    const s = source();
    const d = prefillGoodsAdjustment(s, option(purpose, type));
    if (purpose === 6) Object.assign(d.items[0], { total: 5, unitPrice: 5 });
    d.items[0].inventoryId = "22222222-2222-4222-8222-222222222222";
    d.stockId = "22222222-2222-4222-8222-222222222222";
    const b = bindGoodsAdjustment(d, s);
    assertEquals(
      b.items[0].inventoryId,
      type === "04" ? null : s.draft_payload.items[0].inventoryId,
    );
    if (type !== "04") assertEquals(b.stockId, s.draft_payload.stockId);
  }
});
Deno.test("origem não autorizada, parceiro trocado, linha duplicada, limite excedido e troca de ambiente bloqueiam", () => {
  const s = source(), d = () => prefillGoodsAdjustment(s, option(5, "06"));
  assertThrows(() => bindGoodsAdjustment(d(), { ...s, status: "cancelled" }));
  let a = d();
  a.party.document = CNPJ;
  assertThrows(() => bindGoodsAdjustment(a, s));
  a = d();
  a.items.push({ ...a.items[0] });
  assertThrows(() => bindGoodsAdjustment(a, s));
  a = d();
  a.items[0].quantity = 3;
  assertThrows(() => bindGoodsAdjustment(a, s));
  a = d();
  a.environment = "producao";
  assertThrows(() => bindGoodsAdjustment(a, s));
  a = d();
  a.items[0].ncm = "00000000";
  assertThrows(() => bindGoodsAdjustment(a, s));
  a = d();
  a.items[0].total = NaN;
  assertThrows(() => bindGoodsAdjustment(a, s));
});
Deno.test("chave falsa é substituída; emitente errado bloqueia antes de montar", () => {
  const s = source(), d = prefillGoodsAdjustment(s, option(5, "06"));
  d.adjustment.referenceKey = "0".repeat(44);
  const b = normalizeDraft(bindGoodsAdjustment(d, s));
  assertEquals(b.adjustment!.referenceKey, KEY);
  assertThrows(() =>
    buildMotorDocument(
      b,
      { document: "22333444000182", state: "RJ" },
      fiscal,
      1,
      1,
    )
  );
});
Deno.test("recusa total exige todas as quantidades e valores; Simples não vira regime regular para ajustar", () => {
  const s = source(), d = prefillGoodsAdjustment(s, option(5, "03"));
  d.items[0].total = 100;
  assertThrows(() => bindGoodsAdjustment(d, s));
  const a = normalizeDraft(
    bindGoodsAdjustment(prefillGoodsAdjustment(s, option(5, "06")), s),
  );
  assertThrows(() =>
    buildMotorDocument(
      a,
      company,
      { ...fiscal, regime_tributario: "simples_nacional" },
      1,
      1,
      "2026-12-15T15:00:00Z",
    )
  );
});
Deno.test("XML de compra incompleto, DTD e destinatário divergente não servem como origem", () => {
  assertThrows(() =>
    inboundAdjustmentSource(
      { xml_content: "<!DOCTYPE x><x/>", chave: KEY },
      CNPJ,
    )
  );
  assertThrows(() =>
    inboundAdjustmentSource({
      xml_content: "<NFe/>",
      chave: KEY,
      situacao_sefaz: "autorizada",
    }, CNPJ)
  );
  const xml =
    `<nfeProc><NFe><infNFe Id="NFe${KEY}"><ide><finNFe>1</finNFe><tpNF>1</tpNF><mod>55</mod></ide><dest><CNPJ>22333444000182</CNPJ></dest></infNFe></NFe><protNFe><infProt><chNFe>${KEY}</chNFe><cStat>100</cStat></infProt></protNFe></nfeProc>`;
  assertThrows(() =>
    inboundAdjustmentSource({
      xml_content: xml,
      chave: KEY,
      situacao_sefaz: "autorizada",
    }, CNPJ)
  );
});
