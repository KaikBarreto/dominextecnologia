// LEIA-ME.txt do pacote: o que há dentro, como está organizado e o que ficou
// de fora. Texto puro em PT-BR, para abrir em qualquer computador.

import { fiscalKindLabel } from './normalize';
import {
  describeFilters,
  formatDay,
  formatDocument,
  formatGeneratedAt,
  missingFileLabel,
  type FiscalReportData,
} from './report';
import type { FiscalExportStats } from './types';

const RULE = '------------------------------------------------------------';

export function buildFiscalReadme(data: FiscalReportData, stats: FiscalExportStats, multiMonth: boolean): string {
  const { company, input } = data;
  const lines: string[] = [
    'EXPORTAÇÃO CONTÁBIL',
    RULE,
    company.name,
    `CNPJ: ${formatDocument(company.cnpj) || 'não informado'}`,
    `Período: ${formatDay(input.start_date)} a ${formatDay(input.end_date)}`,
    `Emitente: ${company.emitter_label ?? 'Todos os CNPJs'}`,
    ...describeFilters(input),
    `Gerado por ${data.generatedBy} em ${formatGeneratedAt(data.generatedAt, input.time_zone)}`,
    '',
    'O QUE HÁ NESTE PACOTE',
    RULE,
  ];

  for (const line of data.summary) {
    lines.push(
      `${line.label}: ${line.autorizadas} autorizada(s), ${line.canceladas} cancelada(s), ${line.rejeitadas} rejeitada(s)`,
    );
  }
  lines.push(
    '',
    `Arquivos XML: ${stats.xml_files}`,
    `XML de eventos de cancelamento: ${stats.cancel_xml_files}`,
    `Arquivos PDF: ${stats.pdf_files}`,
  );
  if (input.include_excel) lines.push('Relacao-Documentos-Fiscais.xlsx: relação completa, com uma aba por tipo de documento.');
  if (input.include_pdf_summary) lines.push('Relacao-Documentos-Fiscais.pdf: resumo para leitura e impressão.');

  lines.push(
    '',
    'COMO ESTÁ ORGANIZADO',
    RULE,
    multiMonth
      ? 'O período cobre mais de um mês, então a primeira pasta é o mês (AAAA-MM).'
      : 'As pastas são separadas por tipo de documento.',
    'NF-e/Saída e NF-e/Entrada: notas de produto (modelo 55) emitidas pela empresa.',
    'NFC-e: notas de consumidor (modelo 65) emitidas pela empresa.',
    'NFS-e: notas de serviço emitidas pela empresa.',
    'Recebidas: notas emitidas por fornecedores e prestadores contra o CNPJ da empresa.',
    'Dentro de cada tipo, XML e PDF ficam em pastas próprias.',
    'Canceladas e Rejeitadas ficam em subpastas, para a pasta principal conter só o que tem efeito fiscal.',
    'A data usada no recorte é a de emissão para NF-e e NFC-e e a competência para NFS-e.',
  );

  if (data.numbering.length > 0) {
    lines.push('', 'CONFERÊNCIA DE NUMERAÇÃO', RULE);
    for (const group of data.numbering) {
      for (const line of group.map.summary) {
        const gaps =
          line.buracos === 0
            ? 'sem números faltando'
            : `${line.buracos} número(s) sem registro: ${line.buracoNumeros.slice(0, 30).join(', ')}${line.buracoNumeros.length > 30 ? '...' : ''}`;
        lines.push(`${group.label}, série ${line.serie}, de ${line.min} a ${line.max}: ${gaps}`);
      }
    }
    lines.push(
      'Número sem registro pode ser uma numeração pulada ou inutilizada. Vale conferir antes do fechamento.',
      'A conferência considera apenas a faixa usada dentro do período.',
    );
  }

  if (data.pending.length > 0) {
    lines.push(
      '',
      'DOCUMENTOS AINDA EM PROCESSAMENTO',
      RULE,
      'Estes documentos do período ainda aguardam resposta do fisco e NÃO entraram no pacote.',
      'Confira a situação na tela de notas fiscais e gere o pacote novamente.',
    );
    for (const doc of data.pending) {
      lines.push(`- ${fiscalKindLabel(doc.kind)} ${doc.number ?? 'sem número'} de ${formatDay(doc.date)}${doc.party_name ? `, ${doc.party_name}` : ''}`);
    }
  }

  if (data.missing.length > 0) {
    lines.push('', 'ARQUIVOS QUE NÃO PUDERAM SER INCLUÍDOS', RULE);
    for (const entry of data.missing) {
      lines.push(
        `- ${fiscalKindLabel(entry.kind)} ${entry.number ?? 'sem número'} de ${formatDay(entry.date)}: ${missingFileLabel(entry.missing)}. ${entry.reason}`,
      );
    }
  } else {
    lines.push('', 'Todos os arquivos solicitados foram incluídos.');
  }

  if (input.environment === 'homologacao') {
    lines.push('', 'ATENÇÃO: este pacote é do ambiente de HOMOLOGAÇÃO. Os documentos não têm valor fiscal.');
  }

  lines.push('', 'Pacote gerado pela Dominex.');
  return lines.join('\r\n');
}
