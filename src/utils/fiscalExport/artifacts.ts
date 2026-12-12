// Obtenção dos arquivos (XML, XML de cancelamento e PDF) de cada documento.
//
// Onde cada arquivo mora:
//   NF-e / NFC-e ...... bucket privado; a rota `fiscal-goods-document` revalida
//                       a permissão e devolve um link temporário por arquivo.
//   NFS-e emitida ..... XML na própria nota quando a coluna está preenchida;
//                       senão, na resposta guardada em `nfse_events.payload`.
//                       O DANFSe é gerado sob demanda pela rota `nfse-danfse`.
//   Recebidas ......... XML na própria linha (quando a SEFAZ já liberou).
//
// Tudo é best-effort por documento: arquivo que não vier vira uma pendência
// listada no LEIA-ME e na planilha, nunca um pacote silenciosamente incompleto.

import { supabase } from '@/integrations/supabase/client';
import { loadNfseXmlFromEvents } from './nfseXml';
import {
  FiscalExportCancelledError,
  type FiscalDocArtifacts,
  type FiscalExportDocument,
  type FiscalExportInput,
  type FiscalMissingEntry,
} from './types';

const GOODS_CONCURRENCY = 6;
/** DANFSe decifra o certificado e consulta o governo a cada nota: pool pequeno. */
const DANFSE_CONCURRENCY = 3;

export interface ArtifactProgress {
  done: number;
  total: number;
  label: string;
}

export interface ArtifactResult {
  byId: Map<string, FiscalDocArtifacts>;
  missing: FiscalMissingEntry[];
}

const empty = (): FiscalDocArtifacts => ({ xml: null, cancel_xml: null, pdf: null });

function missingEntry(doc: FiscalExportDocument, missing: FiscalMissingEntry['missing'], reason: string): FiscalMissingEntry {
  return {
    kind: doc.kind,
    number: doc.number,
    series: doc.series,
    date: doc.date,
    party_name: doc.party_name,
    access_key: doc.access_key,
    missing,
    reason,
  };
}

/** Executa `worker` com no máximo `concurrency` em paralelo, respeitando o cancelamento. */
async function runPool<T>(
  items: T[],
  concurrency: number,
  signal: AbortSignal,
  worker: (item: T) => Promise<void>,
  onTick: () => void,
): Promise<void> {
  let cursor = 0;
  const lanes = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      if (signal.aborted) throw new FiscalExportCancelledError();
      const item = items[cursor];
      cursor += 1;
      await worker(item);
      onTick();
    }
  });
  await Promise.all(lanes);
  if (signal.aborted) throw new FiscalExportCancelledError();
}

function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function decodeBase64Pdf(value: unknown): Uint8Array | null {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const clean = value.includes(',') ? value.slice(value.indexOf(',') + 1) : value;
  try {
    const binary = atob(clean.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return isPdf(bytes) ? bytes : null;
  } catch {
    return null;
  }
}

interface EdgeFailure {
  status: number;
  code: string;
}

/** Chama uma rota fiscal e separa resposta de falha (com o código de negócio). */
async function invokeFiscal(name: string, body: unknown): Promise<{ data: Record<string, unknown> | null; failure: EdgeFailure | null }> {
  try {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) {
      const response = (error as unknown as { context?: Response }).context;
      const payload =
        response && typeof response.clone === 'function'
          ? ((await response.clone().json().catch(() => ({}))) as Record<string, unknown>)
          : {};
      return {
        data: null,
        failure: { status: response?.status ?? 0, code: typeof payload.error === 'string' ? payload.error : '' },
      };
    }
    const result = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
    if (typeof result.error === 'string') return { data: null, failure: { status: 200, code: result.error } };
    return { data: result, failure: null };
  } catch {
    return { data: null, failure: { status: 0, code: 'network' } };
  }
}

async function download(url: string, signal: AbortSignal): Promise<Response | null> {
  try {
    const response = await fetch(url, { signal });
    return response.ok ? response : null;
  } catch {
    if (signal.aborted) throw new FiscalExportCancelledError();
    return null;
  }
}

// ─── Orquestração ────────────────────────────────────────────────────────────

export async function resolveArtifacts(
  docs: FiscalExportDocument[],
  input: FiscalExportInput,
  signal: AbortSignal,
  onProgress: (progress: ArtifactProgress) => void,
): Promise<ArtifactResult> {
  const byId = new Map<string, FiscalDocArtifacts>();
  const missing: FiscalMissingEntry[] = [];
  const slot = (doc: FiscalExportDocument) => {
    let entry = byId.get(doc.id);
    if (!entry) {
      entry = empty();
      byId.set(doc.id, entry);
    }
    return entry;
  };

  const goods = docs.filter((doc) => doc.kind === 'nfe' || doc.kind === 'nfce');
  const nfse = docs.filter((doc) => doc.kind === 'nfse');
  const inbound = docs.filter((doc) => doc.kind === 'inbound_nfe' || doc.kind === 'inbound_nfse');

  // Rejeitada nunca virou documento: não se espera XML nem PDF dela.
  const hasFiscalFile = (doc: FiscalExportDocument) => doc.status === 'autorizada' || doc.status === 'cancelada';

  // ── 1) Recebidas: o XML já veio na linha ──────────────────────────────────
  if (input.include_xml) {
    for (const doc of inbound) {
      if (doc.inline_xml) slot(doc).xml = doc.inline_xml;
      else {
        missing.push(
          missingEntry(
            doc,
            'xml',
            doc.summary_only
              ? 'A SEFAZ só liberou o resumo. Registre a ciência da operação em Notas recebidas para baixar o XML completo.'
              : 'XML ainda não disponível para esta nota recebida.',
          ),
        );
      }
    }
  }

  // ── 2) NFS-e: XML da nota e do cancelamento ───────────────────────────────
  if (input.include_xml) {
    const withFile = nfse.filter(hasFiscalFile);
    const needEvents = withFile.filter((doc) => !doc.inline_xml || (doc.status === 'cancelada' && !doc.inline_cancel_xml));
    onProgress({ done: 0, total: withFile.length, label: 'Reunindo os XMLs das NFS-e' });
    const fromEvents =
      needEvents.length > 0 ? await loadNfseXmlFromEvents(needEvents.map((doc) => doc.id), signal) : new Map();
    for (const doc of withFile) {
      const event = fromEvents.get(doc.id);
      const entry = slot(doc);
      entry.xml = doc.inline_xml ?? event?.xml ?? null;
      if (doc.status === 'cancelada') entry.cancel_xml = doc.inline_cancel_xml ?? event?.cancel ?? null;
      if (!entry.xml) {
        missing.push(missingEntry(doc, 'xml', 'XML da NFS-e não encontrado no histórico da nota. Abra a nota e atualize o status para tentar recuperar.'));
      }
      if (doc.status === 'cancelada' && !entry.cancel_xml) {
        missing.push(missingEntry(doc, 'cancel_xml', 'XML do evento de cancelamento não encontrado no histórico da nota.'));
      }
    }
    onProgress({ done: withFile.length, total: withFile.length, label: 'Reunindo os XMLs das NFS-e' });
  }

  // ── 3) NF-e e NFC-e: XML, cancelamento e DANFE/DANFCE pela rota fiscal ────
  type GoodsTask = { doc: FiscalExportDocument; kind: 'xml' | 'cancel_xml' | 'pdf' };
  const goodsTasks: GoodsTask[] = [];
  for (const doc of goods) {
    if (!hasFiscalFile(doc)) continue;
    if (input.include_xml) {
      if (doc.has_stored_xml) goodsTasks.push({ doc, kind: 'xml' });
      else missing.push(missingEntry(doc, 'xml', 'XML ainda não guardado. Abra a nota e use Consultar SEFAZ para recuperar o arquivo.'));
      if (doc.status === 'cancelada') goodsTasks.push({ doc, kind: 'cancel_xml' });
    }
    // DANFE de nota cancelada não tem valor: o PDF entra só para autorizadas.
    if (input.include_goods_pdf && doc.status === 'autorizada') {
      if (doc.has_stored_pdf) goodsTasks.push({ doc, kind: 'pdf' });
      else missing.push(missingEntry(doc, 'pdf', 'PDF ainda não guardado. Abra a nota e use Consultar SEFAZ para recuperar o arquivo.'));
    }
  }

  if (goodsTasks.length > 0) {
    let done = 0;
    // Se a rota ainda não conhece o XML de cancelamento, não insiste nota a nota.
    let cancelXmlUnsupported = false;
    // 403 pode ser de UMA nota (custódia da venda de outro operador) ou do
    // usuário inteiro. Só desiste de todas quando várias negam e nenhuma libera.
    let denied = 0;
    let released = 0;
    const isBlocked = () => denied >= 5 && released === 0;
    const label = 'Baixando arquivos de NF-e e NFC-e';
    onProgress({ done, total: goodsTasks.length, label });
    await runPool(
      goodsTasks,
      GOODS_CONCURRENCY,
      signal,
      async ({ doc, kind }) => {
        const fileLabel = kind === 'pdf' ? 'PDF' : kind === 'xml' ? 'XML' : 'XML do cancelamento';
        if (isBlocked()) {
          missing.push(missingEntry(doc, kind, 'Seu usuário não tem acesso aos arquivos de NF-e e NFC-e.'));
          return;
        }
        if (kind === 'cancel_xml' && cancelXmlUnsupported) {
          missing.push(missingEntry(doc, kind, 'XML do evento de cancelamento ainda não disponível para download.'));
          return;
        }
        const { data, failure } = await invokeFiscal('fiscal-goods-document', {
          model: doc.kind === 'nfe' ? 55 : 65,
          documentId: doc.id,
          action: 'artifact',
          kind,
        });
        if (failure) {
          const accessDenied = failure.status === 401 || failure.status === 403;
          if (accessDenied) denied += 1;
          if (kind === 'cancel_xml' && failure.code === 'invalid_action') cancelXmlUnsupported = true;
          missing.push(
            missingEntry(
              doc,
              kind,
              accessDenied
                ? 'Seu usuário não tem acesso ao arquivo desta nota.'
                : kind === 'cancel_xml'
                  ? 'XML do evento de cancelamento ainda não disponível para download.'
                  : `${fileLabel} não pôde ser liberado agora. Gere o pacote novamente para tentar de novo.`,
            ),
          );
          return;
        }
        released += 1;
        const url = typeof data?.url === 'string' ? data.url : '';
        const response = url ? await download(url, signal) : null;
        if (!response) {
          missing.push(missingEntry(doc, kind, `${fileLabel} não pôde ser baixado agora. Gere o pacote novamente para tentar de novo.`));
          return;
        }
        if (kind === 'pdf') {
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (isPdf(bytes)) slot(doc).pdf = bytes;
          else missing.push(missingEntry(doc, kind, 'O PDF guardado está corrompido. Abra a nota e use Consultar SEFAZ.'));
          return;
        }
        const xml = (await response.text()).trim();
        if (!xml.startsWith('<')) {
          missing.push(missingEntry(doc, kind, `${fileLabel} guardado está vazio ou inválido.`));
          return;
        }
        if (kind === 'xml') slot(doc).xml = xml;
        else slot(doc).cancel_xml = xml;
      },
      () => {
        done += 1;
        onProgress({ done, total: goodsTasks.length, label });
      },
    );
  }

  // ── 4) NFS-e: DANFSe sob demanda ──────────────────────────────────────────
  if (input.include_nfse_pdf) {
    const targets = nfse.filter((doc) => doc.status === 'autorizada');
    if (targets.length > 0) {
      let done = 0;
      let forbidden = false;
      const label = 'Gerando os PDFs das NFS-e';
      onProgress({ done, total: targets.length, label });
      await runPool(
        targets,
        DANFSE_CONCURRENCY,
        signal,
        async (doc) => {
          if (forbidden) {
            missing.push(missingEntry(doc, 'pdf', 'Seu usuário não tem permissão para gerar o PDF da NFS-e.'));
            return;
          }
          const { data, failure } = await invokeFiscal('nfse-danfse', { emissionId: doc.id });
          if (failure) {
            if (failure.status === 401 || failure.status === 403) forbidden = true;
            missing.push(
              missingEntry(
                doc,
                'pdf',
                failure.status === 401 || failure.status === 403
                  ? 'Seu usuário não tem permissão para gerar o PDF da NFS-e.'
                  : 'O PDF da NFS-e não pôde ser gerado agora. A nota continua válida; tente novamente mais tarde.',
              ),
            );
            return;
          }
          let bytes = decodeBase64Pdf(data?.pdfBase64);
          if (!bytes && typeof data?.pdfUrl === 'string' && data.pdfUrl) {
            const response = await download(data.pdfUrl, signal);
            if (response) {
              const fetched = new Uint8Array(await response.arrayBuffer());
              bytes = isPdf(fetched) ? fetched : null;
            }
          }
          if (bytes) slot(doc).pdf = bytes;
          else missing.push(missingEntry(doc, 'pdf', 'O PDF da NFS-e não pôde ser gerado agora. A nota continua válida; tente novamente mais tarde.'));
        },
        () => {
          done += 1;
          onProgress({ done, total: targets.length, label });
        },
      );
    }
  }

  return { byId, missing };
}
