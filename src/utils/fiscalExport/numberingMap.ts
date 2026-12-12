// Helper PURO do Mapa de Numeração da exportação contábil (base EcoSistema).
// Reconstrói, número a número por série, o destino de cada número da sequência:
// emitida / cancelada / rejeitada / pendente / inutilizada / buraco (sem
// registro nenhum).
//
// Entrada e saída de NF-e podem COMPARTILHAR a mesma série, por isso o mapa UNE
// os dois tipos por número, senão inventaria buracos falsos. Recebe SEMPRE o
// conjunto completo de notas numeradas do período, independente dos filtros de
// situação escolhidos no modal. Quem chama separa emitente, modelo e ambiente:
// cada combinação tem sequência própria.
//
// "pendente" é próprio da Dominex: nota que já reservou número e ainda aguarda
// resposta da SEFAZ. Sem ele o número apareceria como buraco.

export type NumberingStatus =
  | "emitida"
  | "cancelada"
  | "rejeitada"
  | "pendente"
  | "inutilizada"
  | "buraco";

export interface NumberingMapRow {
  serie: number;
  numero: number;
  tipo: "entrada" | "saida" | null; // null quando só inutilizada ou buraco
  status: NumberingStatus;
  chave: string | null;
  data: string | null; // issue_date (nota) ou inutilized_at (inutilização); null p/ buraco
}

export interface NumberingMapSummary {
  serie: number;
  min: number;
  max: number;
  emitidas: number;
  canceladas: number;
  rejeitadas: number;
  pendentes: number;
  inutilizadas: number;
  buracos: number;
  buracoNumeros: number[];
}

export interface NumberingMap {
  rows: NumberingMapRow[];
  summary: NumberingMapSummary[];
}

interface NoteInput {
  serie: number;
  numero: number | null;
  invoice_type: "entrada" | "saida";
  status: string;
  nfe_key: string | null;
  issue_date: string | null;
}

interface InutInput {
  series: number;
  numero_inicial: number;
  numero_final: number;
  inutilized_at: string | null;
}

// Prioridade quando dois registros de nota colidem no mesmo (serie, numero)
// (não deveria ocorrer numa série única, mas se ocorrer registramos UMA linha
// com o status de maior prioridade). Inutilizada nunca colide com nota (só
// preenche onde não há nota).
const NOTE_STATUS_PRIORITY: Record<string, number> = {
  emitida: 3,
  cancelada: 2,
  pendente: 1,
  rejeitada: 0,
};

function normalizeNoteStatus(status: string): NumberingStatus | null {
  if (
    status === "emitida" ||
    status === "cancelada" ||
    status === "rejeitada" ||
    status === "pendente"
  ) {
    return status;
  }
  return null;
}

export function buildNumberingMap(
  invoices: NoteInput[],
  inutilizations: InutInput[],
): NumberingMap {
  // 1) Agrupa notas por série -> número -> melhor registro (por prioridade).
  const notesBySerie = new Map<number, Map<number, NumberingMapRow>>();
  for (const inv of invoices) {
    if (inv.numero == null) continue; // sem número não entra na sequência
    const st = normalizeNoteStatus(inv.status);
    if (!st) continue;

    const serie = inv.serie ?? 1;
    let byNumero = notesBySerie.get(serie);
    if (!byNumero) {
      byNumero = new Map<number, NumberingMapRow>();
      notesBySerie.set(serie, byNumero);
    }

    const candidate: NumberingMapRow = {
      serie,
      numero: inv.numero,
      tipo: inv.invoice_type,
      status: st,
      chave: inv.nfe_key ?? null,
      data: inv.issue_date ?? null,
    };

    const existing = byNumero.get(inv.numero);
    // Prioridade maior vence; empate mantém o já registrado (estável).
    if (!existing || NOTE_STATUS_PRIORITY[st] > NOTE_STATUS_PRIORITY[existing.status]) {
      byNumero.set(inv.numero, candidate);
    }
  }

  // 2) Expande inutilizações por série -> número -> data (inutilized_at).
  //    Se uma faixa se sobrepõe, mantém a primeira data encontrada.
  const inutBySerie = new Map<number, Map<number, string | null>>();
  for (const inut of inutilizations) {
    const serie = inut.series ?? 1;
    const lo = Math.min(inut.numero_inicial, inut.numero_final);
    const hi = Math.max(inut.numero_inicial, inut.numero_final);
    let byNumero = inutBySerie.get(serie);
    if (!byNumero) {
      byNumero = new Map<number, string | null>();
      inutBySerie.set(serie, byNumero);
    }
    for (let n = lo; n <= hi; n++) {
      if (!byNumero.has(n)) byNumero.set(n, inut.inutilized_at ?? null);
    }
  }

  // 3) Conjunto de séries conhecidas (de notas OU inutilizações).
  const series = new Set<number>();
  for (const s of notesBySerie.keys()) series.add(s);
  for (const s of inutBySerie.keys()) series.add(s);

  const rows: NumberingMapRow[] = [];
  const summary: NumberingMapSummary[] = [];

  for (const serie of Array.from(series).sort((a, b) => a - b)) {
    const notes = notesBySerie.get(serie) ?? new Map<number, NumberingMapRow>();
    const inut = inutBySerie.get(serie) ?? new Map<number, string | null>();

    // Faixa = min..max de TODOS os números conhecidos (nota OU inutilização).
    const knownNumbers: number[] = [
      ...notes.keys(),
      ...inut.keys(),
    ];
    if (knownNumbers.length === 0) continue;
    const min = Math.min(...knownNumbers);
    const max = Math.max(...knownNumbers);

    let emitidas = 0;
    let canceladas = 0;
    let rejeitadas = 0;
    let pendentes = 0;
    let inutilizadas = 0;
    const buracoNumeros: number[] = [];

    for (let n = min; n <= max; n++) {
      const note = notes.get(n);
      if (note) {
        rows.push(note);
        if (note.status === "emitida") emitidas++;
        else if (note.status === "cancelada") canceladas++;
        else if (note.status === "rejeitada") rejeitadas++;
        else if (note.status === "pendente") pendentes++;
        continue;
      }
      if (inut.has(n)) {
        rows.push({
          serie,
          numero: n,
          tipo: null,
          status: "inutilizada",
          chave: null,
          data: inut.get(n) ?? null,
        });
        inutilizadas++;
        continue;
      }
      // Buraco: nenhum registro pra esse número.
      rows.push({
        serie,
        numero: n,
        tipo: null,
        status: "buraco",
        chave: null,
        data: null,
      });
      buracoNumeros.push(n);
    }

    summary.push({
      serie,
      min,
      max,
      emitidas,
      canceladas,
      rejeitadas,
      pendentes,
      inutilizadas,
      buracos: buracoNumeros.length,
      buracoNumeros,
    });
  }

  // rows já vêm ordenados por serie (loop externo ordenado) e numero (loop n
  // crescente); garante estabilidade caso a ordem de inserção mude no futuro.
  rows.sort((a, b) => (a.serie - b.serie) || (a.numero - b.numero));

  return { rows, summary };
}
