// =============================================================================
// Trava contra nota em duplicidade quando o mês já foi faturado À MÃO.
// =============================================================================
// A validação "esta parcela já tem nota" só enxerga nota VINCULADA à parcela.
// Nota emitida pela tela de Notas Fiscais, sem escolher a parcela, não tem esse
// vínculo: a automação não sabia que o mês estava atendido e emitiria outra.
// Caso real (dez/2026): contrato reajustado, nota do mês já emitida à mão, e a
// automação ligada em seguida faturaria o mesmo mês de novo.
//
// CRITÉRIO (de propósito estreito, para não segurar nota legítima):
//   mesma empresa + mesmo cliente + mesma competência (mês) + MESMO VALOR,
//   nota viva e válida, SEM vínculo com parcela e SEM origem na automação.
//
// DESFECHO: não é erro nem dispensa silenciosa. O job vai para
// "aguardando decisão" com a explicação; quem decide é o gestor. Se ele pedir
// a nota desta parcela de novo (reenfileirar), a trava não se aplica mais: o
// pedido explícito de um humano vale mais que a heurística.
// =============================================================================

import { NFSE_STATUS } from "../_shared/nfse-status.ts";

/** Nota manual que de fato cobre o mês: cancelada, rejeitada e rascunho não cobrem. */
export const STATUS_NOTA_MANUAL_VALIDA = [
  NFSE_STATUS.PENDENTE,
  NFSE_STATUS.PROCESSANDO,
  NFSE_STATUS.CONFIRMACAO_PENDENTE,
  NFSE_STATUS.AUTORIZADA,
  NFSE_STATUS.CANCELAMENTO_PENDENTE,
];

/** Primeiro dia do mês da competência e primeiro dia do mês seguinte (AAAA-MM-DD). */
export function limitesDaCompetencia(
  competencia: string,
): { inicio: string; fim: string; proximoMes: string } | null {
  const m = /^(\d{4})-(\d{2})/.exec(String(competencia ?? ""));
  if (!m) return null;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const proximo = mes === 12 ? `${ano + 1}-01-01` : `${m[1]}-${String(mes + 1).padStart(2, "0")}-01`;
  return {
    inicio: `${m[1]}-${m[2]}-01`,
    fim: `${m[1]}-${m[2]}-${String(ultimoDia).padStart(2, "0")}`,
    proximoMes: proximo,
  };
}

/**
 * Filtro de período para o PostgREST: competência dentro do mês, ou, em nota
 * antiga sem competência gravada, criada dentro do mês (horário de Brasília).
 */
export function filtroPeriodoNotaManual(
  limites: { inicio: string; fim: string; proximoMes: string },
): string {
  return (
    `and(data_competencia.gte.${limites.inicio},data_competencia.lte.${limites.fim}),` +
    `and(data_competencia.is.null,created_at.gte."${limites.inicio}T00:00:00-03:00",created_at.lt."${limites.proximoMes}T00:00:00-03:00")`
  );
}

/** Valor da parcela como número comparável; inválido ou zero desliga a trava. */
export function valorComparavel(valor: unknown): number | null {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** Texto que vai para a tela de pendências: PT-BR leigo, sem jargão. */
export function mensagemNotaManual(numero: unknown): string {
  const n = typeof numero === "string" || typeof numero === "number" ? String(numero).trim() : "";
  const qual = n ? ` (nota nº ${n})` : "";
  return (
    `Já existe uma nota fiscal emitida manualmente para este cliente neste mês, com o mesmo valor${qual}. ` +
    "Para não gerar nota em duplicidade, a emissão automática desta parcela parou e espera a sua decisão: " +
    "se aquela nota já é desta parcela, não precisa fazer nada; se é de outro serviço, peça a emissão desta parcela."
  );
}
