// Tipos da exportação contábil da Dominex.
//
// Base: pipeline client-side da EcoSistema (src/utils/contabilExport). A
// diferença é o acervo: lá existe uma tabela única de NF-e; aqui são cinco
// fontes (NF-e, NFC-e, NFS-e emitidas, NF-e recebidas e NFS-e recebidas), cada
// uma com colunas e guarda de arquivo próprias. Tudo é normalizado em
// `FiscalExportDocument` para que planilha, PDF, LEIA-ME e ZIP não precisem
// conhecer a origem.

export type FiscalDocKind = 'nfe' | 'nfce' | 'nfse' | 'inbound_nfe' | 'inbound_nfse';

export const FISCAL_DOC_KINDS: FiscalDocKind[] = ['nfe', 'nfce', 'nfse', 'inbound_nfe', 'inbound_nfse'];

/** Situação normalizada entre as cinco fontes. */
export type FiscalDocStatus = 'autorizada' | 'cancelada' | 'rejeitada' | 'pendente';

export type FiscalEnvironment = 'producao' | 'homologacao';

export interface FiscalExportInput {
  company_id: string;
  /** null = todos os CNPJs emitentes. */
  fiscal_config_id: string | null;
  /** Dia civil inclusivo, no fuso da empresa (YYYY-MM-DD). */
  start_date: string;
  end_date: string;
  /** Fuso da empresa: define a que dia pertence cada data e hora de emissão. */
  time_zone: string | null;
  kinds: FiscalDocKind[];
  /** Vale só para NF-e (modelo 55). */
  include_saida: boolean;
  include_entrada: boolean;
  include_autorizadas: boolean;
  include_canceladas: boolean;
  include_rejeitadas: boolean;
  environment: FiscalEnvironment;
  include_xml: boolean;
  /** DANFE e DANFCE, já guardados junto da nota. */
  include_goods_pdf: boolean;
  /** DANFSe: gerado nota a nota sob demanda, por isso é opcional e mais lento. */
  include_nfse_pdf: boolean;
  include_excel: boolean;
  include_pdf_summary: boolean;
}

export interface FiscalExportDocument {
  id: string;
  kind: FiscalDocKind;
  status: FiscalDocStatus;
  /** 'entrada' | 'saida' para NF-e; NFC-e e NFS-e emitidas são sempre saída; recebidas são entrada. */
  direction: 'entrada' | 'saida';
  fiscal_config_id: string | null;
  environment: FiscalEnvironment | null;
  number: string | null;
  series: string | null;
  access_key: string | null;
  protocol: string | null;
  /** Dia civil de referência (YYYY-MM-DD) usado no recorte do período. */
  date: string;
  cancelled_at: string | null;
  party_name: string | null;
  party_document: string | null;
  /** Natureza da operação (NF-e/NFC-e) ou descrição do serviço (NFS-e). */
  description: string | null;
  total: number;
  /** ISS destacado (NFS-e). */
  iss: number | null;
  /** Soma das retenções federais e INSS informadas na NFS-e. */
  retentions: number | null;
  /** Motivo de rejeição, quando houver. */
  error_message: string | null;
  /** XML que já veio na própria linha (recebidas e NFS-e com coluna preenchida). */
  inline_xml: string | null;
  /** XML do evento de cancelamento que já veio na própria linha (NFS-e). */
  inline_cancel_xml: string | null;
  /** NF-e/NFC-e: existe arquivo guardado para baixar pela rota fiscal. */
  has_stored_xml: boolean;
  has_stored_pdf: boolean;
  /** Recebida que só tem o resumo da SEFAZ (ainda sem XML completo). */
  summary_only: boolean;
}

/** Arquivos efetivamente obtidos para um documento. */
export interface FiscalDocArtifacts {
  xml: string | null;
  cancel_xml: string | null;
  pdf: Uint8Array | null;
}

export interface FiscalExportCompany {
  name: string;
  cnpj: string | null;
  /** Rótulo do emitente filtrado, quando o pacote é de um CNPJ só. */
  emitter_label: string | null;
}

export interface FiscalKindCounts {
  autorizadas: number;
  canceladas: number;
  rejeitadas: number;
  /** Em processamento no período: ficam fora do pacote e são avisadas. */
  pendentes: number;
}

export type FiscalExportCounts = Record<FiscalDocKind, FiscalKindCounts>;

export interface FiscalMissingEntry {
  kind: FiscalDocKind;
  number: string | null;
  series: string | null;
  date: string;
  party_name: string | null;
  access_key: string | null;
  missing: 'xml' | 'pdf' | 'cancel_xml';
  reason: string;
}

export interface FiscalExportStats {
  total_documents: number;
  by_kind: Record<FiscalDocKind, number>;
  xml_files: number;
  cancel_xml_files: number;
  pdf_files: number;
  missing: number;
  pending_skipped: number;
}

export interface FiscalExportProgress {
  progress_percent: number;
  message: string;
}

export interface FiscalExportResult {
  blob: Blob;
  filename: string;
  sizeBytes: number;
  stats: FiscalExportStats;
}

export class FiscalExportCancelledError extends Error {
  constructor() {
    super('Exportação cancelada');
    this.name = 'FiscalExportCancelledError';
  }
}

export const emptyKindCounts = (): FiscalKindCounts => ({
  autorizadas: 0,
  canceladas: 0,
  rejeitadas: 0,
  pendentes: 0,
});

export const emptyCounts = (): FiscalExportCounts => ({
  nfe: emptyKindCounts(),
  nfce: emptyKindCounts(),
  nfse: emptyKindCounts(),
  inbound_nfe: emptyKindCounts(),
  inbound_nfse: emptyKindCounts(),
});
