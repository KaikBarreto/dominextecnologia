import { describe, expect, it } from "vitest";

import {
  devePerguntarOpcaoDoSimples,
  gravacaoDaResposta,
  inicioSugeridoDaOpcao,
} from "./simplesPerguntaOpcao";

const SIMPLES = { regime_tributario: "simples_nacional", is_simples_nacional: true };
const JANEIRO = new Date("2027-01-05T15:00:00Z");

describe("pergunta ao Simples: optou por recolher IBS e CBS fora do DAS?", () => {
  it("só aparece de 01/01/2027 em diante, pelo dia de Brasília", () => {
    expect(devePerguntarOpcaoDoSimples(SIMPLES, new Date("2026-12-31T15:00:00Z"))).toBe(false);
    expect(devePerguntarOpcaoDoSimples(SIMPLES, new Date("2027-01-01T02:00:00Z"))).toBe(false);
    expect(devePerguntarOpcaoDoSimples(SIMPLES, new Date("2027-01-01T03:00:00Z"))).toBe(true);
  });

  it("só para o Simples (comum ou excesso de sublimite)", () => {
    expect(devePerguntarOpcaoDoSimples({ regime_tributario: "simples_nacional_excesso_sublimite" }, JANEIRO)).toBe(true);
    expect(devePerguntarOpcaoDoSimples({ regime_tributario: null, is_simples_nacional: true }, JANEIRO)).toBe(true);
    expect(devePerguntarOpcaoDoSimples({ regime_tributario: "lucro_real", is_simples_nacional: false }, JANEIRO)).toBe(false);
    expect(devePerguntarOpcaoDoSimples({ regime_tributario: "mei" }, JANEIRO)).toBe(false);
    expect(devePerguntarOpcaoDoSimples(null, JANEIRO)).toBe(false);
  });

  it("quem respondeu sim ou não, ou já tem a opção registrada, não é perguntado de novo", () => {
    expect(devePerguntarOpcaoDoSimples({ ...SIMPLES, ibscbs_regime_regular_resposta: "nao" }, JANEIRO)).toBe(false);
    expect(devePerguntarOpcaoDoSimples({ ...SIMPLES, ibscbs_regime_regular_resposta: "sim" }, JANEIRO)).toBe(false);
    expect(devePerguntarOpcaoDoSimples({ ...SIMPLES, ibscbs_regime_regular_inicio: "2027-01-01" }, JANEIRO)).toBe(false);
  });

  it("não sei volta a perguntar depois de 7 dias", () => {
    const naoSei = { ...SIMPLES, ibscbs_regime_regular_resposta: "nao_sei", ibscbs_regime_regular_respondido_em: "2027-01-05T15:00:00Z" };
    expect(devePerguntarOpcaoDoSimples(naoSei, new Date("2027-01-10T15:00:00Z"))).toBe(false);
    expect(devePerguntarOpcaoDoSimples(naoSei, new Date("2027-01-12T15:00:00Z"))).toBe(true);
    expect(devePerguntarOpcaoDoSimples({ ...naoSei, ibscbs_regime_regular_respondido_em: null }, JANEIRO)).toBe(true);
  });

  it("o semestre sugerido é o corrente", () => {
    expect(inicioSugeridoDaOpcao(new Date("2027-01-05T15:00:00Z"))).toBe("2027-01-01");
    expect(inicioSugeridoDaOpcao(new Date("2027-06-30T15:00:00Z"))).toBe("2027-01-01");
    expect(inicioSugeridoDaOpcao(new Date("2027-07-01T15:00:00Z"))).toBe("2027-07-01");
  });

  it("só o sim muda o que a nota lê; não e não sei gravam só a resposta", () => {
    expect(gravacaoDaResposta("nao", JANEIRO)).toEqual({
      ibscbs_regime_regular_resposta: "nao", ibscbs_regime_regular_respondido_em: "2027-01-05T15:00:00.000Z",
    });
    expect(gravacaoDaResposta("nao_sei", JANEIRO)).toEqual({
      ibscbs_regime_regular_resposta: "nao_sei", ibscbs_regime_regular_respondido_em: "2027-01-05T15:00:00.000Z",
    });
    expect(gravacaoDaResposta("sim", JANEIRO, "2027-07-01", "02")).toEqual({
      ibscbs_regime_regular_resposta: "sim", ibscbs_regime_regular_respondido_em: "2027-01-05T15:00:00.000Z",
      ibscbs_regime_regular_inicio: "2027-07-01", ibscbs_regime_regular_renuncia: null, cativ_sn: "02",
      simples_cbs_percentual: null, simples_ibs_percentual: null,
    });
    expect(gravacaoDaResposta("sim", JANEIRO).ibscbs_regime_regular_inicio).toBe("2027-01-01");
    expect(gravacaoDaResposta("sim", JANEIRO).cativ_sn).toBe("01");
  });
});
