const VALID_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Same six-month window as EcoSistema, anchored to the filter's chosen month. */
export function assessmentMonths(end: string, length = 6): string[] {
  if (!VALID_MONTH.test(end)) return [];
  const [year, month] = end.split("-").map(Number);
  return Array.from({ length }, (_, i) => {
    const date = new Date(Date.UTC(year, month - length + i, 1));
    return `${date.getUTCFullYear()}-${
      String(date.getUTCMonth() + 1).padStart(2, "0")
    }`;
  }).filter((value) => value >= "2026-01");
}

export function assessmentMonthLabel(
  month: string,
  locale: string,
  compact = false,
) {
  const date = new Date(`${month}-01T12:00:00Z`);
  const formatter = new Intl.DateTimeFormat(locale, {
    month: compact ? "short" : "long",
    year: compact ? "2-digit" : "numeric",
    timeZone: "UTC",
  });
  if (!compact) return formatter.format(date);
  const parts = formatter.formatToParts(date);
  return ["month", "year"].map((type) =>
    parts.find((part) => part.type === type)?.value.replace(/\.$/, "")
  ).join("/");
}
