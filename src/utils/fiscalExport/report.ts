// Modelo único dos relatórios do pacote (planilha, PDF e LEIA-ME).
// Tudo aqui é PURO: recebe os documentos já normalizados e devolve os números
// que os três arquivos mostram, para que nunca divirjam entre si.

import { buildNumberingMap, type NumberingMap } from './numberingMap';
import { fiscalKindLabel } from './normalize';
import type {
  FiscalDocArtifacts,
  FiscalDocKind,
  FiscalExportCompany,
  FiscalExportDocument,
  FiscalExportInput,
  FiscalMissingEntry,
} from './types';
import { FISCAL_DOC_KINDS } from './types';

export interface FiscalNumberingGroup {
  /** "NF-e" ou "NFC-e", com o emitente quando há mais de um CNPJ. */
  label: string;
  map: NumberingMap;
}

export interface FiscalKindSummary {
  kind: FiscalDocKind;
  label: string;
  autorizadas: number;
  canceladas: number;
  rejeitadas: number;
  /** Soma só das autorizadas: é o valor com efeito fiscal no período. */
  valorAutorizadas: number;
  valorCanceladas: number;
}

export interface FiscalReportData {
  company: FiscalExportCompany;
  input: FiscalExportInput;
  generatedBy: string;
  generatedAt: Date;
  /** Documentos que entraram no pacote, já ordenados. */
  documents: FiscalExportDocument[];
  artifacts: Map<string, FiscalDocArtifacts>;
  missing: FiscalMissingEntry[];
  /** Em processamento no período: ficaram fora e precisam de atenção. */
  pending: FiscalExportDocument[];
  summary: FiscalKindSummary[];
  numbering: FiscalNumberingGroup[];
  emitterLabels: Record<string, string>;
  multiEmitter: boolean;
}

const KIND_ORDER = new Map(FISCAL_DOC_KINDS.map((kind, index) => [kind, index]));

/** Ordem de leitura do contador: tipo, operação, série e número (data como desempate). */
export function sortDocuments(docs: FiscalExportDocument[]): FiscalExportDocument[] {
  const numeric = (value: string | null) => {
    const parsed = Number(value);
    return value != null && Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
  };
  return [...docs].sort(
    (a, b) =>
      (KIND_ORDER.get(a.kind) ?? 0) - (KIND_ORDER.get(b.kind) ?? 0) ||
      a.direction.localeCompare(b.direction) * -1 ||
      numeric(a.series) - numeric(b.series) ||
      numeric(a.number) - numeric(b.number) ||
      a.date.localeCompare(b.date) ||
      a.id.localeCompare(b.id),
  );
}

export function buildSummary(docs: FiscalExportDocument[], kinds: FiscalDocKind[]): FiscalKindSummary[] {
  return FISCAL_DOC_KINDS.filter((kind) => kinds.includes(kind)).map((kind) => {
    const ofKind = docs.filter((doc) => doc.kind === kind);
    const sum = (status: FiscalExportDocument['status']) =>
      ofKind.filter((doc) => doc.status === status).reduce((acc, doc) => acc + doc.total, 0);
    const count = (status: FiscalExportDocument['status']) => ofKind.filter((doc) => doc.status === status).length;
    return {
      kind,
      label: fiscalKindLabel(kind),
      autorizadas: count('autorizada'),
      canceladas: count('cancelada'),
      rejeitadas: count('rejeitada'),
      valorAutorizadas: sum('autorizada'),
      valorCanceladas: sum('cancelada'),
    };
  });
}

const NUMBERING_STATUS: Record<FiscalExportDocument['status'], string> = {
  autorizada: 'emitida',
  cancelada: 'cancelada',
  rejeitada: 'rejeitada',
  pendente: 'pendente',
};

/**
 * Mapa de numeração das notas EMITIDAS pela empresa (NF-e e NFC-e), um por
 * emitente e modelo: cada combinação tem a própria sequência na SEFAZ.
 *
 * Recebe TODOS os documentos numerados do período, não só os marcados no
 * modal, senão um filtro de situação viraria um buraco falso. NFS-e fica de
 * fora: o número dela é atribuído pelo ambiente nacional, não pela empresa.
 */
export function buildNumberingGroups(
  allDocs: FiscalExportDocument[],
  emitterLabels: Record<string, string>,
  multiEmitter: boolean,
): FiscalNumberingGroup[] {
  const groups = new Map<string, { label: string; docs: FiscalExportDocument[] }>();
  for (const doc of allDocs) {
    if (doc.kind !== 'nfe' && doc.kind !== 'nfce') continue;
    if (doc.number == null || doc.series == null) continue;
    const emitter = doc.fiscal_config_id ?? '';
    const key = `${doc.kind}|${emitter}`;
    let group = groups.get(key);
    if (!group) {
      const model = doc.kind === 'nfe' ? 'NF-e' : 'NFC-e';
      const emitterLabel = multiEmitter && emitter ? emitterLabels[emitter] : null;
      group = { label: emitterLabel ? `${model} · ${emitterLabel}` : model, docs: [] };
      groups.set(key, group);
    }
    group.docs.push(doc);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, group]) => ({
      label: group.label,
      map: buildNumberingMap(
        group.docs.map((doc) => ({
          serie: Number(doc.series),
          numero: Number(doc.number),
          invoice_type: doc.direction,
          status: NUMBERING_STATUS[doc.status],
          nfe_key: doc.access_key,
          issue_date: doc.date,
        })),
        [],
      ),
    }))
    .filter((group) => group.map.rows.length > 0);
}

// ─── Formatação compartilhada ────────────────────────────────────────────────

/** YYYY-MM-DD → DD/MM/YYYY, sem passar por Date (não há fuso a converter). */
export function formatDay(day: string | null | undefined): string {
  if (!day) return '';
  const [y, m, d] = day.slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : day;
}

export function formatMoney(value: number): string {
  // O Intl separa "R$" do valor com espaço não separável, que fontes de PDF não desenham.
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\s/g, ' ');
}

export function formatDocument(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length === 14) return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (digits.length === 11) return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return value ?? '';
}

export function formatGeneratedAt(date: Date, timeZone: string | null): string {
  try {
    return date.toLocaleString('pt-BR', {
      timeZone: timeZone || undefined,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toLocaleString('pt-BR');
  }
}

/** Como o arquivo de um documento aparece nas listas ("Incluído", "Não disponível" ou vazio). */
export function fileCell(
  doc: FiscalExportDocument,
  artifacts: Map<string, FiscalDocArtifacts>,
  file: 'xml' | 'pdf',
  requested: boolean,
): string {
  if (!requested) return '';
  const entry = artifacts.get(doc.id);
  if (file === 'xml') {
    if (entry?.xml) return 'Incluído';
    return doc.status === 'rejeitada' ? '' : 'Não disponível';
  }
  if (entry?.pdf) return 'Incluído';
  // PDF só é esperado de nota autorizada e que não seja recebida.
  const expected = doc.status === 'autorizada' && doc.kind !== 'inbound_nfe' && doc.kind !== 'inbound_nfse';
  return expected ? 'Não disponível' : '';
}

export function describeFilters(input: FiscalExportInput): string[] {
  const situacoes = [
    input.include_autorizadas && 'autorizadas',
    input.include_canceladas && 'canceladas',
    input.include_rejeitadas && 'rejeitadas',
  ].filter(Boolean);
  const lines = [
    `Documentos: ${input.kinds.map(fiscalKindLabel).join(', ')}`,
    `Situação: ${situacoes.join(', ')}`,
    `Ambiente: ${input.environment === 'producao' ? 'Produção' : 'Homologação (sem valor fiscal)'}`,
  ];
  if (input.kinds.includes('nfe')) {
    const operacoes = [input.include_saida && 'saída', input.include_entrada && 'entrada'].filter(Boolean);
    lines.splice(1, 0, `Operação da NF-e: ${operacoes.join(' e ')}`);
  }
  return lines;
}

export const missingFileLabel = (missing: FiscalMissingEntry['missing']): string =>
  missing === 'xml' ? 'XML' : missing === 'pdf' ? 'PDF' : 'XML do cancelamento';
