import { describe, expect, it } from 'vitest';
import { matchesMoneySearch, parseMoneySearchToCents } from './money-search';

describe('parseMoneySearchToCents', () => {
  it.each(['4320', '4320,00', '4.320', '4.320,00', 'R$ 4.320,00', '4320.00'])(
    'normaliza %s para o mesmo valor',
    (query) => expect(parseMoneySearchToCents(query)).toBe(432000),
  );

  it.each(['pedido 4320', '1,2,3', '4.320,000', 'R$', ''])(
    'rejeita consulta não monetária %s',
    (query) => expect(parseMoneySearchToCents(query)).toBeNull(),
  );
});

describe('matchesMoneySearch', () => {
  it('compara por centavos exatos e aceita valores negativos ou textuais', () => {
    expect(matchesMoneySearch('4.320,00', 4320)).toBe(true);
    expect(matchesMoneySearch('4320.50', '-4320.5')).toBe(true);
    expect(matchesMoneySearch('320', 4320)).toBe(false);
    expect(matchesMoneySearch('4320', 4320.01)).toBe(false);
  });
});
