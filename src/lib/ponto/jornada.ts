/** Regras puras de jornada usadas para preencher os dias sem folha de ponto. */

export const FALLBACK_EXPECTED_MIN = 480;

export interface JornadaDefaults {
  default_in?: string | null;
  default_out?: string | null;
  default_break_min?: number | null;
}

export interface JornadaOverride {
  weekday: number;
  expected_in?: string | null;
  expected_out?: string | null;
  break_minutes?: number | null;
  is_work_day?: boolean | null;
}

export interface ExpectedForDay {
  expectedMin: number;
  isWorkDay: boolean;
  source: 'override' | 'company' | 'fallback';
}

export function weekdayOfDate(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

export function parseTimeToMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

function spanMinutes(
  startValue: string | null | undefined,
  endValue: string | null | undefined,
  breakMinutes: number | null | undefined,
): number | null {
  const start = parseTimeToMinutes(startValue);
  const end = parseTimeToMinutes(endValue);
  if (start == null || end == null) return null;
  const span = end >= start ? end - start : (24 * 60 - start) + end;
  return Math.max(0, span - (breakMinutes ?? 0));
}

/**
 * Jornada individual vence a jornada padrão. Sem configuração individual,
 * segunda a sexta são dias úteis e sábado/domingo são folga.
 */
export function expectedForDay(
  date: string,
  override: JornadaOverride | null | undefined,
  defaults: JornadaDefaults | null | undefined,
): ExpectedForDay {
  if (override) {
    if (override.is_work_day === false) {
      return { expectedMin: 0, isWorkDay: false, source: 'override' };
    }
    return {
      expectedMin: spanMinutes(override.expected_in, override.expected_out, override.break_minutes) ?? FALLBACK_EXPECTED_MIN,
      isWorkDay: true,
      source: 'override',
    };
  }

  const weekday = weekdayOfDate(date);
  const isWorkDay = weekday >= 1 && weekday <= 5;
  const expectedMin = spanMinutes(defaults?.default_in, defaults?.default_out, defaults?.default_break_min)
    ?? FALLBACK_EXPECTED_MIN;
  return {
    expectedMin: isWorkDay ? expectedMin : 0,
    isWorkDay,
    source: defaults ? 'company' : 'fallback',
  };
}

/** Intervalo inclusivo de datas civis em YYYY-MM-DD, sem depender do fuso local. */
export function datesInRange(startDate: string, endDate: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || startDate > endDate) {
    return [];
  }
  const [year, month, day] = startDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(year, month - 1, day, 12));
  const result: string[] = [];
  while (true) {
    const date = cursor.toISOString().slice(0, 10);
    if (date > endDate) break;
    result.push(date);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}
