const BRAZIL_TIME_ZONE = "America/Sao_Paulo";
const calendar = new Intl.DateTimeFormat("en-US", { timeZone: BRAZIL_TIME_ZONE, year: "numeric", month: "numeric" });
const monthName = new Intl.DateTimeFormat("pt-BR", { timeZone: BRAZIL_TIME_ZONE, month: "long" });

/** Prazo do mês comercial em Brasília, nunca relativo à visita do navegador. */
export function getConsultancyCountdown(now = Date.now()) {
  const parts = calendar.formatToParts(now);
  const year = Number(parts.find(part => part.type === "year")!.value);
  const month = Number(parts.find(part => part.type === "month")!.value);
  // Brasília é UTC−3; não há horário de verão desde 2019.
  const deadline = Date.UTC(year, month, 1, 3);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    deadline,
    deadlineLabel: `${lastDay}/${String(month).padStart(2, "0")}`,
    month: monthName.format(now),
    show2027PriceChange: year === 2026 && month === 12,
    days: Math.floor(remaining / 86400),
    hours: Math.floor((remaining % 86400) / 3600),
    minutes: Math.floor((remaining % 3600) / 60),
    seconds: remaining % 60,
  };
}
