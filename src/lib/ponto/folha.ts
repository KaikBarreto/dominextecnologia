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
  includeCalendarDays?: boolean;
}

function holidayForDate(holidays: CalendarHoliday[], date: string): CalendarHoliday | undefined {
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
    balance_min: countsInTotals ? -expectedMin : null,
    status,
    justified_by: null,
    justification: null,
    created_at: `${date}T12:00:00.000Z`,
    _synthetic: true,
    _countsInTotals: countsInTotals,
    _isWorkDay: isWorkDay,
    _holidayName: holidayName,
  };
}

/**
 * Completa o intervalo com dias sem folha. Linhas reais sempre prevalecem.
 * O modo padrão acrescenta apenas faltas; o modo calendário também inclui
 * feriados, folgas e dias futuros para o Relatório.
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

  const output: TimeSheet[] = [...params.sheets.map((sheet) => ({
    ...sheet,
    _synthetic: false,
    _countsInTotals: sheet.status !== 'holiday' && sheet.status !== 'day_off',
    _isWorkDay: (sheet.expected_min ?? 0) > 0,
    _holidayName: null,
  }))];

  for (const employee of params.employees) {
    const employeeSchedules = schedulesByEmployee.get(employee.id);
    for (const date of dates) {
      if (employee.hire_date && date < employee.hire_date) continue;
      if (realByKey.has(`${employee.id}|${date}`)) continue;

      const rule = expectedForDay(date, employeeSchedules?.get(weekdayOfDate(date)), params.defaults);
      const holiday = holidayForDate(params.holidays, date);
      let generated: TimeSheet;

      if (holiday && rule.isWorkDay) {
        generated = syntheticSheet(params, employee.id, date, 'holiday', 0, false, false, holiday.name);
      } else if (!rule.isWorkDay) {
        generated = syntheticSheet(params, employee.id, date, 'day_off', 0, false, false, holiday?.name ?? null);
      } else if (date >= params.today) {
        generated = syntheticSheet(params, employee.id, date, 'future', rule.expectedMin, false, true);
      } else {
        generated = syntheticSheet(params, employee.id, date, 'missing', rule.expectedMin, true, true);
      }

      if (params.includeCalendarDays || generated.status === 'missing') output.push(generated);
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
