import { describe, expect, it } from "vitest";
import { getConsultancyCountdown } from "./consultancyCountdown";
describe("prazo mensal da consultoria em Brasília", () => {
  it("usa o fim do mês comercial e não um prazo relativo à visita", () => {
    const first = getConsultancyCountdown(Date.parse("2026-12-12T15:00:00Z"));
    const later = getConsultancyCountdown(Date.parse("2026-12-15T15:00:00Z"));
    expect(first.deadline).toBe(Date.parse("2027-01-01T03:00:00Z"));
    expect(later.deadline).toBe(first.deadline);
    expect(first.deadlineLabel).toBe("31/12");
    expect(first.days).toBe(19); expect(first.hours).toBe(12);
    expect(later.days).toBe(first.days - 3);
  });
  it("vira o mês à meia-noite de Brasília, mesmo com a data UTC no mês seguinte", () => {
    const before = getConsultancyCountdown(Date.parse("2026-03-01T02:59:58Z"));
    expect(before.month).toBe("fevereiro"); expect(before.deadlineLabel).toBe("28/02");
    expect([before.days,before.hours,before.minutes,before.seconds]).toEqual([0,0,0,2]);
    const after = getConsultancyCountdown(Date.parse("2026-03-01T03:00:00Z"));
    expect(after.month).toBe("março"); expect(after.days).toBe(31);
    expect(after.deadline).toBe(Date.parse("2026-04-01T03:00:00Z"));
  });
  it.each([
    ["2026-12-01T02:59:59Z", false],
    ["2026-12-01T03:00:00Z", true],
    ["2027-01-01T02:59:59Z", true],
    ["2027-01-01T03:00:00Z", false],
    ["2027-12-12T15:00:00Z", false],
  ])("mostra o reajuste 2027 só em dezembro de 2026 (%s)", (date, visible) => {
    expect(getConsultancyCountdown(Date.parse(date)).show2027PriceChange).toBe(visible);
  });
  it("respeita fevereiro em ano bissexto e a passagem de ano", () => {
    const leap = getConsultancyCountdown(Date.parse("2028-02-29T03:00:00Z"));
    expect(leap.deadlineLabel).toBe("29/02"); expect(leap.days).toBe(1);
    const january = getConsultancyCountdown(Date.parse("2027-01-01T03:00:00Z"));
    expect(january.month).toBe("janeiro"); expect(january.days).toBe(31);
  });
});
