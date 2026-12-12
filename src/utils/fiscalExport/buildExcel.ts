// Planilha "Relação de documentos fiscais": Resumo, uma aba por tipo de
// documento, Mapa de numeração e Pendências. Base: buildExcelClient da
// EcoSistema, ampliado para os cinco tipos de documento da Dominex.

import * as XLSX from 'xlsx';
import { fiscalKindLabel, fiscalStatusLabel } from './normalize';
import type { NumberingMapRow } from './numberingMap';
import {
  describeFilters,
  fileCell,
  formatDay,
  formatDocument,
  formatGeneratedAt,
  missingFileLabel,
  type FiscalReportData,
} from './report';
import type { FiscalDocKind, FiscalExportDocument } from './types';

type Cell = string | number;

const SHEET_NAME: Record<FiscalDocKind, string> = {
  nfe: 'NF-e',
  nfce: 'NFC-e',
  nfse: 'NFS-e',
  inbound_nfe: 'NF-e recebidas',
  inbound_nfse: 'NFS-e recebidas',
};

function sheet(rows: Cell[][], widths: number[]): XLSX.WorkSheet {
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = widths.map((wch) => ({ wch }));
  return worksheet;
}

function buildResumo(data: FiscalReportData): XLSX.WorkSheet {
  const { company, input } = data;
  const rows: Cell[][] = [
    ['Exportação contábil'],
    [company.name],
    [`CNPJ: ${formatDocument(company.cnpj) || 'não informado'}`],
    [`Período: ${formatDay(input.start_date)} a ${formatDay(input.end_date)}`],
    [`Emitente: ${company.emitter_label ?? 'Todos os CNPJs'}`],
    ...describeFilters(input).map((line) => [line]),
    [`Gerado por ${data.generatedBy} em ${formatGeneratedAt(data.generatedAt, input.time_zone)}`],
    [],
    ['Documento', 'Autorizadas', 'Canceladas', 'Rejeitadas', 'Valor das autorizadas', 'Valor das canceladas'],
    ...data.summary.map((line): Cell[] => [
      line.label,
      line.autorizadas,
      line.canceladas,
      line.rejeitadas,
      line.valorAutorizadas,
      line.valorCanceladas,
    ]),
  ];
  if (data.pending.length > 0) {
    rows.push([], [
      `Atenção: ${data.pending.length} documento(s) do período ainda aguardam resposta do fisco e não entraram no pacote.`,
    ]);
  }
  if (data.missing.length > 0) {
    rows.push([], [`Atenção: ${data.missing.length} arquivo(s) não puderam ser incluídos. Veja a aba Pendências.`]);
  }
  return sheet(rows, [52, 13, 13, 13, 22, 22]);
}

function buildKindSheet(data: FiscalReportData, kind: FiscalDocKind, docs: FiscalExportDocument[]): XLSX.WorkSheet {
  const { input, artifacts } = data;
  const received = kind === 'inbound_nfe' || kind === 'inbound_nfse';
  const service = kind === 'nfse' || kind === 'inbound_nfse';
  const wantsPdf = kind === 'nfse' ? input.include_nfse_pdf : !received && input.include_goods_pdf;

  const columns: Array<{ title: string; width: number; value: (doc: FiscalExportDocument) => Cell }> = [];
  if (data.multiEmitter) {
    columns.push({
      title: 'Emitente',
      width: 26,
      value: (doc) => (doc.fiscal_config_id ? data.emitterLabels[doc.fiscal_config_id] ?? '' : ''),
    });
  }
  if (kind === 'nfe') {
    columns.push({ title: 'Operação', width: 10, value: (doc) => (doc.direction === 'entrada' ? 'Entrada' : 'Saída') });
  }
  columns.push({ title: 'Número', width: 12, value: (doc) => doc.number ?? '' });
  if (!service || kind === 'inbound_nfse') columns.push({ title: 'Série', width: 7, value: (doc) => doc.series ?? '' });
  columns.push(
    { title: service ? 'Competência' : 'Emissão', width: 12, value: (doc) => formatDay(doc.date) },
    { title: 'Situação', width: 14, value: (doc) => fiscalStatusLabel(doc.status) },
    {
      title: received ? (service ? 'Prestador' : 'Emitente da nota') : service ? 'Tomador' : 'Destinatário / Remetente',
      width: 36,
      value: (doc) => doc.party_name ?? '',
    },
    { title: 'CNPJ/CPF', width: 20, value: (doc) => formatDocument(doc.party_document) },
    { title: service ? 'Serviço' : 'Natureza da operação', width: 38, value: (doc) => doc.description ?? '' },
    { title: 'Valor', width: 14, value: (doc) => doc.total },
  );
  if (service) {
    columns.push({ title: 'ISS', width: 12, value: (doc) => doc.iss ?? '' });
    if (kind === 'nfse') columns.push({ title: 'Retenções', width: 12, value: (doc) => doc.retentions ?? '' });
  }
  columns.push({ title: 'Chave de acesso', width: 52, value: (doc) => doc.access_key ?? '' });
  if (!received) columns.push({ title: 'Protocolo', width: 18, value: (doc) => doc.protocol ?? '' });
  if (input.include_xml) {
    columns.push({ title: 'XML', width: 15, value: (doc) => fileCell(doc, artifacts, 'xml', true) });
  }
  if (wantsPdf) columns.push({ title: 'PDF', width: 15, value: (doc) => fileCell(doc, artifacts, 'pdf', true) });
  if (!received) columns.push({ title: 'Motivo da rejeição', width: 50, value: (doc) => doc.error_message ?? '' });

  return sheet(
    [columns.map((column) => column.title), ...docs.map((doc) => columns.map((column) => column.value(doc)))],
    columns.map((column) => column.width),
  );
}

const MAP_STATUS: Record<NumberingMapRow['status'], string> = {
  emitida: 'Autorizada',
  cancelada: 'Cancelada',
  rejeitada: 'Rejeitada',
  pendente: 'Em processamento',
  inutilizada: 'Inutilizada',
  buraco: 'SEM REGISTRO, verificar',
};

function buildMapaNumeracao(data: FiscalReportData): XLSX.WorkSheet {
  const rows: Cell[][] = [['', 'Sequência', 'Série', 'Número', 'Operação', 'Situação', 'Chave de acesso', 'Data']];
  for (const group of data.numbering) {
    for (const row of group.map.rows) {
      rows.push([
        row.status === 'buraco' ? '!' : '',
        group.label,
        row.serie,
        row.numero,
        row.tipo === 'entrada' ? 'Entrada' : row.tipo === 'saida' ? 'Saída' : '',
        MAP_STATUS[row.status],
        row.chave ?? '',
        formatDay(row.data),
      ]);
    }
  }
  return sheet(rows, [3, 30, 7, 10, 10, 24, 52, 12]);
}

function buildPendencias(data: FiscalReportData): XLSX.WorkSheet {
  const rows: Cell[][] = [['Documento', 'Número', 'Série', 'Data', 'Nome', 'O que faltou', 'O que fazer']];
  for (const entry of data.missing) {
    rows.push([
      fiscalKindLabel(entry.kind),
      entry.number ?? '',
      entry.series ?? '',
      formatDay(entry.date),
      entry.party_name ?? '',
      missingFileLabel(entry.missing),
      entry.reason,
    ]);
  }
  for (const doc of data.pending) {
    rows.push([
      fiscalKindLabel(doc.kind),
      doc.number ?? '',
      doc.series ?? '',
      formatDay(doc.date),
      doc.party_name ?? '',
      'Documento inteiro',
      'Ainda aguarda resposta do fisco. Confira a situação na tela de notas fiscais e gere o pacote de novo.',
    ]);
  }
  return sheet(rows, [18, 12, 7, 12, 36, 20, 90]);
}

export function buildFiscalExcel(data: FiscalReportData): Uint8Array {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, buildResumo(data), 'Resumo');
  for (const kind of data.input.kinds) {
    const docs = data.documents.filter((doc) => doc.kind === kind);
    if (docs.length === 0) continue;
    XLSX.utils.book_append_sheet(workbook, buildKindSheet(data, kind, docs), SHEET_NAME[kind]);
  }
  if (data.numbering.length > 0) {
    XLSX.utils.book_append_sheet(workbook, buildMapaNumeracao(data), 'Mapa de numeração');
  }
  if (data.missing.length > 0 || data.pending.length > 0) {
    XLSX.utils.book_append_sheet(workbook, buildPendencias(data), 'Pendências');
  }
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(buffer);
}
