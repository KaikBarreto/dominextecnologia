// Emitente (configuração fiscal) das edges fiscais.
// Rodar: deno test --no-check --allow-env --allow-net supabase/functions/_shared/fiscal-config.test.ts
import { assert, assertEquals, assertRejects, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  assertAdditionalIdentity,
  emitterCnpj,
  FiscalConfigError,
  fiscalConfigRpcParam,
  loadFiscalConfig,
  loadFiscalConfigForDocument,
  parseFiscalConfigId,
} from "./fiscal-config.ts";
import { resolverIdentidadeFiscal } from "./dfe-client.ts";

const company = "d6020000-0000-4000-8000-000000000001";
const principalId = "d6020000-0000-4000-8000-0000000000c1";
const adicionalId = "d6020000-0000-4000-8000-0000000000c2";
const inativoId = "d6020000-0000-4000-8000-0000000000c3";
const foreignId = "d6020000-0000-4000-8000-0000000000f9";

const rows: Record<string, Record<string, unknown>> = {
  [principalId]: { id: principalId, company_id: company, is_default: true, ativo: true },
  [adicionalId]: {
    id: adicionalId, company_id: company, is_default: false, ativo: true,
    cnpj: "11222333000181", razao_social: "Filial fictícia", uf: "SP",
    logradouro: "Rua fictícia", bairro: "Centro", cidade: "Cidade fictícia", cep: "01000000",
  },
  [inativoId]: { id: inativoId, company_id: company, is_default: false, ativo: false, apelido: "Antiga" },
};

const originalFetch = globalThis.fetch;
const queries: URL[] = [];
const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } });
function setup() {
  queries.length = 0;
  globalThis.fetch = ((input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    assertEquals(url.hostname, "backend.example.invalid");
    queries.push(url);
    const name = url.pathname.split("/").at(-1);
    if (name === "companies") return Promise.resolve(json({ cnpj: "00.000.000/0001-91", state: "RJ" }));
    if (name === "company_fiscal_settings") {
      // Só linhas da empresa do token: o filtro por company_id é obrigatório.
      assertEquals(url.searchParams.get("company_id"), `eq.${company}`);
      const id = (url.searchParams.get("id") ?? "").replace(/^eq\./, "");
      if (id) return Promise.resolve(json(rows[id] ?? null));
      return Promise.resolve(json(rows[principalId]));
    }
    throw new Error(`rota inesperada ${url.pathname}`);
  }) as typeof fetch;
}
const supabase = createClient("https://backend.example.invalid", "fictitious-local-test-key");

Deno.test("fiscal_config_id ausente, null ou vazio = principal; formato inválido = 400", () => {
  assertEquals(parseFiscalConfigId(undefined), null);
  assertEquals(parseFiscalConfigId(null), null);
  assertEquals(parseFiscalConfigId(""), null);
  assertEquals(parseFiscalConfigId(adicionalId.toUpperCase()), adicionalId);
  const err = assertThrows(() => parseFiscalConfigId("1; drop"), FiscalConfigError);
  assertEquals(err.status, 400);
});

Deno.test("sem emitente carrega a principal pela régua de get_default_fiscal_config_id", async () => {
  setup();
  try {
    const row = await loadFiscalConfig(supabase, company, null);
    assertEquals(row?.id, principalId);
    const order = queries[0].searchParams.get("order") ?? "";
    assert(order.startsWith("is_default.desc,ativo.desc,created_at.asc,id.asc"), order);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("emitente de outra empresa = 404, nunca a linha", async () => {
  setup();
  try {
    const err = await assertRejects(() => loadFiscalConfig(supabase, company, foreignId), FiscalConfigError);
    assertEquals(err.status, 404);
    assertEquals(err.code, "fiscal_config_not_found");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("emitente inativo não emite, mas documento existente ainda o carrega", async () => {
  setup();
  try {
    const err = await assertRejects(
      () => loadFiscalConfig(supabase, company, inativoId, { requireActive: true }),
      FiscalConfigError,
    );
    assertEquals(err.status, 422);
    assert(err.message.includes("Antiga"));
    const doc = await loadFiscalConfigForDocument(supabase, company, { fiscal_config_id: inativoId });
    assertEquals(doc?.id, inativoId);
    const legado = await loadFiscalConfigForDocument(supabase, company, { fiscal_config_id: null });
    assertEquals(legado?.id, principalId);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("CNPJ do emitente: principal do cadastro, adicional da própria config", async () => {
  setup();
  try {
    assertEquals(await emitterCnpj(supabase, company, rows[principalId]), "00000000000191");
    assertEquals(await emitterCnpj(supabase, company, rows[adicionalId]), "11222333000181");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("adicional sem identidade completa recebe mensagem PT-BR com o nome do emitente", () => {
  assertAdditionalIdentity(rows[principalId], { requireAddress: true });
  assertAdditionalIdentity(rows[adicionalId], { requireAddress: true });
  const err = assertThrows(
    () => assertAdditionalIdentity({ is_default: false, apelido: "Filial 2", cnpj: "11222333000181" }, { requireAddress: true }),
    FiscalConfigError,
  );
  assertEquals(err.status, 422);
  assertEquals(err.message, "Complete CNPJ, razão social e endereço do emitente Filial 2 em Configurações fiscais.");
});

Deno.test("parâmetro de RPC só vai para o adicional (payload da principal inalterado)", () => {
  assertEquals(fiscalConfigRpcParam(rows[principalId]), {});
  assertEquals(fiscalConfigRpcParam(null), {});
  assertEquals(fiscalConfigRpcParam(rows[adicionalId]), { p_fiscal_config_id: adicionalId });
});

Deno.test("DF-e consulta com CNPJ/UF do emitente adicional e do cadastro na principal", async () => {
  setup();
  try {
    const adicional = await resolverIdentidadeFiscal(supabase, company, { fiscal: rows[adicionalId] });
    assertEquals(adicional, { ok: true, identidade: { cnpj: "11222333000181", uf: "SP" } });
    const principal = await resolverIdentidadeFiscal(supabase, company, { fiscal: rows[principalId] });
    assertEquals(principal, { ok: true, identidade: { cnpj: "00000000000191", uf: "RJ" } });
    const incompleto = await resolverIdentidadeFiscal(supabase, company, {
      fiscal: { is_default: false, apelido: "Filial 3" },
    });
    assertEquals(incompleto.ok, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
