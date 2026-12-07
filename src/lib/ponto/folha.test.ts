import { describe, expect, it } from 'vitest';

import type { TimeSheet } from '@/hooks/useTimeRecords';
import { buildCalendarSheets, sheetsTotals, type BuildCalendarSheetsParams } from './folha';

function makeSheet(overrides: Partial<TimeSheet> = {}): TimeSheet {
  return {
    id: 'sheet-1',
    company_id: 'company-1',
    user_id: null,
    employee_id: 'employee-1',
    date: '2026-11-27',
    first_clock_in: '2026-11-27T08:00:00.000Z',
    last_clock_out: '2026-11-27T17:00:00.000Z',
    total_worked_min: 480,
    total_break_min: 60,
    expected_min: 480,
    balance_min: 0,
    status: 'complete',
    justified_by: null,
    justification: null,
    created_at: '2026-11-27T17:00:00.000Z',
    ...overrides,
  };
}

function baseParams(overrides: Partial<BuildCalendarSheetsParams> = {}): BuildCalendarSheetsParams {
  return {
    startDate: '2026-11-27',
    endDate: '2026-11-30',
    today: '2026-12-07',
    companyId: 'company-1',
    employees: [{ id: 'employee-1', hire_date: '2026-01-01' }],
    sheets: [makeSheet()],
    schedules: [],
    defaults: { default_in: '08:00', default_out: '17:00', default_break_min: 60 },
    holidays: [],
    ...overrides,
  };
}

describe('preenchimento do calendário de ponto', () => {
  it('marca 30/11/2026 como falta e não marca o sábado 28 sem jornada individual', () => {
    const result = buildCalendarSheets(baseParams());

    expect(result.find((sheet) => sheet.date === '2026-11-30')).toMatchObject({
      status: 'missing',
      expected_min: 480,
      balance_min: -480,
      _synthetic: true,
      _countsInTotals: true,
      _isWorkDay: true,
    });
    expect(result.some((sheet) => sheet.date === '2026-11-28')).toBe(false);
    expect(result.some((sheet) => sheet.date === '2026-11-29')).toBe(false);
  });

  it('marca sábado como falta somente quando a jornada individual prevê trabalho', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-28',
      endDate: '2026-11-28',
      sheets: [],
      schedules: [{
        employee_id: 'employee-1',
        weekday: 6,
        expected_in: '08:00',
        expected_out: '12:00',
        break_minutes: 0,
        is_work_day: true,
      }],
    }));

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ status: 'missing', expected_min: 240, balance_min: -240 });
  });

  it('inclui folgas no modo calendário sem afetar os totais', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-28',
      endDate: '2026-11-29',
      sheets: [],
      includeCalendarDays: true,
    }));

    expect(result.map((sheet) => [sheet.date, sheet.status])).toEqual([
      ['2026-11-29', 'day_off'],
      ['2026-11-28', 'day_off'],
    ]);
    expect(sheetsTotals(result)).toEqual({ worked: 0, expected: 0 });
  });

  it('não cria dias anteriores à admissão', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-27',
      endDate: '2026-11-30',
      sheets: [],
      employees: [{ id: 'employee-1', hire_date: '2026-11-30' }],
    }));

    expect(result).toHaveLength(1);
    expect(result[0].date).toBe('2026-11-30');
  });

  it('não transforma o dia atual nem datas futuras em falta', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-12-07',
      endDate: '2026-12-08',
      today: '2026-12-07',
      sheets: [],
      includeCalendarDays: true,
    }));

    expect(result.map((sheet) => [sheet.date, sheet.status, sheet._countsInTotals])).toEqual([
      ['2026-12-08', 'future', false],
      ['2026-12-07', 'future', false],
    ]);
    expect(sheetsTotals(result)).toEqual({ worked: 0, expected: 0 });
  });

  it('preserva a folha real e não gera outra linha para o mesmo funcionário e data', () => {
    const real = makeSheet({ date: '2026-11-30', id: 'real-30' });
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-30',
      endDate: '2026-11-30',
      sheets: [real],
      includeCalendarDays: true,
    }));

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 'real-30', status: 'complete', _synthetic: false });
  });

  it('respeita feriados exatos e recorrentes', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-30',
      endDate: '2026-12-01',
      sheets: [],
      holidays: [
        { date: '2026-11-30', name: 'Feriado local', is_recurring: false },
        { date: '2020-12-01', name: 'Feriado recorrente', is_recurring: true },
      ],
      includeCalendarDays: true,
    }));

    expect(result).toHaveLength(2);
    expect(result.find((sheet) => sheet.date === '2026-11-30')).toMatchObject({
      status: 'holiday',
      _holidayName: 'Feriado local',
      _countsInTotals: false,
    });
    expect(result.find((sheet) => sheet.date === '2026-12-01')).toMatchObject({
      status: 'holiday',
      _holidayName: 'Feriado recorrente',
      _countsInTotals: false,
    });
  });

  it('prefere o feriado exato quando também existe um recorrente na data', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-30',
      endDate: '2026-11-30',
      sheets: [],
      holidays: [
        { date: '2020-11-30', name: 'Recorrente', is_recurring: true },
        { date: '2026-11-30', name: 'Exato', is_recurring: false },
      ],
      includeCalendarDays: true,
    }));

    expect(result[0]).toMatchObject({ status: 'holiday', _holidayName: 'Exato' });
  });

  it('mantém folhas reais de feriado e folga fora dos totais', () => {
    const result = buildCalendarSheets(baseParams({
      sheets: [
        makeSheet({ id: 'holiday', date: '2026-11-27', status: 'holiday', expected_min: 480 }),
        makeSheet({ id: 'day-off', date: '2026-11-28', status: 'day_off', expected_min: 480 }),
      ],
      includeCalendarDays: true,
    }));

    expect(result.find((sheet) => sheet.id === 'holiday')?._countsInTotals).toBe(false);
    expect(result.find((sheet) => sheet.id === 'day-off')?._countsInTotals).toBe(false);
    expect(sheetsTotals(result).expected).toBe(480);
  });

  it('gera uma falta independente para cada funcionário sem misturar identidades', () => {
    const result = buildCalendarSheets(baseParams({
      startDate: '2026-11-30',
      endDate: '2026-11-30',
      employees: [{ id: 'employee-1' }, { id: 'employee-2' }],
      sheets: [],
    }));

    expect(result.map((sheet) => sheet.id).sort()).toEqual([
      'synthetic:employee-1:2026-11-30',
      'synthetic:employee-2:2026-11-30',
    ]);
    expect(result.every((sheet) => sheet.company_id === 'company-1')).toBe(true);
  });

  it('soma falta no esperado e ignora futuro, feriado e folga', () => {
    const sheets = [
      makeSheet(),
      makeSheet({ id: 'missing', status: 'missing', total_worked_min: 0, expected_min: 480, _countsInTotals: true }),
      makeSheet({ id: 'future', status: 'future', total_worked_min: 0, expected_min: 480, _countsInTotals: false }),
    ];

    expect(sheetsTotals(sheets)).toEqual({ worked: 480, expected: 960 });
  });
});
