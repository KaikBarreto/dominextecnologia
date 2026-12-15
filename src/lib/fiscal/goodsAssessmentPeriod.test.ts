import { describe, expect, it } from "vitest";
import {
  assessmentMonthLabel,
  assessmentMonths,
} from "./goodsAssessmentPeriod";
describe("janela histórica da apuração", () => {
  it("cruza a virada do ano sem depender do fuso do navegador", () => {
    expect(assessmentMonths("2027-03")).toEqual([
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
    ]);
    expect(assessmentMonthLabel("2027-01", "pt-br")).toBe("janeiro de 2027");
  });
  it("não cria meses anteriores ao início do IBS/CBS nem consulta filtro inválido", () => {
    expect(assessmentMonths("2026-02")).toEqual(["2026-01", "2026-02"]);
    expect(assessmentMonths("")).toEqual([]);
    expect(assessmentMonths("2027-13")).toEqual([]);
  });
});
