// Emissão de NFS-e por EMITENTE (múltiplas configurações fiscais).
// Rodar: deno test --no-check --allow-env --allow-net --allow-read supabase/functions/_shared/nfse-handlers/emit.handler.test.ts
//
// Protege: sem `fiscal_config_id` a emissão sai pela principal como sempre
// (CNPJ do cadastro, chave de idempotência histórica); com um adicional, o
// prestador, o DPS e a numeração são DELE; emitente de outra empresa nunca
// chega ao motor nem consome número.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { emitirNfseAutorizada } from "./emit.ts";

const company = "e6020000-0000-4000-8000-000000000001";
const customer = "e6020000-0000-4000-8000-000000000021";
const principalId = "e6020000-0000-4000-8000-0000000000c1";
const adicionalId = "e6020000-0000-4000-8000-0000000000c2";
const foreignId = "e6020000-0000-4000-8000-0000000000f9";
const companyCnpj = "00000000000191";
const adicionalCnpj = "11222333000181";

Deno.env.set("FISCAL_SERVICE_URL", "https://engine.example.invalid");
Deno.env.set("FISCAL_SERVICE_TOKEN", "fictitious-motor-test-key");

const base = {
  fiscal_ambiente: "homologacao",
  certificado_ref: `${company}/cert-1.b64`,
  certificado_dek_envelopada: "fictitious-dek",
  certificado_senha_cifrada: "fictitious-cipher",
  certificado_nonce: "fictitious-nonce",
  certificate_expires_at: "2099-01-01T00:00:00Z",
  municipio_ibge: "3304557",
  codigo_servico_default: "140101",
  codigo_nbs_default: "123456789",
  regime_tributario: "lucro_presumido",
  serie_dps: "1",
};
const configs: Record<string, Record<string, unknown>> = {
  [principalId]: { ...base, id: principalId, company_id: company, is_default: true, ativo: true },
  [adicionalId]: {
    ...base, id: adicionalId, company_id: company, is_default: false, ativo: true,
    cnpj: adicionalCnpj, razao_social: "Filial fictícia", email: "filial@example.invalid",
  },
};

const originalFetch = globalThis.fetch;
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
let dpsArgs: Record<string, unknown> | null = null;
let motorBody: Record<string, unknown> | null = null;
let inserted: Record<string, unknown> | null = null;
let idempotencyLookups: string[] = [];
let audit: Record<string, unknown> | null = null;

function setup() {
  dpsArgs = null;
  motorBody = null;
  inserted = null;
  audit = null;
  idempotencyLookups = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = init?.method ?? "GET";
    assert(["backend.example.invalid", "engine.example.invalid"].includes(url.hostname));
    if (url.hostname === "engine.example.invalid") {
      motorBody = JSON.parse(String(init?.body));
      return Promise.resolve(json({ status: "PROCESSANDO", idDps: "x" }));
    }
    if (url.pathname.startsWith("/storage/v1/")) return Promise.resolve(new Response("fictitious-cipher-object"));
    const name = url.pathname.split("/").at(-1);
    if (name === "company_fiscal_settings") {
      assertEquals(url.searchParams.get("company_id"), `eq.${company}`);
      const id = (url.searchParams.get("id") ?? "").replace(/^eq\./, "");
      return Promise.resolve(json(id ? (configs[id] ?? null) : configs[principalId]));
    }
    if (name === "nfse_emissions") {
      if (method === "POST") {
        inserted = JSON.parse(String(init?.body));
        return Promise.resolve(json({ id: "e6020000-0000-4000-8000-000000000099", ...inserted }));
      }
      idempotencyLookups.push(url.searchParams.get("idempotency_key") ?? "");
      return Promise.resolve(json(null));
    }
    if (name === "customers") {
      return Promise.resolve(json({ id: customer, name: "Tomador fictício", document: "52998224725", customer_type: "pf" }));
    }
    if (name === "companies") return Promise.resolve(json({ cnpj: companyCnpj, email: "matriz@example.invalid" }));
    if (name === "service_types") return Promise.resolve(json([]));
    if (name === "nfse_next_dps_number") {
      dpsArgs = JSON.parse(String(init?.body));
      return Promise.resolve(json(7));
    }
    if (name === "fiscal_certificate_audit") {
      audit = JSON.parse(String(init?.body));
      return Promise.resolve(json({}));
    }
    if (name === "nfse_events") return Promise.resolve(json({}));
    throw new Error(`Rota local inesperada: ${method} ${url.pathname}`);
  }) as typeof fetch;
}

const supabase = createClient("https://backend.example.invalid", "fictitious-local-test-key");
const body = (extra: Record<string, unknown> = {}) => ({
  customerId: customer,
  valores: { valorServico: 100, percentualTribSn: 6 },
  dataCompetencia: "2026-12-01",
  ...extra,
});
const run = (extra: Record<string, unknown> = {}) =>
  emitirNfseAutorizada({ supabase, companyId: company, autorUserId: null, origem: "manual", body: body(extra) as never });

Deno.test("sem fiscal_config_id a NFS-e sai pela principal, com CNPJ do cadastro e chave histórica", async () => {
  setup();
  try {
    const r = await run();
    assertEquals(r.status, 202);
    assertEquals(dpsArgs, { p_company_id: company, p_fiscal_config_id: principalId });
    const dps = (motorBody as { dps?: Record<string, unknown> } | null)?.dps ?? {};
    assert(String(dps.id).includes(companyCnpj));
    assert(!idempotencyLookups[0].includes("cfg:"));
    assertEquals(inserted?.fiscal_config_id, principalId);
    assertEquals(audit?.fiscal_config_id, principalId);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("emitente adicional usa CNPJ próprio, numeração DPS própria e chave de idempotência separada", async () => {
  setup();
  try {
    const r = await run({ fiscal_config_id: adicionalId });
    assertEquals(r.status, 202);
    assertEquals(dpsArgs, { p_company_id: company, p_fiscal_config_id: adicionalId });
    const dps = (motorBody as { dps?: Record<string, unknown> } | null)?.dps ?? {};
    assert(String(dps.id).includes(adicionalCnpj));
    assert(!String(dps.id).includes(companyCnpj));
    assert(idempotencyLookups[0].includes(`cfg:${adicionalId}`));
    assertEquals(inserted?.fiscal_config_id, adicionalId);
    assertEquals(audit?.fiscal_config_id, adicionalId);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("emitente de outra empresa é 404 sem número de DPS nem motor", async () => {
  setup();
  try {
    const r = await run({ fiscal_config_id: foreignId });
    assertEquals(r.status, 404);
    assertEquals((await r.json()).error, "fiscal_config_not_found");
    assertEquals(dpsArgs, null);
    assertEquals(motorBody, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ── Reforma Tributária: PIS e Cofins extintos em 01/01/2027 ────────────────────
// Serviço de competência 2027 em diante não tem retenção de PIS/Cofins. A nota é
// recusada ANTES de reservar número ou chamar o motor; CSLL, IRRF e INSS continuam.
async function emJaneiroDe2027<T>(fn: () => Promise<T>): Promise<T> {
  const agoraOriginal = Date.now;
  Date.now = () => Date.parse("2027-01-15T15:00:00.000Z");
  try {
    return await fn();
  } finally {
    Date.now = agoraOriginal;
  }
}

Deno.test("serviço de 2027 com retenção de PIS ou Cofins é recusado antes do motor", async () => {
  setup();
  try {
    for (const valores of [{ valorPis: 5 }, { valorCofins: 3 }]) {
      motorBody = null;
      dpsArgs = null;
      const r = await emJaneiroDe2027(() =>
        run({ dataCompetencia: "2027-01-10", valores: { valorServico: 100, percentualTribSn: 6, ...valores } })
      );
      assertEquals(r.status, 422);
      assertEquals((await r.json()).error, "pis_cofins_extintos");
      assertEquals(motorBody, null);
      assertEquals(dpsArgs, null);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("serviço de 2027 só com CSLL, IRRF e INSS segue para o motor", async () => {
  setup();
  try {
    const r = await emJaneiroDe2027(() =>
      run({ dataCompetencia: "2027-01-10", valores: { valorServico: 100, percentualTribSn: 6, valorCsll: 1, valorIrrf: 1.5, valorInss: 11 } })
    );
    assertEquals(r.status, 202);
    assert(motorBody !== null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("serviço de competência 2026 mantém a retenção de PIS e Cofins, mesmo emitido em 2027", async () => {
  setup();
  try {
    const r = await emJaneiroDe2027(() =>
      run({ dataCompetencia: "2026-12-20", valores: { valorServico: 100, percentualTribSn: 6, valorPis: 5, valorCofins: 3 } })
    );
    assertEquals(r.status, 202);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test('classificação completa inclui IBS/CBS sem depender do antigo botão', async () => {
  setup();
  try {
    const r = await run({ ibsCbs: { ativo: false, codigoIndicadorOperacao: '010101', cst: '000', classificacaoTributaria: '000001' } });
    assertEquals(r.status, 202);
    assert(motorBody);
    assertEquals((motorBody as any).ibsCbs.cst, '000');
    assertEquals((motorBody as any).ibsCbs.classificacaoTributaria, '000001');
  } finally { globalThis.fetch = originalFetch; }
});

Deno.test('classificação pela metade falha antes de reservar DPS ou chamar motor', async () => {
  setup();
  try {
    const r = await run({ ibsCbs: { codigoIndicadorOperacao: '010101', cst: '', classificacaoTributaria: '' } });
    assertEquals(r.status, 422);
    assertEquals((await r.json()).error, 'invalid_ibscbs');
    assertEquals(dpsArgs, null);
    assertEquals(motorBody, null);
  } finally { globalThis.fetch = originalFetch; }
});

Deno.test('trio vazio não gera IBS/CBS mesmo com o antigo botão ligado', async () => {
  setup();
  try {
    const r = await run({ ibsCbs: { ativo: true, codigoIndicadorOperacao: '', cst: '', classificacaoTributaria: '' } });
    assertEquals(r.status, 202);
    assertEquals((motorBody as any).ibsCbs, undefined);
  } finally { globalThis.fetch = originalFetch; }
});
