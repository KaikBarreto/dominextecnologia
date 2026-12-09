import { describe, expect, it } from 'vitest';

import { expandCompanyHolidays, getNationalHolidays, mergeHolidayLists } from './holidays';

describe('feriados cadastrados pela empresa', () => {
  it('repete o feriado recorrente em todos os anos pedidos e o exato só no seu ano', () => {
    const result = expandCompanyHolidays(
      [
        { date: '2025-12-08', name: 'N. Sra. da Conceição', is_recurring: true },
        { date: '2026-02-20', name: 'Ponto facultativo', is_recurring: false },
      ],
      [2026, 2027],
    );

    expect(result).toEqual([
      { date: '2026-12-08', name: 'N. Sra. da Conceição', type: 'company' },
      { date: '2027-12-08', name: 'N. Sra. da Conceição', type: 'company' },
      { date: '2026-02-20', name: 'Ponto facultativo', type: 'company' },
    ]);
  });

  it('mostra 29/02 recorrente apenas em ano bissexto', () => {
    const result = expandCompanyHolidays(
      [{ date: '2024-02-29', name: 'Bissexto', is_recurring: true }],
      [2027, 2028],
    );

    expect(result.map((holiday) => holiday.date)).toEqual(['2028-02-29']);
  });

  it('não repete o mesmo feriado quando a empresa cadastra um nacional', () => {
    const merged = mergeHolidayLists(
      getNationalHolidays(2026),
      expandCompanyHolidays([{ date: '2026-11-20', name: 'consciência negra ', is_recurring: false }], [2026]),
    );

    expect(merged.filter((holiday) => holiday.date === '2026-11-20')).toHaveLength(1);
  });
});
