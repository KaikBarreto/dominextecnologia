// Upload do A1 por EMITENTE (múltiplas configurações fiscais).
// Rodar: deno test --no-check --allow-env --allow-net --allow-read supabase/functions/_shared/nfse-handlers/upload-certificate.handler.test.ts
//
// Protege: o CNPJ titular do A1 é conferido contra o CNPJ do EMITENTE escolhido
// (adicional = CNPJ da própria config), a gravação é só na linha dele (id +
// company_id) e um emitente de outra empresa nunca é aceito.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleNfseUploadCertificate } from "./upload-certificate.ts";

const company = "c6020000-0000-4000-8000-000000000001";
const user = "c6020000-0000-4000-8000-000000000011";
const principalId = "c6020000-0000-4000-8000-0000000000c1";
const adicionalId = "c6020000-0000-4000-8000-0000000000c2";
const foreignId = "c6020000-0000-4000-8000-0000000000f9";
const companyCnpj = "00000000000191";
const adicionalCnpj = "11222333000181";

Deno.env.set("SUPABASE_URL", "https://backend.example.invalid");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "fictitious-local-test-key");
Deno.env.set("FISCAL_SERVICE_URL", "https://engine.example.invalid");
Deno.env.set("FISCAL_SERVICE_TOKEN", "fictitious-motor-test-key");

const originalFetch = globalThis.fetch;
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });

let titularDoCertificado = adicionalCnpj;
const writes: string[] = [];
const audits: Record<string, unknown>[] = [];

function setup() {
  writes.length = 0;
  audits.length = 0;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
    );
    const method = init?.method ?? "GET";
    assert(
      ["backend.example.invalid", "engine.example.invalid"].includes(url.hostname),
      "Tentativa de rede externa durante teste fiscal",
    );
    if (url.hostname === "engine.example.invalid") {
      assertEquals(url.pathname, "/v1/certificado/selar");
      return Promise.resolve(json({
        certificado: {
          pfxCifradoB64: "ZmljdGljaW8=",
          dekEnvelopadaB64: "fictitious-dek",
          senhaCifradaB64: "fictitious-cipher",
          nonceB64: "fictitious-nonce",
          algoritmo: "AES-256-GCM",
        },
        validadeAte: "2099-01-01T00:00:00Z",
        cnpj: titularDoCertificado,
      }));
    }
    if (url.pathname.startsWith("/storage/v1/")) {
      if (method === "DELETE") writes.push("STORAGE_DELETE");
      return Promise.resolve(json({ Key: "fictitious" }));
    }
    const name = url.pathname.split("/").at(-1);
    if (url.pathname === "/auth/v1/user") return Promise.resolve(json({ id: user, aud: "authenticated" }));
    if (name === "profiles") return Promise.resolve(json({ company_id: company }));
    if (name === "company_has_module" || name === "can_manage_system") return Promise.resolve(json(true));
    if (name === "companies") return Promise.resolve(json({ cnpj: companyCnpj }));
    if (name === "fiscal_certificate_audit") {
      audits.push(JSON.parse(String(init?.body)));
      return Promise.resolve(json({}));
    }
    if (name === "company_fiscal_settings") {
      assertEquals(url.searchParams.get("company_id"), `eq.${company}`);
      const id = (url.searchParams.get("id") ?? "").replace(/^eq\./, "");
      if (method === "PATCH") {
        writes.push(`PATCH:${id}`);
        return Promise.resolve(json([]));
      }
      if (id === foreignId) return Promise.resolve(json(null));
      if (id === adicionalId) {
        return Promise.resolve(json({ id: adicionalId, company_id: company, is_default: false, ativo: true, cnpj: adicionalCnpj }));
      }
      return Promise.resolve(json({ id: principalId, company_id: company, is_default: true, ativo: true }));
    }
    throw new Error(`Rota local inesperada: ${method} ${url.pathname}`);
  }) as typeof fetch;
}

function upload(fiscalConfigId?: string): Request {
  const form = new FormData();
  form.set("file", new File([new Uint8Array([1, 2, 3])], "certificado.pfx"));
  form.set("password", "senha-ficticia");
  if (fiscalConfigId !== undefined) form.set("fiscal_config_id", fiscalConfigId);
  return new Request("https://edge.example.invalid/nfse-upload-certificate", {
    method: "POST",
    headers: { authorization: "Bearer fictitious-session" },
    body: form,
  });
}

Deno.test("A1 com CNPJ diferente do emitente adicional é recusado e nada é gravado", async () => {
  setup();
  titularDoCertificado = companyCnpj; // A1 da matriz enviado para a filial
  try {
    const r = await handleNfseUploadCertificate(upload(adicionalId));
    assertEquals(r.status, 422);
    assertEquals((await r.json()).error, "certificate_cnpj_mismatch");
    assert(!writes.some((w) => w.startsWith("PATCH:")));
    assert(writes.includes("STORAGE_DELETE"));
    assertEquals(audits.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("A1 do emitente adicional grava só na linha dele, com auditoria carimbada", async () => {
  setup();
  titularDoCertificado = adicionalCnpj;
  try {
    const r = await handleNfseUploadCertificate(upload(adicionalId));
    assertEquals(r.status, 200);
    assertEquals(writes.filter((w) => w.startsWith("PATCH:")), [`PATCH:${adicionalId}`]);
    assertEquals(audits.at(-1)?.fiscal_config_id, adicionalId);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("sem fiscal_config_id o A1 é conferido contra o CNPJ da empresa (principal)", async () => {
  setup();
  titularDoCertificado = adicionalCnpj;
  try {
    const recusado = await handleNfseUploadCertificate(upload());
    assertEquals(recusado.status, 422);
    assertEquals((await recusado.json()).error, "certificate_cnpj_mismatch");

    titularDoCertificado = companyCnpj;
    const aceito = await handleNfseUploadCertificate(upload(""));
    assertEquals(aceito.status, 200);
    assertEquals(writes.filter((w) => w.startsWith("PATCH:")), [`PATCH:${principalId}`]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("fiscal_config_id de outra empresa é 404 antes de falar com o motor", async () => {
  setup();
  try {
    const r = await handleNfseUploadCertificate(upload(foreignId));
    assertEquals(r.status, 404);
    assertEquals((await r.json()).error, "fiscal_config_not_found");
    assertEquals(writes.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
