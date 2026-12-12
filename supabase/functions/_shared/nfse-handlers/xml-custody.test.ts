import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { guardarXmlFiscal, nfseXmlPatch } from "./xml-custody.ts";

const NFSE = '<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS1"/></NFSe>';
const EVENTO = '<evento xmlns="http://www.sped.fazenda.gov.br/nfse"><infEvento Id="EVT1"/></evento>';

function fakeClient(result: { error: { message?: string } | null } | "throw") {
  const calls: Array<{ table: string; values: Record<string, unknown>; filters: string[] }> = [];
  const client = {
    from(table: string) {
      return {
        update(values: Record<string, unknown>) {
          const call = { table, values, filters: [] as string[] };
          calls.push(call);
          return {
            eq(column: string, value: string) {
              call.filters.push(`${column}=${value}`);
              return {
                eq(column2: string, value2: string) {
                  call.filters.push(`${column2}=${value2}`);
                  if (result === "throw") return Promise.reject(new Error("rede fora"));
                  return Promise.resolve(result);
                },
              };
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

Deno.test("XML da nota e do evento vão cada um para a sua coluna", () => {
  assertEquals(nfseXmlPatch(NFSE), { xml_autorizado: NFSE });
  assertEquals(nfseXmlPatch(`  ${EVENTO}\n`), { xml_cancelamento: EVENTO });
});

Deno.test("conteúdo que não é documento fiscal não é guardado", () => {
  assertEquals(nfseXmlPatch(null), {});
  assertEquals(nfseXmlPatch(""), {});
  assertEquals(nfseXmlPatch('{"erro":"indisponivel"}'), {});
  assertEquals(nfseXmlPatch("<html><body>503</body></html>"), {});
});

Deno.test("guarda o XML só na nota da própria empresa", async () => {
  const { client, calls } = fakeClient({ error: null });
  assertEquals(await guardarXmlFiscal(client, "company-1", "emission-1", NFSE, "[test]"), true);
  assertEquals(calls.length, 1);
  assertEquals(calls[0].table, "nfse_emissions");
  assertEquals(calls[0].values, { xml_autorizado: NFSE });
  assertEquals(calls[0].filters, ["id=emission-1", "company_id=company-1"]);
});

Deno.test("sem XML válido não toca no banco", async () => {
  const { client, calls } = fakeClient({ error: null });
  assertEquals(await guardarXmlFiscal(client, "company-1", "emission-1", "sem xml", "[test]"), false);
  assertEquals(calls.length, 0);
});

Deno.test("falha ao guardar nunca vira erro da operação fiscal", async () => {
  const failing = fakeClient({ error: { message: "column missing" } });
  assertEquals(await guardarXmlFiscal(failing.client, "company-1", "emission-1", NFSE, "[test]"), false);
  const throwing = fakeClient("throw");
  assertEquals(await guardarXmlFiscal(throwing.client, "company-1", "emission-1", NFSE, "[test]"), false);
});
