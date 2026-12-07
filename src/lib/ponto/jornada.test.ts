import { describe, expect, it } from 'vitest';

import {
  FALLBACK_EXPECTED_MIN,
  datesInRange,
  expectedForDay,
  parseTimeToMinutes,
  weekdayOfDate,
} from './jornada';

describe('regras de jornada do calendário de ponto', () => {
  it('classifica os dias da semana sem depender do fuso do aparelho', () => {
    expect(weekdayOfDate('2026-11-28')).toBe(6);
    expect(weekdayOfDate('2026-11-29')).toBe(0);
    expect(weekdayOfDate('2026-11-30')).toBe(1);
  });

  it('usa segunda a sexta e oito horas como fallback', () => {
    expect(expectedForDay('2026-11-30', null, null)).toEqual({
      expectedMin: FALLBACK_EXPECTED_MIN,
      isWorkDay: true,
      source: 'fallback',
    });
    expect(expectedForDay('2026-11-28', null, null)).toEqual({
      expectedMin: 0,
      isWorkDay: false,
      source: 'fallback',
    });
  });

  it('calcula a carga padrão da empresa descontando o intervalo', () => {
    expect(expectedForDay('2026-11-30', null, {
      default_in: '08:00',
      default_out: '17:30',
      default_break_min: 90,
    })).toEqual({ expectedMin: 480, isWorkDay: true, source: 'company' });
  });

  it('faz a jornada individual prevalecer, inclusive aos sábados', () => {
    expect(expectedForDay('2026-11-28', {
      weekday: 6,
      expected_in: '08:00',
      expected_out: '12:00',
      break_minutes: 0,
      is_work_day: true,
    }, null)).toEqual({ expectedMin: 240, isWorkDay: true, source: 'override' });

    expect(expectedForDay('2026-11-30', {
      weekday: 1,
      expected_in: '08:00',
      expected_out: '17:00',
      break_minutes: 60,
      is_work_day: false,
    }, null)).toEqual({ expectedMin: 0, isWorkDay: false, source: 'override' });
  });

  it('aceita jornada noturna que termina no dia seguinte', () => {
    expect(expectedForDay('2026-11-30', {
      weekday: 1,
      expected_in: '20:00',
      expected_out: '04:00',
      break_minutes: 60,
      is_work_day: true,
    }, null).expectedMin).toBe(420);
  });

  it('faz parsing seguro de horários', () => {
    expect(parseTimeToMinutes('07:30')).toBe(450);
    expect(parseTimeToMinutes('24:00')).toBeNull();
    expect(parseTimeToMinutes('08:60')).toBeNull();
    expect(parseTimeToMinutes('texto')).toBeNull();
  });

  it('gera intervalos civis inclusivos e rejeita intervalos inválidos', () => {
    expect(datesInRange('2026-12-31', '2027-01-02')).toEqual([
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(datesInRange('2027-01-02', '2026-12-31')).toEqual([]);
    expect(datesInRange('31/12/2026', '2027-01-02')).toEqual([]);
  });
});
