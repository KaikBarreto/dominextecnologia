// =============================================================================
// Handler de COBERTURA MUNICIPAL (rota: nfse-check-coverage).
// =============================================================================
// AUTENTICADA: Authorization Bearer + módulo 'nfe' ativo + can_manage_system.
//
// Lê municipio_ibge de company_fiscal_settings (ou aceita { ibge } no body),
// pergunta ao Portal Nacional e atualiza `pode_emitir`. Indisponibilidade é
// estado desconhecido: retorna erro e NÃO persiste liberação por inferência.
// =============================================================================

import {
  authorizeFiscalManager,
  corsHeaders,
  jsonResponse,
} from "../fiscal-auth.ts";
import { getNfseEngine } from "../nfse-provider.ts";
import type { NfseProviderCtx } from "../nfse-provider.ts";
import { logId, providerErrorResponse } from "./common.ts";
import {
  FiscalConfigError,
  loadFiscalConfig,
  parseFiscalConfigId,
} from "../fiscal-config.ts";

const TAG = "[nfse-check-coverage]";
const IBGE_REGEX = /^\d{7}$/;

class CoveragePersistError extends Error {
  constructor() {
    super("coverage_persist_failed");
    this.name = "CoveragePersistError";
  }
}

/**
 * Invalida a cobertura anterior ANTES da rede. Assim, troca de município +
 * timeout nunca herda `pode_emitir=true` do IBGE antigo.
 */
export async function executarConsultaCobertura<
  T extends { podeEmitir: boolean },
>(
  persistir: (podeEmitir: boolean) => Promise<void>,
  consultar: () => Promise<T>,
): Promise<T> {
  await persistir(false);
  const cobertura = await consultar();
  await persistir(cobertura.podeEmitir === true);
  return cobertura;
}

export async function handleNfseCheckCoverage(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse(
      { error: "method_not_allowed", message: "Método HTTP não suportado." },
      405,
    );
  }

  try {
    const auth = await authorizeFiscalManager(req);
    if (!auth.ok) return auth.response;
    const { companyId, supabase } = auth;

    // ---- IBGE: do body (se enviado) ou da config do EMITENTE.
    // Corpo: { ibge?, fiscal_config_id? } — ausente = principal.
    let bodyIbge: string | null = null;
    let bodyFiscalConfigId: unknown = undefined;
    try {
      const body = await req.json().catch(() => null);
      if (body && typeof body.ibge === "string") bodyIbge = body.ibge.trim();
      if (body && typeof body === "object") bodyFiscalConfigId = body.fiscal_config_id;
    } catch {
      // body opcional — segue pro fallback do banco.
    }

    let fiscal: Record<string, unknown> | null;
    try {
      fiscal = await loadFiscalConfig(
        supabase,
        companyId,
        parseFiscalConfigId(bodyFiscalConfigId),
      );
    } catch (err) {
      if (err instanceof FiscalConfigError) {
        return jsonResponse(err.body(), err.status);
      }
      throw err;
    }

    let ibge = bodyIbge ?? "";
    if (!ibge) {
      ibge = String(fiscal?.municipio_ibge ?? "").trim();
    }

    if (!ibge) {
      return jsonResponse(
        {
          error: "missing_ibge",
          message:
            "Informe o código IBGE do município nas configurações fiscais antes de verificar a cobertura.",
        },
        422,
      );
    }
    if (!IBGE_REGEX.test(ibge)) {
      return jsonResponse(
        {
          error: "invalid_ibge",
          message: "Código IBGE inválido. Ele deve ter 7 dígitos.",
        },
        422,
      );
    }

    const engine = getNfseEngine();

    const ctx: NfseProviderCtx = {
      supabase,
      companyId,
      fiscal: (fiscal ?? {}) as Record<string, unknown>,
    };

    // Escrita SEMPRE por id do emitente (+ company_id). Empresa ainda sem
    // nenhuma config: cria a 1ª linha (que nasce principal), como o upsert
    // antigo fazia — sem `onConflict: company_id`, que deixa de existir na M2.
    let fiscalConfigId = typeof fiscal?.id === "string" ? fiscal.id : "";
    const persistir = async (podeEmitir: boolean): Promise<void> => {
      const colunas = { municipio_ibge: ibge, pode_emitir: podeEmitir };
      let upsertErr: { message: string } | null = null;
      if (fiscalConfigId) {
        const { error } = await supabase
          .from("company_fiscal_settings")
          .update(colunas)
          .eq("id", fiscalConfigId)
          .eq("company_id", companyId);
        upsertErr = error;
      } else {
        const { data, error } = await supabase
          .from("company_fiscal_settings")
          .insert({ company_id: companyId, ...colunas })
          .select("id")
          .single();
        upsertErr = error;
        if (!error && typeof data?.id === "string") fiscalConfigId = data.id;
      }
      if (upsertErr) {
        console.error(`${TAG} upsert error`, {
          company_id: logId(companyId),
          message: upsertErr.message,
        });
        throw new CoveragePersistError();
      }
    };

    const cobertura = await executarConsultaCobertura(
      persistir,
      () => engine.checarCobertura(ctx, ibge),
    );
    const podeEmitir = cobertura.podeEmitir === true;

    return jsonResponse(
      {
        ibge,
        pode_emitir: podeEmitir,
        municipio: cobertura.municipio ?? null,
        uf: cobertura.uf ?? null,
        message: podeEmitir
          ? "Município habilitado para emissão de NFS-e no Portal Nacional."
          : "Este município ainda não está habilitado para emissão de NFS-e no Portal Nacional.",
      },
      200,
    );
  } catch (err) {
    if (err instanceof CoveragePersistError) {
      return jsonResponse(
        {
          error: "coverage_persist_failed",
          message:
            "Não conseguimos salvar a verificação do município agora. Tente novamente.",
        },
        500,
      );
    }
    const providerResp = providerErrorResponse(err);
    if (providerResp) return providerResp;

    console.error(`${TAG} unexpected error`, {
      message: (err as Error)?.message ?? String(err),
    });
    return jsonResponse(
      {
        error: "internal_error",
        message: "Falha inesperada ao verificar a cobertura. Tente novamente.",
      },
      500,
    );
  }
}
