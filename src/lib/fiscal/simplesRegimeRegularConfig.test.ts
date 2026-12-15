import { describe, expect, it } from "vitest";

import {
  ERRO_REGIME_REGULAR_INICIO,
  ERRO_REGIME_REGULAR_RENUNCIA,
  ERRO_SIMPLES_IBS_SEM_CBS,
  ERRO_SIMPLES_PERCENTUAL,
  formatarDiaDaOpcao,
  opcoesDeInicioDoRegimeRegular,
  opcoesDeSaidaDoRegimeRegular,
  resolverAtividadeDoSimples,
  resolverOpcaoRegimeRegularDoSimples,
  resolverPercentuaisDoSimples,
} from "./simplesRegimeRegularConfig";

describe("opção do Simples pelo regime regular de IBS/CBS: o que a tela grava", () => {
  it("sem data de início não grava nada", () => {
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: true, inicio: "", renuncia: "2027-07-01", atividade: "02" }))
      .toEqual({ valido: true, inicio: null, renuncia: null, atividade: null });
  });

  it("fora do Simples limpa os três campos mesmo preenchidos", () => {
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: false, inicio: "2027-01-01", renuncia: "", atividade: "01" }))
      .toEqual({ valido: true, inicio: null, renuncia: null, atividade: null });
  });

  it("com a opção grava o início, a saída quando houver e a atividade (padrão 01)", () => {
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: true, inicio: "2027-01-01", renuncia: "", atividade: "" }))
      .toEqual({ valido: true, inicio: "2027-01-01", renuncia: null, atividade: "01" });
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: true, inicio: "2027-07-01", renuncia: "2028-01-01", atividade: "90" }))
      .toEqual({ valido: true, inicio: "2027-07-01", renuncia: "2028-01-01", atividade: "90" });
  });

  it("recusa início fora do semestre e saída que não vem depois do início", () => {
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: true, inicio: "2027-03-01", renuncia: "", atividade: "01" }))
      .toEqual({ valido: false, erro: ERRO_REGIME_REGULAR_INICIO });
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: true, inicio: "2027-07-01", renuncia: "2027-07-01", atividade: "01" }))
      .toEqual({ valido: false, erro: ERRO_REGIME_REGULAR_RENUNCIA });
    // Irretratável dentro do semestre: saída no meio do semestre não vale.
    expect(resolverOpcaoRegimeRegularDoSimples({ simples: true, inicio: "2027-01-01", renuncia: "2027-03-15", atividade: "01" }))
      .toEqual({ valido: false, erro: ERRO_REGIME_REGULAR_RENUNCIA });
  });

  it("oferece os semestres a partir de 2027 e preserva a data já gravada", () => {
    expect(opcoesDeInicioDoRegimeRegular(new Date(2026, 11, 13)))
      .toEqual(["2027-01-01", "2027-07-01"]);
    expect(opcoesDeInicioDoRegimeRegular(new Date(2027, 5, 1)))
      .toEqual(["2027-01-01", "2027-07-01", "2028-01-01", "2028-07-01"]);
    expect(opcoesDeInicioDoRegimeRegular(new Date(2026, 11, 13), "2026-07-01"))
      .toEqual(["2026-07-01", "2027-01-01", "2027-07-01"]);
    expect(formatarDiaDaOpcao("2027-07-01")).toBe("01/07/2027");
    expect(opcoesDeSaidaDoRegimeRegular("2027-01-01", new Date(2027, 1, 1)))
      .toEqual(["2027-07-01", "2028-01-01", "2028-07-01"]);
    expect(opcoesDeSaidaDoRegimeRegular("", new Date(2027, 1, 1))).toEqual([]);
  });
});

describe("alíquotas do Simples dentro do DAS: o que a tela grava", () => {
  const base = { simples: true, excessoDeSublimite: false, comOpcaoPeloRegimeRegular: false };

  it("grava o que o contador informou, aceitando vírgula e zero", () => {
    expect(resolverPercentuaisDoSimples({ ...base, cbs: "1,5", ibs: "0,2" })).toEqual({ valido: true, cbs: 1.5, ibs: 0.2 });
    expect(resolverPercentuaisDoSimples({ ...base, cbs: "0", ibs: "" })).toEqual({ valido: true, cbs: 0, ibs: null });
    expect(resolverPercentuaisDoSimples({ ...base, cbs: "", ibs: "" })).toEqual({ valido: true, cbs: null, ibs: null });
  });

  it("fora do Simples ou com a opção pelo regime regular não grava nada", () => {
    expect(resolverPercentuaisDoSimples({ ...base, simples: false, cbs: "1,5", ibs: "0,2" }))
      .toEqual({ valido: true, cbs: null, ibs: null });
    expect(resolverPercentuaisDoSimples({ ...base, comOpcaoPeloRegimeRegular: true, cbs: "1,5", ibs: "0,2" }))
      .toEqual({ valido: true, cbs: null, ibs: null });
  });

  it("no excesso de sublimite só a CBS é gravada", () => {
    expect(resolverPercentuaisDoSimples({ ...base, excessoDeSublimite: true, cbs: "2", ibs: "0,5" }))
      .toEqual({ valido: true, cbs: 2, ibs: null });
  });

  it("recusa número fora de 0 a 100 e IBS sem CBS", () => {
    expect(resolverPercentuaisDoSimples({ ...base, cbs: "150", ibs: "" })).toEqual({ valido: false, erro: ERRO_SIMPLES_PERCENTUAL });
    expect(resolverPercentuaisDoSimples({ ...base, cbs: "1", ibs: "abc" })).toEqual({ valido: false, erro: ERRO_SIMPLES_PERCENTUAL });
    expect(resolverPercentuaisDoSimples({ ...base, cbs: "", ibs: "0,2" })).toEqual({ valido: false, erro: ERRO_SIMPLES_IBS_SEM_CBS });
  });

  it("a atividade só é gravada quando vai para a nota", () => {
    expect(resolverAtividadeDoSimples({ simples: true, usaNaNota: true, atividade: "02" })).toBe("02");
    expect(resolverAtividadeDoSimples({ simples: true, usaNaNota: true, atividade: "" })).toBe("01");
    expect(resolverAtividadeDoSimples({ simples: true, usaNaNota: false, atividade: "02" })).toBeNull();
    expect(resolverAtividadeDoSimples({ simples: false, usaNaNota: true, atividade: "02" })).toBeNull();
  });
});
