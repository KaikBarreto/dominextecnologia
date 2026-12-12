// Busca dos documentos fiscais do período para a exportação contábil.
//
// A leitura respeita a RLS de cada tabela (o usuário só enxerga a própria
// empresa); o `company_id` na consulta é filtro defensivo e de índice, não a
// fronteira de segurança. Os arquivos guardados (NF-e/NFC-e) NÃO saem daqui:
// são liberados um a um pela rota fiscal, que revalida a permissão.

import { supabase } from '@/integrations/supabase/client';
import {
  isInPeriod,
  normalizeGoodsRow,
  normalizeInboundNfeRow,
  normalizeInboundNfseRow,
  normalizeNfseRow,
  utcWindow,
} from './normalize';
import {
  FiscalExportCancelledError,
  type FiscalDocKind,
  type FiscalExportCompany,
  type FiscalExportDocument,
  type FiscalExportInput,
} from './types';

type Row = Record<string, unknown>;

/** Consulta sem os tipos gerados: `nfe_documents` ainda não está em `types.ts`. */
interface Query {
  eq(column: string, value: unknown): Query;
  neq(column: string, value: unknown): Query;
  or(filters: string): Query;
  order(column: string, options: { ascending: boolean }): Query;
  range(from: number, to: number): Query;
  abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}
const from = (table: string) =>
  (supabase as unknown as { from: (name: string) => { select: (columns: string) => Query } }).from(table);

const PAGE_SIZE = 500;

const KIND_ERROR: Record<FiscalDocKind, string> = {
  nfe: 'Não foi possível carregar as NF-e do período.',
  nfce: 'Não foi possível carregar as NFC-e do período.',
  nfse: 'Não foi possível carregar as NFS-e do período.',
  inbound_nfe: 'Não foi possível carregar as NF-e recebidas do período.',
  inbound_nfse: 'Não foi possível carregar as NFS-e recebidas do período.',
};

/** Pagina até o fim: o PostgREST corta em 1.000 linhas e um pacote parcial seria silencioso. */
async function fetchAll(
  kind: FiscalDocKind,
  build: () => Query,
  signal: AbortSignal,
  onLoaded?: (loaded: number) => void,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    if (signal.aborted) throw new FiscalExportCancelledError();
    const { data, error } = await build()
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)
      .abortSignal(signal);
    if (signal.aborted) throw new FiscalExportCancelledError();
    if (error) throw new Error(KIND_ERROR[kind]);
    const page = Array.isArray(data) ? (data as Row[]) : [];
    rows.push(...page);
    onLoaded?.(rows.length);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

/** Valor entre aspas dentro de `or=(...)`: data e hora traz `:` e `.`. */
const q = (value: string) => `"${value}"`;

/** "data principal no período" OU "sem data principal e criada no período". */
function timestampOrCreated(column: string, window: { from: string; to: string }): string {
  return (
    `and(${column}.gte.${q(window.from)},${column}.lt.${q(window.to)}),` +
    `and(${column}.is.null,created_at.gte.${q(window.from)},created_at.lt.${q(window.to)})`
  );
}

function withEmitter(query: Query, input: FiscalExportInput): Query {
  return input.fiscal_config_id ? query.eq('fiscal_config_id', input.fiscal_config_id) : query;
}

const GOODS_LIGHT = 'id,fiscal_config_id,status,official_status,environment,series,number,authorized_at,created_at';
const GOODS_FULL =
  `${GOODS_LIGHT},access_key,protocol,draft_payload,processed_xml_path,last_error_message,cancelled_at`;

async function fetchGoods(
  model: 55 | 65,
  input: FiscalExportInput,
  signal: AbortSignal,
  light: boolean,
  onLoaded?: (loaded: number) => void,
): Promise<FiscalExportDocument[]> {
  const kind: FiscalDocKind = model === 55 ? 'nfe' : 'nfce';
  const table = model === 55 ? 'nfe_documents' : 'nfce_documents';
  // `direction` só existe na NF-e; a NFC-e é sempre saída.
  const extra = model === 55 ? ',direction' : '';
  const pdfColumn = model === 55 ? ',danfe_pdf_path' : ',danfce_pdf_path';
  const columns = light ? `${GOODS_LIGHT}${extra}` : `${GOODS_FULL}${extra}${pdfColumn}`;
  const window = utcWindow(input);
  const rows = await fetchAll(
    kind,
    () =>
      withEmitter(
        from(table)
          .select(columns)
          .eq('company_id', input.company_id)
          .eq('environment', input.environment === 'producao' ? 1 : 2)
          .neq('status', 'draft')
          .or(timestampOrCreated('authorized_at', window)),
        input,
      ),
    signal,
    onLoaded,
  );
  return rows
    .map((row) => normalizeGoodsRow(row, model, input.time_zone))
    .filter((doc): doc is FiscalExportDocument => !!doc && isInPeriod(doc.date, input));
}

const NFSE_LIGHT = 'id,fiscal_config_id,status,fiscal_ambiente,numero_nfse,data_competencia,created_at';
const NFSE_OWN =
  `${NFSE_LIGHT},chave_acesso,protocolo,descricao_servico,valor_servico,valor_iss,valor_pis,valor_cofins,` +
  'valor_csll,valor_irrf,valor_inss,error_message,tomador_avulso,xml_autorizado,xml_cancelamento';
const NFSE_FULL = `${NFSE_OWN},customer:customers!nfse_emissions_customer_id_fkey(name,document)`;

async function fetchNfse(
  input: FiscalExportInput,
  signal: AbortSignal,
  light: boolean,
  onLoaded?: (loaded: number) => void,
): Promise<FiscalExportDocument[]> {
  const window = utcWindow(input);
  // Nota antiga pode não ter o ambiente gravado; ela só existiu em produção.
  const environment =
    input.environment === 'producao'
      ? 'fiscal_ambiente.eq.producao,fiscal_ambiente.is.null'
      : 'fiscal_ambiente.eq.homologacao';
  const period =
    `and(data_competencia.gte.${input.start_date},data_competencia.lte.${input.end_date}),` +
    `and(data_competencia.is.null,created_at.gte.${q(window.from)},created_at.lt.${q(window.to)})`;
  const load = (columns: string) =>
    fetchAll(
      'nfse',
      () =>
        withEmitter(
          from('nfse_emissions')
            .select(columns)
            .eq('company_id', input.company_id)
            .neq('status', 'rascunho')
            .or(environment)
            .or(period),
          input,
        ),
      signal,
      onLoaded,
    );
  let rows: Row[];
  try {
    rows = await load(light ? NFSE_LIGHT : NFSE_FULL);
  } catch (error) {
    if (light || error instanceof FiscalExportCancelledError || signal.aborted) throw error;
    // Usuário sem leitura do cadastro de clientes: a nota entra mesmo assim,
    // só sem o nome do tomador cadastrado (o avulso continua valendo).
    rows = await load(NFSE_OWN);
  }
  return rows
    .map((row) => normalizeNfseRow(row, input.time_zone))
    .filter((doc): doc is FiscalExportDocument => !!doc && isInPeriod(doc.date, input));
}

const INBOUND_NFE_LIGHT = 'id,fiscal_config_id,situacao_sefaz,data_emissao,created_at';
const INBOUND_NFE_FULL = `${INBOUND_NFE_LIGHT},chave,numero,serie,emitente_nome,emitente_cnpj,natureza,valor,resumo,xml_content`;

async function fetchInboundNfe(
  input: FiscalExportInput,
  signal: AbortSignal,
  light: boolean,
  onLoaded?: (loaded: number) => void,
): Promise<FiscalExportDocument[]> {
  // A SEFAZ só distribui documento de produção: em homologação não há recebidas.
  if (input.environment !== 'producao') return [];
  const window = utcWindow(input);
  const rows = await fetchAll(
    'inbound_nfe',
    () =>
      withEmitter(
        from('inbound_nfe')
          .select(light ? INBOUND_NFE_LIGHT : INBOUND_NFE_FULL)
          .eq('company_id', input.company_id)
          .or(timestampOrCreated('data_emissao', window)),
        input,
      ),
    signal,
    onLoaded,
  );
  return rows
    .map((row) => normalizeInboundNfeRow(row, input.time_zone))
    .filter((doc): doc is FiscalExportDocument => !!doc && isInPeriod(doc.date, input));
}

const INBOUND_NFSE_LIGHT = 'id,fiscal_config_id,situacao,competencia,data_emissao,created_at';
const INBOUND_NFSE_FULL =
  `${INBOUND_NFSE_LIGHT},chave_acesso,numero,serie,data_cancelamento,prestador_nome,prestador_documento,` +
  'discriminacao,valor_servico,valor_iss,resumo,xml_content';

async function fetchInboundNfse(
  input: FiscalExportInput,
  signal: AbortSignal,
  light: boolean,
  onLoaded?: (loaded: number) => void,
): Promise<FiscalExportDocument[]> {
  if (input.environment !== 'producao') return [];
  const window = utcWindow(input);
  const period =
    `and(competencia.gte.${input.start_date},competencia.lte.${input.end_date}),` +
    `and(competencia.is.null,data_emissao.gte.${q(window.from)},data_emissao.lt.${q(window.to)}),` +
    `and(competencia.is.null,data_emissao.is.null,created_at.gte.${q(window.from)},created_at.lt.${q(window.to)})`;
  const rows = await fetchAll(
    'inbound_nfse',
    () =>
      withEmitter(
        from('inbound_nfse')
          .select(light ? INBOUND_NFSE_LIGHT : INBOUND_NFSE_FULL)
          .eq('company_id', input.company_id)
          .or(period),
        input,
      ),
    signal,
    onLoaded,
  );
  return rows
    .map((row) => normalizeInboundNfseRow(row, input.time_zone))
    .filter((doc): doc is FiscalExportDocument => !!doc && isInPeriod(doc.date, input));
}

export interface FetchOptions {
  /**
   * `light`: só o necessário para CONTAR (resumo do modal), sem XML nem dados
   * do documento. A exportação de verdade usa a consulta completa.
   */
  light?: boolean;
  onLoaded?: (loaded: number) => void;
}

/**
 * Todos os documentos do período para os tipos pedidos, SEM aplicar os filtros
 * de situação e operação: quem chama decide (o mapa de numeração precisa da
 * sequência inteira; o pacote, só do que foi marcado).
 */
export async function fetchFiscalDocuments(
  input: FiscalExportInput,
  signal: AbortSignal,
  options: FetchOptions = {},
): Promise<FiscalExportDocument[]> {
  const light = options.light === true;
  let loadedBefore = 0;
  const all: FiscalExportDocument[] = [];
  const report = (loaded: number) => options.onLoaded?.(loadedBefore + loaded);
  for (const kind of input.kinds) {
    let docs: FiscalExportDocument[];
    if (kind === 'nfe') docs = await fetchGoods(55, input, signal, light, report);
    else if (kind === 'nfce') docs = await fetchGoods(65, input, signal, light, report);
    else if (kind === 'nfse') docs = await fetchNfse(input, signal, light, report);
    else if (kind === 'inbound_nfe') docs = await fetchInboundNfe(input, signal, light, report);
    else docs = await fetchInboundNfse(input, signal, light, report);
    all.push(...docs);
    loadedBefore = all.length;
  }
  return all;
}

/** Nome de quem gerou o pacote, para o cabeçalho do PDF e do LEIA-ME. */
export async function fetchGeneratorName(userId: string, fallback: string, signal: AbortSignal): Promise<string> {
  try {
    const { data } = await supabase.from('profiles').select('full_name').eq('user_id', userId).abortSignal(signal).maybeSingle();
    const name = typeof data?.full_name === 'string' ? data.full_name.trim() : '';
    return name || fallback;
  } catch {
    return fallback;
  }
}

export type { FiscalExportCompany };
