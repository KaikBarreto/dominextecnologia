// =============================================================================
// Guarda do documento fiscal da NFS-e (XML autorizado e XML do cancelamento).
// =============================================================================
// O motor próprio devolve o XML na resposta de emitir, consultar e cancelar.
// Até aqui ele só ficava em `nfse_events.payload`, que é log de integração. As
// colunas `xml_autorizado` e `xml_cancelamento` de `nfse_emissions` existem
// desde 20260903181000 justamente para ser a guarda do documento.
//
// REGRA: a guarda é BEST-EFFORT e acontece DEPOIS da gravação principal. A nota
// já foi autorizada no fisco; uma falha ao guardar o arquivo nunca pode virar
// erro de emissão, de consulta ou de cancelamento. O XML continua no evento.
// =============================================================================

import { logId } from "./common.ts";

type Patch = { xml_autorizado?: string; xml_cancelamento?: string };

/**
 * Decide em qual coluna o XML recebido deve ficar, pelo CONTEÚDO. A mesma
 * resposta pode trazer a NFS-e ou o evento de cancelamento; texto que não é
 * nenhum dos dois (vazio, JSON de erro, HTML) não é guardado.
 */
export function nfseXmlPatch(xml: unknown): Patch {
  if (typeof xml !== "string") return {};
  const value = xml.trim();
  if (!value.startsWith("<")) return {};
  if (/<(\w+:)?(evento|pedRegEvento|infEvento)[\s>]/.test(value)) {
    return { xml_cancelamento: value };
  }
  if (/<(\w+:)?(NFSe|infNFSe)[\s>]/.test(value)) {
    return { xml_autorizado: value };
  }
  return {};
}

interface CustodyClient {
  from(table: string): {
    update(values: Record<string, unknown>): {
      eq(column: string, value: string): {
        eq(column: string, value: string): PromiseLike<{ error: { message?: string } | null }>;
      };
    };
  };
}

/** Guarda o XML na linha da nota. Nunca lança: falha só gera log. */
export async function guardarXmlFiscal(
  supabase: unknown,
  companyId: string,
  emissionId: string,
  xml: unknown,
  tag: string,
): Promise<boolean> {
  const patch = nfseXmlPatch(xml);
  if (Object.keys(patch).length === 0 || !emissionId) return false;
  try {
    const { error } = await (supabase as CustodyClient)
      .from("nfse_emissions")
      .update(patch)
      .eq("id", emissionId)
      .eq("company_id", companyId);
    if (error) {
      console.error(`${tag} xml custody skipped`, {
        company_id: logId(companyId),
        message: error.message ?? "update failed",
      });
      return false;
    }
    return true;
  } catch (err) {
    console.error(`${tag} xml custody skipped`, {
      company_id: logId(companyId),
      message: (err as Error)?.message ?? String(err),
    });
    return false;
  }
}
