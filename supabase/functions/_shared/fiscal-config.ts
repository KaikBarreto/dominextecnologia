// =============================================================================
// _shared/fiscal-config.ts — emitente (configuração fiscal) das edges fiscais.
// =============================================================================
// Plano: docs/planos/2026-12-10-multiplas-configuracoes-fiscais.md
//
// Uma linha de `company_fiscal_settings` = um EMITENTE (CNPJ).
//   * PRINCIPAL (`is_default = true`): identidade (CNPJ, razão social, endereço)
//     vem de `companies`/`company_settings`, exatamente como antes. Cada edge
//     mantém a SUA leitura canônica da principal; este módulo só decide QUAL
//     linha é o emitente e devolve a identidade do ADICIONAL.
//   * ADICIONAL (`is_default = false`): identidade nas colunas próprias da linha.
//
// REGRAS
//   1. O `fiscal_config_id` do cliente NUNCA é confiado: a linha é lida por
//      `id` E `company_id` do token. De outra empresa = 404, sem vazar se existe.
//   2. Ausente/null = principal, pela MESMA régua de
//      `get_default_fiscal_config_id` (is_default desc, ativo desc,
//      created_at asc, id asc).
//   3. Emitente inativo não emite nem cria rascunho novo (`requireActive`).
//      Documento existente usa o `fiscal_config_id` GRAVADO nele, ativo ou não.
//   4. Toda ESCRITA em company_fiscal_settings filtra por `id` (+ company_id).
//      Filtrar só por company_id seria WRITE-ALL quando houver 2 CNPJs.
// =============================================================================

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

type Row = Record<string, unknown>;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const digits = (value: unknown) => text(value).replace(/\D/g, "");

/** Erro de emitente com código estável e mensagem PT-BR pronta para a tela. */
export class FiscalConfigError extends Error {
  constructor(
    public code:
      | "invalid_fiscal_config"
      | "fiscal_config_not_found"
      | "fiscal_config_inactive"
      | "fiscal_config_lookup_failed"
      | "issuer_identity_incomplete",
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "FiscalConfigError";
  }

  body(): { error: string; message: string } {
    return { error: this.code, message: this.message };
  }
}

/**
 * Normaliza o `fiscal_config_id` vindo do corpo/FormData.
 * Ausente, null ou vazio = principal (`null`). Fora do formato uuid = 400.
 */
export function parseFiscalConfigId(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value && typeof raw === "string") return null;
  if (!UUID_RE.test(value)) {
    throw new FiscalConfigError(
      "invalid_fiscal_config",
      "Emitente inválido. Escolha a configuração fiscal novamente.",
      400,
    );
  }
  return value.toLowerCase();
}

/** `true` quando a linha é a principal (linha sem a coluna = legado = principal). */
export function isDefaultFiscalConfig(fiscal: Row | null | undefined): boolean {
  return !fiscal || fiscal.is_default !== false;
}

/** Rótulo curto do emitente para mensagens. */
export function fiscalConfigLabel(fiscal: Row | null | undefined): string {
  if (!fiscal) return "principal";
  const apelido = text(fiscal.apelido);
  if (apelido) return apelido;
  const razao = text(fiscal.razao_social);
  if (razao) return razao;
  const cnpj = digits(fiscal.cnpj);
  if (cnpj.length === 14) {
    return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }
  return isDefaultFiscalConfig(fiscal) ? "principal" : "adicional";
}

/**
 * Carrega o emitente.
 *
 * - `fiscalConfigId` informado: linha por `id` + `company_id`; ausente = 404.
 * - `null`: a principal pela régua de `get_default_fiscal_config_id`; empresa
 *   sem nenhuma config devolve `null` (cada edge decide a mensagem, como antes).
 * - `requireActive`: emitente inativo = 422 (não emite, não cria rascunho).
 */
export async function loadFiscalConfig(
  supabase: SupabaseClient,
  companyId: string,
  fiscalConfigId: string | null,
  opts: { requireActive?: boolean; select?: string } = {},
): Promise<Row | null> {
  const select = opts.select ?? "*";
  let row: Row | null = null;
  if (fiscalConfigId) {
    const { data, error } = await supabase
      .from("company_fiscal_settings")
      .select(select)
      .eq("id", fiscalConfigId)
      .eq("company_id", companyId)
      .maybeSingle();
    if (error) {
      throw new FiscalConfigError(
        "fiscal_config_lookup_failed",
        "Não foi possível carregar a configuração fiscal agora. Tente novamente.",
        503,
      );
    }
    if (!data) {
      throw new FiscalConfigError(
        "fiscal_config_not_found",
        "Configuração fiscal não encontrada nesta empresa.",
        404,
      );
    }
    row = data as unknown as Row;
  } else {
    const { data, error } = await supabase
      .from("company_fiscal_settings")
      .select(select)
      .eq("company_id", companyId)
      .order("is_default", { ascending: false })
      .order("ativo", { ascending: false })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) {
      throw new FiscalConfigError(
        "fiscal_config_lookup_failed",
        "Não foi possível carregar a configuração fiscal agora. Tente novamente.",
        503,
      );
    }
    row = (data as unknown as Row | null) ?? null;
  }

  if (opts.requireActive && row && row.ativo === false) {
    throw new FiscalConfigError(
      "fiscal_config_inactive",
      `O emitente ${fiscalConfigLabel(row)} está desativado. Reative-o em Configurações fiscais ou escolha outro emitente.`,
      422,
    );
  }
  return row;
}

/** Todas as configs da empresa, principal primeiro (mesma régua). */
export async function loadAllFiscalConfigs(
  supabase: SupabaseClient,
  companyId: string,
  select = "*",
): Promise<Row[]> {
  const { data, error } = await supabase
    .from("company_fiscal_settings")
    .select(select)
    .eq("company_id", companyId)
    .order("is_default", { ascending: false })
    .order("ativo", { ascending: false })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) {
    throw new FiscalConfigError(
      "fiscal_config_lookup_failed",
      "Não foi possível carregar as configurações fiscais agora. Tente novamente.",
      503,
    );
  }
  return ((data ?? []) as unknown as Row[]);
}

/** Mensagem única para o adicional sem identidade/endereço. */
export function incompleteIssuerMessage(fiscal: Row | null | undefined): string {
  return `Complete CNPJ, razão social e endereço do emitente ${fiscalConfigLabel(fiscal)} em Configurações fiscais.`;
}

/**
 * Identidade do ADICIONAL no formato do emitente de mercadorias
 * (`document`, `name`, `address`, ...). A principal NÃO passa por aqui: cada
 * edge mantém a leitura canônica de `companies`/`company_settings`.
 */
export function additionalIssuerIdentity(fiscal: Row): Row {
  return {
    document: digits(fiscal.cnpj),
    name: text(fiscal.razao_social),
    trade_name: text(fiscal.nome_fantasia),
    email: text(fiscal.email),
    phone: text(fiscal.telefone),
    address: text(fiscal.logradouro),
    address_number: text(fiscal.numero),
    complement: text(fiscal.complemento),
    neighborhood: text(fiscal.bairro),
    city: text(fiscal.cidade),
    state: text(fiscal.uf).toUpperCase(),
    zip_code: digits(fiscal.cep),
  };
}

/**
 * Exige a identidade do adicional. `requireAddress` para NF-e/NFC-e (emitente
 * com endereço no XML); NFS-e e DF-e só precisam de CNPJ (+ razão social).
 * Lança 422 PT-BR. Principal: no-op.
 */
export function assertAdditionalIdentity(
  fiscal: Row | null | undefined,
  opts: { requireAddress?: boolean; requireUf?: boolean } = {},
): void {
  if (!fiscal || isDefaultFiscalConfig(fiscal)) return;
  const id = additionalIssuerIdentity(fiscal);
  const incompleto = text(id.document).length !== 14 || !text(id.name) ||
    (opts.requireUf && !/^[A-Z]{2}$/.test(text(id.state))) ||
    (opts.requireAddress && (
      !text(id.address) || !text(id.neighborhood) || !text(id.city) ||
      !/^[A-Z]{2}$/.test(text(id.state)) || text(id.zip_code).length !== 8
    ));
  if (incompleto) {
    throw new FiscalConfigError(
      "issuer_identity_incomplete",
      incompleteIssuerMessage(fiscal),
      422,
    );
  }
}

/**
 * CNPJ (só dígitos) do emitente. Principal: `companies.cnpj` filtrado pelo
 * tenant. Adicional: coluna própria. "" quando ausente.
 */
export async function emitterCnpj(
  supabase: SupabaseClient,
  companyId: string,
  fiscal: Row | null | undefined,
): Promise<string> {
  if (!isDefaultFiscalConfig(fiscal)) return digits(fiscal?.cnpj);
  const { data } = await supabase
    .from("companies")
    .select("cnpj")
    .eq("id", companyId)
    .maybeSingle();
  return digits((data as Row | null)?.cnpj);
}

/**
 * Parâmetro `p_fiscal_config_id` para RPCs que o aceitam com DEFAULT NULL.
 * Só vai para o adicional: para a principal o NULL resolve para ela mesma, e o
 * payload continua idêntico ao de antes (funciona inclusive antes da migration
 * que estende a assinatura).
 */
export function fiscalConfigRpcParam(
  fiscal: Row | null | undefined,
): Record<string, string> {
  const id = text(fiscal?.id);
  return !isDefaultFiscalConfig(fiscal) && id ? { p_fiscal_config_id: id } : {};
}

/**
 * Emitente de um DOCUMENTO já existente (status, cancelamento, DANFE/DANFSE,
 * XML, manifestação): usa o `fiscal_config_id` GRAVADO nele, mesmo inativo.
 * Documento sem carimbo (legado / config excluída) = principal.
 */
export async function loadFiscalConfigForDocument(
  supabase: SupabaseClient,
  companyId: string,
  document: Row | null | undefined,
  opts: { select?: string } = {},
): Promise<Row | null> {
  const recorded = text(document?.fiscal_config_id);
  return await loadFiscalConfig(
    supabase,
    companyId,
    UUID_RE.test(recorded) ? recorded.toLowerCase() : null,
    { select: opts.select },
  );
}
