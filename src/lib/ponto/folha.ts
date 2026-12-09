import type { TimeSheet } from '@/hooks/useTimeRecords';
import {
  datesInRange,
  expectedForDay,
  weekdayOfDate,
  type JornadaDefaults,
  type JornadaOverride,
} from './jornada';

export interface CalendarEmployee {
  id: string;
  hire_date?: string | null;
}

export interface EmployeeSchedule extends JornadaOverride {
  employee_id: string | null;
}

export interface CalendarHoliday {
  date: string;
  name: string;
  is_recurring: boolean;
}

/** Abono ativo de um dia (tabela time_day_allowances). */
export interface CalendarAllowance {
  id: string;
  employee_id: string;
  date: string;
  reason: string;
}

export interface BuildCalendarSheetsParams {
  startDate: string;
  endDate: string;
  today: string;
  companyId: string;
  employees: CalendarEmployee[];
  sheets: TimeSheet[];
  schedules: EmployeeSchedule[];
  defaults?: JornadaDefaults | null;
  holidays: CalendarHoliday[];
  /** Abonos ativos no período. Ausente = nenhum. */
  allowances?: CalendarAllowance[];
  includeCalendarDays?: boolean;
}

export function holidayForDate(holidays: CalendarHoliday[], date: string): CalendarHoliday | undefined {
  const monthDay = date.slice(5);
  return holidays.find((holiday) => holiday.date === date)
    ?? holidays.find((holiday) => holiday.is_recurring && holiday.date.slice(5) === monthDay);
}

function syntheticSheet(
  params: BuildCalendarSheetsParams,
  employeeId: string,
  date: string,
  status: TimeSheet['status'],
  expectedMin: number,
  countsInTotals: boolean,
  isWorkDay: boolean,
  holidayName: string | null = null,
  allowance: CalendarAllowance | null = null,
): TimeSheet {
  return {
    id: `synthetic:${employeeId}:${date}`,
    company_id: params.companyId,
    user_id: null,
    employee_id: employeeId,
    date,
    first_clock_in: null,
    last_clock_out: null,
    total_worked_min: 0,
    total_break_min: 0,
    expected_min: expectedMin,
    balance_min: countsInTotals ? (-expectedMin || 0) : null,
    status,
    justified_by: null,
    justification: allowance?.reason ?? null,
    created_at: `${date}T12:00:00.000Z`,
    _synthetic: true,
    _countsInTotals: countsInTotals,
    _isWorkDay: isWorkDay,
    _holidayName: holidayName,
    _allowance: allowance ? { id: allowance.id, reason: allowance.reason } : null,
  };
}

/**
 * Dia abonado com batidas: o abono perdoa só o que faltou. Horas além da
 * jornada continuam como saldo positivo; o negativo vira zero.
 */
function applyAllowanceToRealSheet(sheet: TimeSheet, allowance: CalendarAllowance): TimeSheet {
  const worked = sheet.total_worked_min ?? 0;
  const expected = Math.min(sheet.expected_min ?? 0, worked);
  return {
    ...sheet,
    status: 'justified',
    expected_min: expected,
    balance_min: worked - expected,
    justification: allowance.reason,
    _countsInTotals: true,
    _allowance: { id: allowance.id, reason: allowance.reason },
  };
}

/**
 * Completa o intervalo com dias sem folha. Linhas reais sempre prevalecem,
 * exceto pelo abono, que ajusta o saldo do dia. O modo padrão acrescenta
 * apenas faltas e dias abonados; o modo calendário também inclui feriados,
 * folgas e dias futuros para o Relatório.
 *
 * Precedência no dia sem batida: abono > feriado > folga > futuro > falta.
 */
export function buildCalendarSheets(params: BuildCalendarSheetsParams): TimeSheet[] {
  const dates = datesInRange(params.startDate, params.endDate);
  const realByKey = new Map<string, TimeSheet>();
  for (const sheet of params.sheets) {
    if (sheet.employee_id) realByKey.set(`${sheet.employee_id}|${sheet.date}`, sheet);
  }

  const schedulesByEmployee = new Map<string, Map<number, EmployeeSchedule>>();
  for (const schedule of params.schedules) {
    if (!schedule.employee_id) continue;
    const byWeekday = schedulesByEmployee.get(schedule.employee_id) ?? new Map<number, EmployeeSchedule>();
    byWeekday.set(schedule.weekday, schedule);
    schedulesByEmployee.set(schedule.employee_id, byWeekday);
  }

  const allowanceByKey = new Map<string, CalendarAllowance>();
  for (const allowance of params.allowances ?? []) {
    allowanceByKey.set(`${allowance.employee_id}|${allowance.date}`, allowance);
  }

  const output: TimeSheet[] = [...params.sheets.map((sheet) => {
    const holiday = holidayForDate(params.holidays, sheet.date);
    const base: TimeSheet = {
      ...sheet,
      _synthetic: false,
      _countsInTotals: sheet.status !== 'holiday' && sheet.status !== 'day_off',
      _isWorkDay: (sheet.expected_min ?? 0) > 0,
      _holidayName: holiday?.name ?? null,
      _allowance: null,
      _offDayWorked: null,
    };

    // Trabalho em feriado ou folga: o dia não tem jornada a cumprir, então
    // tudo o que foi trabalhado vira saldo positivo (hora extra). O banco
    // grava a jornada cheia nesses dias porque não conhece feriado nem escala.
    const rule = sheet.employee_id
      ? expectedForDay(sheet.date, schedulesByEmployee.get(sheet.employee_id)?.get(weekdayOfDate(sheet.date)), params.defaults)
      : null;
    const offDayKind = holiday ? 'holiday' : rule && !rule.isWorkDay ? 'day_off' : null;
    if (offDayKind && base._countsInTotals) {
      base.expected_min = 0;
      base.balance_min = sheet.balance_min == null ? null : (sheet.total_worked_min ?? 0);
      base._isWorkDay = false;
      base._offDayWorked = offDayKind;
    }

    const allowance = sheet.employee_id ? allowanceByKey.get(`${sheet.employee_id}|${sheet.date}`) : undefined;
    return allowance ? applyAllowanceToRealSheet(base, allowance) : base;
  })];

  for (const employee of params.employees) {
    const employeeSchedules = schedulesByEmployee.get(employee.id);
    for (const date of dates) {
      if (employee.hire_date && date < employee.hire_date) continue;
      if (realByKey.has(`${employee.id}|${date}`)) continue;

      const rule = expectedForDay(date, employeeSchedules?.get(weekdayOfDate(date)), params.defaults);
      const holiday = holidayForDate(params.holidays, date);
      const allowance = allowanceByKey.get(`${employee.id}|${date}`) ?? null;
      let generated: TimeSheet;

      if (allowance) {
        generated = syntheticSheet(
          params, employee.id, date, 'justified', 0, true, rule.isWorkDay, holiday?.name ?? null, allowance,
        );
      } else if (holiday && rule.isWorkDay) {
        generated = syntheticSheet(params, employee.id, date, 'holiday', 0, false, false, holiday.name);
      } else if (!rule.isWorkDay) {
        generated = syntheticSheet(params, employee.id, date, 'day_off', 0, false, false, holiday?.name ?? null);
      } else if (date >= params.today) {
        generated = syntheticSheet(params, employee.id, date, 'future', rule.expectedMin, false, true);
      } else {
        generated = syntheticSheet(params, employee.id, date, 'missing', rule.expectedMin, true, true);
      }

      if (params.includeCalendarDays || generated.status === 'missing' || generated.status === 'justified') {
        output.push(generated);
      }
    }
  }

  return output.sort((a, b) => b.date.localeCompare(a.date) || (a.employee_id ?? '').localeCompare(b.employee_id ?? ''));
}

export function sheetsTotals(sheets: TimeSheet[]) {
  return sheets.reduce((totals, sheet) => {
    if (sheet._countsInTotals === false) return totals;
    totals.worked += sheet.total_worked_min ?? 0;
    totals.expected += sheet.expected_min ?? 0;
    return totals;
  }, { worked: 0, expected: 0 });
}
