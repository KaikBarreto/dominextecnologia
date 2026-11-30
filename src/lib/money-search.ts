/**
 * Interpreta uma busca composta SOMENTE por um valor monetário e devolve
 * centavos inteiros. Texto misto (ex.: "pedido 4320") não é dinheiro e deve
 * continuar seguindo exclusivamente a busca textual da tela.
 */
export function parseMoneySearchToCents(query: string): number | null {
  let value = query.trim();
  if (!value) return null;

  value = value.replace(/^R\$\s*/i, '');
  if (value.startsWith('-')) value = value.slice(1);
  if (!value || /[^0-9.,]/.test(value)) return null;

  let integerPart: string;
  let decimalPart = '';

  const groupedInteger = /^(?:\d{1,3})(?:\.\d{3})+$|^(?:\d{1,3})(?:,\d{3})+$/;
  const plainInteger = /^\d+$/;
  const plainDecimal = /^(\d+)[.,](\d{1,2})$/;
  const brGroupedDecimal = /^(\d{1,3}(?:\.\d{3})+),(\d{1,2})$/;
  const enGroupedDecimal = /^(\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/;

  let match: RegExpMatchArray | null;
  if (plainInteger.test(value) || groupedInteger.test(value)) {
    integerPart = value.replace(/[.,]/g, '');
  } else if ((match = value.match(brGroupedDecimal)) || (match = value.match(enGroupedDecimal))) {
    integerPart = match[1].replace(/[.,]/g, '');
    decimalPart = match[2];
  } else if ((match = value.match(plainDecimal))) {
    integerPart = match[1];
    decimalPart = match[2];
  } else {
    return null;
  }

  const cents = Number(integerPart) * 100 + Number(decimalPart.padEnd(2, '0') || '0');
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Compara valores persistidos em unidade monetária usando centavos exatos. */
export function matchesMoneySearch(
  query: string,
  ...amounts: Array<number | string | null | undefined>
): boolean {
  const searchedCents = parseMoneySearchToCents(query);
  if (searchedCents === null) return false;

  return amounts.some((amount) => {
    if (amount == null || !Number.isFinite(Number(amount))) return false;
    return Math.round(Math.abs(Number(amount)) * 100) === searchedCents;
  });
}
