// Orquestrador da exportação contábil, todo no navegador (base: pipeline
// client-side da EcoSistema). O navegador não tem limite de tempo de função e
// reaproveita a sessão do usuário, então cada leitura passa pela mesma RLS e
// pelas mesmas rotas fiscais que a tela já usa. Nenhum dado sai por outro
// caminho e nenhum arquivo é guardado no servidor.
//
//   1. Carrega os documentos do período (paginado)
//   2. Separa o que entra no pacote do que está em processamento
//   3. Reúne XML, XML de cancelamento e PDF de cada documento
//   4. Gera a planilha, o PDF resumo e o LEIA-ME
//   5. Monta e compacta o ZIP

import JSZip from 'jszip';
import { resolveArtifacts } from './artifacts';
import { buildFiscalExcel } from './buildExcel';
import { buildFiscalPdf } from './buildPdf';
import { buildFiscalReadme } from './buildReadme';
import { fetchFiscalDocuments, fetchGeneratorName } from './fetchDocuments';
import { buildFilename } from './filenameUtils';
import {
  documentBaseName,
  documentFolder,
  matchesDirectionFilter,
  selectForPackage,
  spansMultipleMonths,
  uniquePath,
} from './normalize';
import { buildNumberingGroups, buildSummary, sortDocuments, type FiscalReportData } from './report';
import {
  FiscalExportCancelledError,
  type FiscalDocKind,
  type FiscalExportCompany,
  type FiscalExportInput,
  type FiscalExportProgress,
  type FiscalExportResult,
  type FiscalExportStats,
} from './types';

export interface RunFiscalExportOptions {
  userId: string;
  /** Usado quando o perfil não tem nome (e-mail do usuário, por exemplo). */
  userFallbackName: string;
  company: FiscalExportCompany;
  /** Rótulo curto de cada CNPJ emitente, por id da configuração fiscal. */
  emitterLabels: Record<string, string>;
  multiEmitter: boolean;
  signal: AbortSignal;
  onProgress: (progress: FiscalExportProgress) => void;
}

/** Erro com mensagem pronta para o usuário (sem documento, por exemplo). */
export class FiscalExportEmptyError extends Error {
  constructor() {
    super('Nenhum documento fiscal encontrado com os filtros escolhidos.');
    this.name = 'FiscalExportEmptyError';
  }
}

const ARTIFACT_LO = 10;
const ARTIFACT_HI = 72;

export async function runFiscalExport(
  input: FiscalExportInput,
  options: RunFiscalExportOptions,
): Promise<FiscalExportResult> {
  const { signal, onProgress } = options;
  const assertActive = () => {
    if (signal.aborted) throw new FiscalExportCancelledError();
  };

  // ── 1) Documentos do período ──────────────────────────────────────────────
  onProgress({ progress_percent: 2, message: 'Carregando os documentos do período...' });
  const allDocs = await fetchFiscalDocuments(input, signal, {
    onLoaded: (loaded) =>
      onProgress({
        progress_percent: 2 + Math.min(6, Math.floor(loaded / 250)),
        message: `Carregando os documentos do período (${loaded})...`,
      }),
  });
  assertActive();

  // ── 2) O que entra e o que fica de fora ───────────────────────────────────
  const documents = sortDocuments(selectForPackage(allDocs, input));
  const pending = sortDocuments(
    allDocs.filter((doc) => doc.status === 'pendente' && matchesDirectionFilter(doc, input)),
  );
  if (documents.length === 0) throw new FiscalExportEmptyError();
  onProgress({ progress_percent: 9, message: `${documents.length} documento(s) no pacote.` });

  const generatedBy = await fetchGeneratorName(options.userId, options.userFallbackName, signal);
  assertActive();

  // ── 3) Arquivos de cada documento ─────────────────────────────────────────
  // As etapas rodam em sequência; cada troca de rótulo avança um terço da faixa.
  let phase = -1;
  let phaseLabel = '';
  const { byId: artifacts, missing } = await resolveArtifacts(documents, input, signal, ({ done, total, label }) => {
    if (label !== phaseLabel) {
      phase += 1;
      phaseLabel = label;
    }
    const share = total > 0 ? done / total : 1;
    const position = (Math.min(phase, 2) + share) / 3;
    onProgress({
      progress_percent: Math.min(ARTIFACT_HI, Math.floor(ARTIFACT_LO + position * (ARTIFACT_HI - ARTIFACT_LO))),
      message: total > 0 ? `${label} (${done} de ${total})...` : `${label}...`,
    });
  });
  assertActive();

  const report: FiscalReportData = {
    company: options.company,
    input,
    generatedBy,
    generatedAt: new Date(),
    documents,
    artifacts,
    missing,
    pending,
    summary: buildSummary(documents, input.kinds),
    numbering: buildNumberingGroups(allDocs, options.emitterLabels, options.multiEmitter),
    emitterLabels: options.emitterLabels,
    multiEmitter: options.multiEmitter,
  };

  // ── 4) ZIP ────────────────────────────────────────────────────────────────
  onProgress({ progress_percent: 74, message: 'Organizando os arquivos...' });
  const zip = new JSZip();
  const used = new Set<string>();
  const multiMonth = spansMultipleMonths(input);
  const byKind: Record<FiscalDocKind, number> = { nfe: 0, nfce: 0, nfse: 0, inbound_nfe: 0, inbound_nfse: 0 };
  let xmlFiles = 0;
  let cancelXmlFiles = 0;
  let pdfFiles = 0;

  for (const doc of documents) {
    byKind[doc.kind] += 1;
    const files = artifacts.get(doc.id);
    if (!files) continue;
    const base = documentBaseName(doc);
    if (files.xml) {
      // XML comprime muito bem; PDF e planilha já são compactados por dentro.
      zip.file(uniquePath(used, documentFolder(doc, multiMonth, 'xml'), base, 'xml'), files.xml, { compression: 'DEFLATE' });
      xmlFiles += 1;
    }
    if (files.cancel_xml) {
      zip.file(
        uniquePath(used, documentFolder(doc, multiMonth, 'xml'), `${base} - evento de cancelamento`, 'xml'),
        files.cancel_xml,
        { compression: 'DEFLATE' },
      );
      cancelXmlFiles += 1;
    }
    if (files.pdf) {
      zip.file(uniquePath(used, documentFolder(doc, multiMonth, 'pdf'), base, 'pdf'), files.pdf);
      pdfFiles += 1;
    }
  }

  const stats: FiscalExportStats = {
    total_documents: documents.length,
    by_kind: byKind,
    xml_files: xmlFiles,
    cancel_xml_files: cancelXmlFiles,
    pdf_files: pdfFiles,
    missing: missing.length,
    pending_skipped: pending.length,
  };

  // ── 5) Relatórios ─────────────────────────────────────────────────────────
  if (input.include_excel) {
    assertActive();
    onProgress({ progress_percent: 77, message: 'Gerando a planilha...' });
    zip.file('Relacao-Documentos-Fiscais.xlsx', buildFiscalExcel(report));
  }
  if (input.include_pdf_summary) {
    assertActive();
    onProgress({ progress_percent: 81, message: 'Gerando o PDF resumo...' });
    zip.file('Relacao-Documentos-Fiscais.pdf', buildFiscalPdf(report));
  }
  zip.file('LEIA-ME.txt', buildFiscalReadme(report, stats, multiMonth), { compression: 'DEFLATE' });

  // ── 6) Compactação ────────────────────────────────────────────────────────
  assertActive();
  onProgress({ progress_percent: 86, message: 'Compactando o pacote...' });
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE', streamFiles: true }, (meta) => {
    onProgress({
      progress_percent: Math.min(99, 86 + Math.floor((meta.percent / 100) * 13)),
      message: `Compactando o pacote (${Math.floor(meta.percent)}%)...`,
    });
  });
  assertActive();

  onProgress({ progress_percent: 100, message: 'Pronto' });
  return {
    blob,
    filename: buildFilename(options.company.name, input.start_date, input.end_date),
    sizeBytes: blob.size,
    stats,
  };
}

/** Dispara o download de um arquivo gerado no navegador. */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Folga para o navegador engatar o download antes de liberar a memória.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
