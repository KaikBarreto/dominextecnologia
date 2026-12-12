// XML da NFS-e: onde ele mora e como buscar.
//
// O documento fiscal fica na própria nota (`xml_autorizado` e
// `xml_cancelamento`) quando o servidor já o guardou; notas mais antigas só
// têm o XML dentro da resposta registrada no histórico (`nfse_events.payload`).
// Este módulo é o caminho único para as duas situações, usado pela exportação
// contábil e pelo "Baixar XML" de cada nota.

import { supabase } from '@/integrations/supabase/client';
import { classifyNfseXml } from './normalize';
import { FiscalExportCancelledError } from './types';

const EVENT_BATCH = 40;
const EVENT_PAGE = 500;

export interface NfseEventXml {
  xml: string | null;
  cancel: string | null;
}

interface EventQuery {
  in(column: string, values: string[]): EventQuery;
  or(filters: string): EventQuery;
  order(column: string, options: { ascending: boolean }): EventQuery;
  range(from: number, to: number): EventQuery;
  abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}
const events = (columns: string) =>
  (supabase as unknown as { from: (name: string) => { select: (columns: string) => EventQuery } })
    .from('nfse_events')
    .select(columns);

interface EventCandidate {
  id: string;
  emissionId: string;
  eventType: string;
  createdAt: string;
}

/**
 * Lê o XML da NFS-e (e do evento de cancelamento) da resposta guardada em
 * `nfse_events.payload`. Em duas etapas para não trafegar o XML de TODOS os
 * eventos: primeiro só os identificadores de quem tem XML, depois o conteúdo
 * dos poucos eventos escolhidos por nota.
 */
export async function loadNfseXmlFromEvents(
  ids: string[],
  signal: AbortSignal,
): Promise<Map<string, NfseEventXml>> {
  const found = new Map<string, NfseEventXml>();
  const candidates: EventCandidate[] = [];

  // O filtro "só eventos com XML" poupa tráfego, mas é só otimização: se o
  // servidor recusar a sintaxe, a busca segue sem ele em vez de perder os XMLs.
  let filterByXml = true;
  for (let i = 0; i < ids.length; i += EVENT_BATCH) {
    const batch = ids.slice(i, i + EVENT_BATCH);
    for (let offset = 0; ; offset += EVENT_PAGE) {
      if (signal.aborted) throw new FiscalExportCancelledError();
      const scoped = events('id,nfse_emission_id,event_type,created_at').in('nfse_emission_id', batch);
      const { data, error } = await (filterByXml
        ? scoped.or('payload->>xml.not.is.null,payload->response->>xml.not.is.null')
        : scoped)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(offset, offset + EVENT_PAGE - 1)
        .abortSignal(signal);
      if (signal.aborted) throw new FiscalExportCancelledError();
      if (error && filterByXml) {
        filterByXml = false;
        offset = -EVENT_PAGE; // refaz este lote do início, agora sem o filtro
        continue;
      }
      // Falha aqui não derruba o pacote: as notas do lote ficam como pendência.
      if (error) break;
      const page = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      for (const row of page) {
        candidates.push({
          id: String(row.id),
          emissionId: String(row.nfse_emission_id),
          eventType: String(row.event_type ?? ''),
          createdAt: String(row.created_at ?? ''),
        });
      }
      if (page.length < EVENT_PAGE) break;
    }
  }

  // Por nota: a resposta da emissão (traz a NFS-e) e os dois eventos mais
  // recentes (consulta ou cancelamento). Já chegam do mais novo para o mais antigo.
  const chosen = new Map<string, EventCandidate[]>();
  for (const candidate of candidates) {
    const list = chosen.get(candidate.emissionId) ?? [];
    const recent = list.filter((entry) => entry.eventType !== 'emitida').length;
    const hasEmit = list.some((entry) => entry.eventType === 'emitida');
    if (candidate.eventType === 'emitida' ? !hasEmit : recent < 2) list.push(candidate);
    chosen.set(candidate.emissionId, list);
  }
  const chosenIds = [...chosen.values()].flat().map((entry) => entry.id);
  const emissionOf = new Map([...chosen.values()].flat().map((entry) => [entry.id, entry.emissionId]));

  for (let i = 0; i < chosenIds.length; i += EVENT_BATCH) {
    if (signal.aborted) throw new FiscalExportCancelledError();
    const { data, error } = await events('id,created_at,xml:payload->>xml,response_xml:payload->response->>xml')
      .in('id', chosenIds.slice(i, i + EVENT_BATCH))
      .order('created_at', { ascending: true })
      .range(0, EVENT_BATCH - 1)
      .abortSignal(signal);
    if (signal.aborted) throw new FiscalExportCancelledError();
    if (error) continue;
    // Do mais antigo para o mais novo: a versão mais recente de cada tipo prevalece.
    for (const row of Array.isArray(data) ? (data as Record<string, unknown>[]) : []) {
      const emissionId = emissionOf.get(String(row.id));
      if (!emissionId) continue;
      const entry = found.get(emissionId) ?? { xml: null, cancel: null };
      for (const value of [row.xml, row.response_xml]) {
        const type = classifyNfseXml(value);
        if (type === 'nfse') entry.xml = String(value).trim();
        else if (type === 'evento') entry.cancel = String(value).trim();
      }
      found.set(emissionId, entry);
    }
  }
  return found;
}

/**
 * XML de UMA nota, para o botão "Baixar XML". Usa a coluna da nota quando ela
 * já está preenchida e cai para o histórico quando não está. Devolve `null`
 * nos dois campos quando o documento não foi encontrado em lugar nenhum.
 */
export async function fetchNfseEmissionXml(emissionId: string, signal?: AbortSignal): Promise<NfseEventXml> {
  const activeSignal = signal ?? new AbortController().signal;
  let xml: string | null = null;
  let cancel: string | null = null;
  const { data } = await supabase
    .from('nfse_emissions')
    .select('xml_autorizado,xml_cancelamento')
    .eq('id', emissionId)
    .abortSignal(activeSignal)
    .maybeSingle();
  if (classifyNfseXml(data?.xml_autorizado) === 'nfse') xml = String(data?.xml_autorizado).trim();
  if (classifyNfseXml(data?.xml_cancelamento) === 'evento') cancel = String(data?.xml_cancelamento).trim();
  if (!xml || !cancel) {
    const fromEvents = (await loadNfseXmlFromEvents([emissionId], activeSignal)).get(emissionId);
    xml = xml ?? fromEvents?.xml ?? null;
    cancel = cancel ?? fromEvents?.cancel ?? null;
  }
  return { xml, cancel };
}

/**
 * Baixa o XML de uma nota como arquivo. Devolve `false` quando o documento não
 * foi encontrado, para a tela avisar em vez de baixar um arquivo vazio.
 */
export async function downloadNfseXmlFile(emission: { id: string; numero_nfse?: string | null }): Promise<boolean> {
  const { xml } = await fetchNfseEmissionXml(emission.id);
  if (!xml) return false;
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `NFSe-${emission.numero_nfse ?? emission.id.slice(0, 8)}.xml`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
