// PDF resumo do pacote (A4 paisagem): cabeçalho, totais por documento, relação
// de cada tipo, conferência de numeração e pendências. Base: buildPdfClient da
// EcoSistema. Documento sempre claro e em PT-BR: é peça fiscal para o contador.

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fiscalKindLabel, fiscalStatusLabel } from './normalize';
import {
  describeFilters,
  formatDay,
  formatDocument,
  formatGeneratedAt,
  formatMoney,
  missingFileLabel,
  type FiscalReportData,
} from './report';
import type { FiscalDocKind, FiscalExportDocument } from './types';

const MARGIN = 12;
const HEAD_FILL: [number, number, number] = [39, 39, 42];

type PdfWithTable = jsPDF & { lastAutoTable?: { finalY: number } };

function sectionTitle(doc: PdfWithTable, title: string, afterTable = true): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = afterTable && doc.lastAutoTable ? doc.lastAutoTable.finalY + 9 : 20;
  if (y > pageHeight - 30) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title, MARGIN, y);
  doc.setFont('helvetica', 'normal');
  return y + 3;
}

function kindRows(kind: FiscalDocKind, docs: FiscalExportDocument[]): { head: string[]; body: string[][] } {
  const service = kind === 'nfse' || kind === 'inbound_nfse';
  const head = [
    ...(kind === 'nfe' ? ['Op.'] : []),
    'Número',
    ...(service && kind === 'nfse' ? [] : ['Série']),
    service ? 'Compet.' : 'Emissão',
    'Situação',
    'Nome',
    'CNPJ/CPF',
    'Valor',
    'Chave de acesso',
  ];
  const body = docs.map((doc) => [
    ...(kind === 'nfe' ? [doc.direction === 'entrada' ? 'Entrada' : 'Saída'] : []),
    doc.number ?? '',
    ...(service && kind === 'nfse' ? [] : [doc.series ?? '']),
    formatDay(doc.date),
    fiscalStatusLabel(doc.status),
    doc.party_name ?? '',
    formatDocument(doc.party_document),
    formatMoney(doc.total),
    doc.access_key ?? '',
  ]);
  return { head, body };
}

export function buildFiscalPdf(data: FiscalReportData): Uint8Array {
  const { company, input } = data;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }) as PdfWithTable;
  const width = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Exportação contábil', MARGIN, 15);
  doc.setFontSize(11);
  doc.text('Relação de documentos fiscais', MARGIN, 21);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const lines = [
    company.name,
    `CNPJ: ${formatDocument(company.cnpj) || 'não informado'}`,
    `Período: ${formatDay(input.start_date)} a ${formatDay(input.end_date)}`,
    `Emitente: ${company.emitter_label ?? 'Todos os CNPJs'}`,
    ...describeFilters(input),
  ];
  let y = 27;
  for (const line of lines) {
    doc.text(doc.splitTextToSize(line, width - MARGIN * 2), MARGIN, y);
    y += 4.4;
  }

  autoTable(doc, {
    startY: y + 2,
    margin: { left: MARGIN, right: MARGIN },
    head: [['Documento', 'Autorizadas', 'Canceladas', 'Rejeitadas', 'Valor das autorizadas', 'Valor das canceladas']],
    body: data.summary.map((line) => [
      line.label,
      String(line.autorizadas),
      String(line.canceladas),
      String(line.rejeitadas),
      formatMoney(line.valorAutorizadas),
      formatMoney(line.valorCanceladas),
    ]),
    theme: 'striped',
    styles: { fontSize: 9, cellPadding: 1.8 },
    headStyles: { fillColor: HEAD_FILL, textColor: 255 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
  });

  for (const kind of input.kinds) {
    const docs = data.documents.filter((entry) => entry.kind === kind);
    if (docs.length === 0) continue;
    const startY = sectionTitle(doc, `${fiscalKindLabel(kind)} (${docs.length})`);
    const { head, body } = kindRows(kind, docs);
    autoTable(doc, {
      startY,
      margin: { left: MARGIN, right: MARGIN },
      head: [head],
      body,
      theme: 'striped',
      styles: { fontSize: 7, cellPadding: 1.2, overflow: 'linebreak' },
      headStyles: { fillColor: HEAD_FILL, textColor: 255 },
      columnStyles: { [head.indexOf('Valor')]: { halign: 'right', cellWidth: 26 }, [head.indexOf('Chave de acesso')]: { cellWidth: 78 } },
    });
  }

  if (data.numbering.length > 0) {
    const startY = sectionTitle(doc, 'Conferência de numeração (NF-e e NFC-e emitidas)');
    autoTable(doc, {
      startY,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Sequência', 'Série', 'Faixa no período', 'Autorizadas', 'Canceladas', 'Rejeitadas', 'Em processamento', 'Sem registro']],
      body: data.numbering.flatMap((group) =>
        group.map.summary.map((line) => [
          group.label,
          String(line.serie),
          `${line.min} a ${line.max}`,
          String(line.emitidas),
          String(line.canceladas),
          String(line.rejeitadas),
          String(line.pendentes),
          line.buracos === 0
            ? 'Nenhum'
            : `${line.buracos}: ${line.buracoNumeros.slice(0, 20).join(', ')}${line.buracoNumeros.length > 20 ? '...' : ''}`,
        ]),
      ),
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 1.5, overflow: 'linebreak' },
      headStyles: { fillColor: HEAD_FILL, textColor: 255 },
    });
  }

  if (data.missing.length > 0 || data.pending.length > 0) {
    const startY = sectionTitle(doc, 'Pendências');
    autoTable(doc, {
      startY,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Documento', 'Número', 'Data', 'Nome', 'O que faltou', 'O que fazer']],
      body: [
        ...data.missing.map((entry) => [
          fiscalKindLabel(entry.kind),
          entry.number ?? '',
          formatDay(entry.date),
          entry.party_name ?? '',
          missingFileLabel(entry.missing),
          entry.reason,
        ]),
        ...data.pending.map((entry) => [
          fiscalKindLabel(entry.kind),
          entry.number ?? '',
          formatDay(entry.date),
          entry.party_name ?? '',
          'Documento inteiro',
          'Ainda aguarda resposta do fisco. Confira a situação e gere o pacote de novo.',
        ]),
      ],
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 1.4, overflow: 'linebreak' },
      headStyles: { fillColor: HEAD_FILL, textColor: 255 },
      columnStyles: { 5: { cellWidth: 110 } },
    });
  }

  const pages = doc.getNumberOfPages();
  const footer = `Gerado por ${data.generatedBy} em ${formatGeneratedAt(data.generatedAt, input.time_zone)} pela Dominex`;
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFontSize(7.5);
    doc.setTextColor(110);
    doc.text(footer, MARGIN, doc.internal.pageSize.getHeight() - 6);
    doc.text(`Página ${page} de ${pages}`, width - MARGIN, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
    doc.setTextColor(0);
  }

  return new Uint8Array(doc.output('arraybuffer'));
}
