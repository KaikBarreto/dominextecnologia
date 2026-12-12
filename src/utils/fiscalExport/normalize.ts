// Normalização PURA das cinco fontes fiscais para `FiscalExportDocument`.
// Sem acesso a banco aqui: quem busca é `fetchDocuments.ts`.

import { dateInTz } from '@/lib/timezone';
import type {
  FiscalDocKind,
  FiscalDocStatus,
  FiscalEnvironment,
  FiscalExportCounts,
  FiscalExportDocument,
  FiscalExportInput,
} from './types';
import { emptyCounts } from './types';

type Row = Record<string, unknown>;

const asRecord = (value: unknown): Row =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {};
const text = (value: unknown): string | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};
const money = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

// ─── Situação ────────────────────────────────────────────────────────────────

/**
 * NF-e e NFC-e. `null` = fora do acervo fiscal (rascunho nunca transmitido).
 *
 * Cancelamento pedido e ainda não confirmado continua AUTORIZADA: a nota segue
 * válida e com efeito fiscal até a SEFAZ homologar o evento. Denegada entra em
 * rejeitada porque não gera documento com valor fiscal para o cliente.
 */
export function goodsDocStatus(status: unknown, officialStatus: unknown): FiscalDocStatus | null {
  const value = text(status) ?? 'draft';
  if (value === 'draft') return null;
  if (text(officialStatus) === 'denegada') return 'rejeitada';
  if (value === 'authorized' || value === 'cancellation_pending') return 'autorizada';
  if (value === 'cancelled') return 'cancelada';
  if (value === 'rejected') return 'rejeitada';
  return 'pendente';
}

/**
 * NFS-e emitida. `falhou` é legado e nunca terminal (o servidor o reconcilia
 * como confirmação pendente), por isso não vira rejeitada aqui.
 */
export function nfseDocStatus(status: unknown): FiscalDocStatus | null {
  const value = text(status) ?? 'rascunho';
  if (value === 'rascunho') return null;
  if (value === 'autorizada' || value === 'cancelamento_pendente') return 'autorizada';
  if (value === 'cancelada') return 'cancelada';
  if (value === 'rejeitada') return 'rejeitada';
  return 'pendente';
}

export function inboundNfeDocStatus(situacao: unknown): FiscalDocStatus {
  const value = text(situacao);
  if (value === 'cancelada') return 'cancelada';
  if (value === 'denegada') return 'rejeitada';
  return 'autorizada';
}

/** Substituída deixa de valer como documento: vai junto das canceladas. */
export function inboundNfseDocStatus(situacao: unknown): FiscalDocStatus {
  const value = text(situacao);
  return value === 'cancelada' || value === 'substituida' ? 'cancelada' : 'autorizada';
}

// ─── Período ─────────────────────────────────────────────────────────────────

/** Dia civil (YYYY-MM-DD) de um valor de data pura OU de data e hora, no fuso da empresa. */
export function civilDay(value: unknown, timeZone: string | null): string | null {
  const raw = text(value);
  if (!raw) return null;
  // Data pura (competência): já é o dia civil, sem conversão de fuso.
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  try {
    return dateInTz(raw, timeZone);
  } catch {
    return null;
  }
}

export function isInPeriod(day: string | null, input: Pick<FiscalExportInput, 'start_date' | 'end_date'>): boolean {
  return !!day && day >= input.start_date && day <= input.end_date;
}

/**
 * Janela em UTC com folga de um dia para cada lado. O recorte exato é feito
 * depois por dia civil no fuso da empresa (`isInPeriod`); a folga só garante
 * que nenhuma nota emitida perto da meia-noite fique fora da consulta.
 */
export function utcWindow(input: Pick<FiscalExportInput, 'start_date' | 'end_date'>): { from: string; to: string } {
  const shift = (day: string, delta: number) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + delta)).toISOString();
  };
  return { from: shift(input.start_date, -1), to: shift(input.end_date, 2) };
}

// ─── Filtros do modal ────────────────────────────────────────────────────────

export function matchesStatusFilter(
  status: FiscalDocStatus,
  input: Pick<FiscalExportInput, 'include_autorizadas' | 'include_canceladas' | 'include_rejeitadas'>,
): boolean {
  if (status === 'autorizada') return input.include_autorizadas;
  if (status === 'cancelada') return input.include_canceladas;
  if (status === 'rejeitada') return input.include_rejeitadas;
  return false; // pendente nunca entra no pacote
}

/** Operação (entrada/saída) só existe como escolha na NF-e modelo 55. */
export function matchesDirectionFilter(
  doc: Pick<FiscalExportDocument, 'kind' | 'direction'>,
  input: Pick<FiscalExportInput, 'include_saida' | 'include_entrada'>,
): boolean {
  if (doc.kind !== 'nfe') return true;
  return doc.direction === 'entrada' ? input.include_entrada : input.include_saida;
}

/** Documentos que entram no pacote, já respeitando situação e operação. */
export function selectForPackage(docs: FiscalExportDocument[], input: FiscalExportInput): FiscalExportDocument[] {
  return docs.filter((doc) => matchesStatusFilter(doc.status, input) && matchesDirectionFilter(doc, input));
}

/** Contagem por tipo e situação, respeitando a operação escolhida (para o resumo do modal). */
export function countDocuments(docs: FiscalExportDocument[], input: FiscalExportInput): FiscalExportCounts {
  const counts = emptyCounts();
  for (const doc of docs) {
    if (!matchesDirectionFilter(doc, input)) continue;
    const bucket = counts[doc.kind];
    if (doc.status === 'autorizada') bucket.autorizadas += 1;
    else if (doc.status === 'cancelada') bucket.canceladas += 1;
    else if (doc.status === 'rejeitada') bucket.rejeitadas += 1;
    else bucket.pendentes += 1;
  }
  return counts;
}

// ─── Linhas do banco → documento ─────────────────────────────────────────────

const goodsEnvironment = (value: unknown): FiscalEnvironment => (Number(value) === 1 ? 'producao' : 'homologacao');

export function normalizeGoodsRow(
  row: Row,
  model: 55 | 65,
  timeZone: string | null,
): FiscalExportDocument | null {
  const status = goodsDocStatus(row.status, row.official_status);
  if (!status) return null;
  const payload = asRecord(row.draft_payload);
  const party = asRecord(payload.party);
  const items = Array.isArray(payload.items) ? payload.items : [];
  // Mesma soma da listagem (GoodsFiscalTab): total dos itens do documento.
  const total = items.reduce((sum, entry) => sum + money(asRecord(entry).total), 0);
  // Data de emissão = autorização; sem ela (rejeitada, em processamento) vale a criação.
  const day = civilDay(row.authorized_at, timeZone) ?? civilDay(row.created_at, timeZone);
  if (!day) return null;
  const pdfPath = model === 55 ? row.danfe_pdf_path : row.danfce_pdf_path;
  const direction = model === 55 && (text(row.direction) ?? text(payload.direction)) === 'entrada' ? 'entrada' : 'saida';
  return {
    id: String(row.id),
    kind: model === 55 ? 'nfe' : 'nfce',
    status,
    direction,
    fiscal_config_id: text(row.fiscal_config_id),
    environment: goodsEnvironment(row.environment),
    number: row.number ? String(row.number) : null,
    series: row.series != null && row.number ? String(row.series) : null,
    access_key: text(row.access_key),
    protocol: text(row.protocol),
    date: day,
    cancelled_at: text(row.cancelled_at),
    party_name: text(party.name),
    party_document: text(party.document),
    description: text(payload.nature),
    total,
    iss: null,
    retentions: null,
    error_message: status === 'rejeitada' ? text(row.last_error_message) : null,
    inline_xml: null,
    inline_cancel_xml: null,
    has_stored_xml: !!text(row.processed_xml_path),
    has_stored_pdf: !!text(pdfPath),
    summary_only: false,
  };
}

export function normalizeNfseRow(row: Row, timeZone: string | null): FiscalExportDocument | null {
  const status = nfseDocStatus(row.status);
  if (!status) return null;
  // Mesma régua da listagem: competência quando existe, senão a criação.
  const day = civilDay(row.data_competencia, timeZone) ?? civilDay(row.created_at, timeZone);
  if (!day) return null;
  const customer = asRecord(row.customer);
  const avulso = asRecord(row.tomador_avulso);
  const ambiente = text(row.fiscal_ambiente);
  const retentions =
    money(row.valor_pis) + money(row.valor_cofins) + money(row.valor_csll) + money(row.valor_irrf) + money(row.valor_inss);
  return {
    id: String(row.id),
    kind: 'nfse',
    status,
    direction: 'saida',
    fiscal_config_id: text(row.fiscal_config_id),
    environment: ambiente === 'producao' || ambiente === 'homologacao' ? ambiente : null,
    number: text(row.numero_nfse),
    series: null,
    access_key: text(row.chave_acesso),
    protocol: text(row.protocolo),
    date: day,
    cancelled_at: null,
    party_name: text(customer.name) ?? text(avulso.nome),
    party_document: text(customer.document) ?? text(avulso.documento),
    description: text(row.descricao_servico),
    total: money(row.valor_servico),
    iss: row.valor_iss == null ? null : money(row.valor_iss),
    retentions,
    error_message: status === 'rejeitada' ? text(row.error_message) : null,
    inline_xml: text(row.xml_autorizado),
    inline_cancel_xml: text(row.xml_cancelamento),
    has_stored_xml: false,
    has_stored_pdf: false,
    summary_only: false,
  };
}

export function normalizeInboundNfeRow(row: Row, timeZone: string | null): FiscalExportDocument | null {
  const day = civilDay(row.data_emissao, timeZone) ?? civilDay(row.created_at, timeZone);
  if (!day) return null;
  const xml = text(row.xml_content);
  return {
    id: String(row.id),
    kind: 'inbound_nfe',
    status: inboundNfeDocStatus(row.situacao_sefaz),
    direction: 'entrada',
    fiscal_config_id: text(row.fiscal_config_id),
    environment: null,
    number: row.numero != null ? String(row.numero) : null,
    series: row.serie != null ? String(row.serie) : null,
    access_key: text(row.chave),
    protocol: null,
    date: day,
    cancelled_at: null,
    party_name: text(row.emitente_nome),
    party_document: text(row.emitente_cnpj),
    description: text(row.natureza),
    total: money(row.valor),
    iss: null,
    retentions: null,
    error_message: null,
    inline_xml: xml,
    inline_cancel_xml: null,
    has_stored_xml: false,
    has_stored_pdf: false,
    summary_only: row.resumo === true && !xml,
  };
}

export function normalizeInboundNfseRow(row: Row, timeZone: string | null): FiscalExportDocument | null {
  // Competência é a data certa para o fechamento; emissão é o plano B.
  const day =
    civilDay(row.competencia, timeZone) ?? civilDay(row.data_emissao, timeZone) ?? civilDay(row.created_at, timeZone);
  if (!day) return null;
  const xml = text(row.xml_content);
  return {
    id: String(row.id),
    kind: 'inbound_nfse',
    status: inboundNfseDocStatus(row.situacao),
    direction: 'entrada',
    fiscal_config_id: text(row.fiscal_config_id),
    environment: null,
    number: text(row.numero),
    series: text(row.serie),
    access_key: text(row.chave_acesso),
    protocol: null,
    date: day,
    cancelled_at: text(row.data_cancelamento),
    party_name: text(row.prestador_nome),
    party_document: text(row.prestador_documento),
    description: text(row.discriminacao),
    total: money(row.valor_servico),
    iss: row.valor_iss == null ? null : money(row.valor_iss),
    retentions: null,
    error_message: null,
    inline_xml: xml,
    inline_cancel_xml: null,
    has_stored_xml: false,
    has_stored_pdf: false,
    summary_only: row.resumo === true && !xml,
  };
}

// ─── XML da NFS-e guardado no histórico de eventos ───────────────────────────

/**
 * O motor próprio devolve o XML dentro da resposta registrada em
 * `nfse_events.payload`. O mesmo campo pode trazer a NFS-e autorizada ou o
 * evento de cancelamento, então a classificação é pelo CONTEÚDO, nunca pelo
 * nome do evento.
 */
export function classifyNfseXml(xml: unknown): 'nfse' | 'evento' | null {
  const value = text(xml);
  if (!value || !value.startsWith('<')) return null;
  if (/<(\w+:)?(evento|pedRegEvento|infEvento)[\s>]/.test(value)) return 'evento';
  if (/<(\w+:)?(NFSe|infNFSe)[\s>]/.test(value)) return 'nfse';
  return null;
}

// ─── Nomes de pasta e arquivo dentro do ZIP ──────────────────────────────────

const KIND_FOLDER: Record<FiscalDocKind, string> = {
  nfe: 'NF-e',
  nfce: 'NFC-e',
  nfse: 'NFS-e',
  inbound_nfe: 'Recebidas/NF-e',
  inbound_nfse: 'Recebidas/NFS-e',
};

const KIND_LABEL: Record<FiscalDocKind, string> = {
  nfe: 'NF-e',
  nfce: 'NFC-e',
  nfse: 'NFS-e',
  inbound_nfe: 'NF-e',
  inbound_nfse: 'NFS-e',
};

export const fiscalKindLabel = (kind: FiscalDocKind): string =>
  kind === 'inbound_nfe' ? 'NF-e recebida' : kind === 'inbound_nfse' ? 'NFS-e recebida' : KIND_LABEL[kind];

export const fiscalStatusLabel = (status: FiscalDocStatus): string =>
  status === 'autorizada'
    ? 'Autorizada'
    : status === 'cancelada'
      ? 'Cancelada'
      : status === 'rejeitada'
        ? 'Rejeitada'
        : 'Em processamento';

/** Remove o que o Windows, o macOS e o Linux não aceitam em nome de arquivo. */
export function sanitizeFilePart(value: string, max = 60): string {
  return value
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/**
 * Pasta do documento. Com período de vários meses, a primeira pasta é o mês
 * (YYYY-MM); num mês só a estrutura fica plana. Canceladas ficam em subpasta
 * para a pasta principal conter só o que tem efeito fiscal.
 */
export function documentFolder(doc: FiscalExportDocument, multiMonth: boolean, file: 'xml' | 'pdf'): string {
  const parts: string[] = [];
  if (multiMonth) parts.push(doc.date.slice(0, 7));
  parts.push(KIND_FOLDER[doc.kind]);
  if (doc.kind === 'nfe') parts.push(doc.direction === 'entrada' ? 'Entrada' : 'Saída');
  parts.push(file === 'xml' ? 'XML' : 'PDF');
  if (doc.status === 'cancelada') parts.push('Canceladas');
  else if (doc.status === 'rejeitada') parts.push('Rejeitadas');
  return parts.join('/');
}

/** Nome-base estável e legível: tipo, número, série e a outra parte. */
export function documentBaseName(doc: FiscalExportDocument): string {
  const number = doc.number ?? `sem-numero-${doc.id.slice(0, 6)}`;
  const pieces = [`${KIND_LABEL[doc.kind]} ${number}`];
  if (doc.series && doc.kind !== 'nfse') pieces.push(`série ${doc.series}`);
  // Recebidas: o número se repete entre fornecedores, então o emitente desempata.
  if (doc.kind === 'inbound_nfe' || doc.kind === 'inbound_nfse') {
    const party = sanitizeFilePart(doc.party_name ?? doc.party_document ?? '', 40);
    if (party) pieces.push(party);
  }
  return sanitizeFilePart(pieces.join(' - '), 110);
}

/** Garante nome único dentro do ZIP (número repetido entre emitentes, por exemplo). */
export function uniquePath(used: Set<string>, folder: string, base: string, extension: string): string {
  let candidate = `${folder}/${base}.${extension}`;
  let index = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${folder}/${base} (${index}).${extension}`;
    index += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export function spansMultipleMonths(input: Pick<FiscalExportInput, 'start_date' | 'end_date'>): boolean {
  return input.start_date.slice(0, 7) !== input.end_date.slice(0, 7);
}
