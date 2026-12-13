import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  filtroPeriodoNotaManual,
  limitesDaCompetencia,
  mensagemNotaManual,
  STATUS_NOTA_MANUAL_VALIDA,
  valorComparavel,
} from "./manual-duplicate.ts";

Deno.test("limites da competência cobrem o mês inteiro, inclusive dezembro e fevereiro bissexto", () => {
  assertEquals(limitesDaCompetencia("2026-12-01"), { inicio: "2026-12-01", fim: "2026-12-31", proximoMes: "2027-01-01" });
  assertEquals(limitesDaCompetencia("2028-02-01"), { inicio: "2028-02-01", fim: "2028-02-29", proximoMes: "2028-03-01" });
  assertEquals(limitesDaCompetencia("2026-09-01")?.proximoMes, "2026-10-01");
});

Deno.test("competência ilegível desliga a trava em vez de segurar a nota", () => {
  assertEquals(limitesDaCompetencia(""), null);
  assertEquals(limitesDaCompetencia("2026-13-01"), null);
  assertEquals(limitesDaCompetencia("sem data"), null);
});

Deno.test("filtro de período usa a competência e cai na criação só quando ela não existe", () => {
  const filtro = filtroPeriodoNotaManual(limitesDaCompetencia("2026-12-01")!);
  assert(filtro.includes("data_competencia.gte.2026-12-01,data_competencia.lte.2026-12-31"));
  assert(filtro.includes('data_competencia.is.null,created_at.gte."2026-12-01T00:00:00-03:00",created_at.lt."2027-01-01T00:00:00-03:00"'));
});

Deno.test("nota cancelada, rejeitada ou rascunho não conta como mês já faturado", () => {
  assert(!STATUS_NOTA_MANUAL_VALIDA.includes("cancelada" as never));
  assert(!STATUS_NOTA_MANUAL_VALIDA.includes("rejeitada" as never));
  assert(!STATUS_NOTA_MANUAL_VALIDA.includes("rascunho" as never));
  assert(STATUS_NOTA_MANUAL_VALIDA.includes("autorizada" as never));
});

Deno.test("valor da parcela é comparado em centavos e valor inválido desliga a trava", () => {
  assertEquals(valorComparavel("966.13"), 966.13);
  assertEquals(valorComparavel(966.130000001), 966.13);
  assertEquals(valorComparavel(0), null);
  assertEquals(valorComparavel(null), null);
  assertEquals(valorComparavel("abc"), null);
});

Deno.test("mensagem explica a decisão em linguagem do gestor e cabe no limite da fila", () => {
  const mensagem = mensagemNotaManual("205");
  assert(mensagem.includes("nota nº 205"));
  assert(mensagem.length <= 500);
  assert(!mensagem.includes("—"));
  assert(!mensagemNotaManual(null).includes("nº"));
});
