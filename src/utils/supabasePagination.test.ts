import { describe, expect, it, vi } from 'vitest';
import { fetchAllPaginated } from './supabasePagination';

interface Row { id: string; transaction_date: string; amount: number }

/**
 * Simula o que o PostgREST faz com os filtros que o helper monta: ordenação,
 * limite, `lte`, o `or` do cursor e `range`. As linhas ficam embaralhadas de
 * propósito, como numa tabela sem ordem física garantida.
 */
function fakeTable(rows: Row[], opts: { failOnCursor?: boolean } = {}) {
  const requests: string[] = [];
  const builder = () => {
    let result = [...rows];
    const orders: Array<{ column: keyof Row; ascending: boolean }> = [];
    let limit: number | null = null;
    let range: [number, number] | null = null;
    let failed = false;
    const log: string[] = [];
    const query = {
      order(column: keyof Row, { ascending }: { ascending: boolean }) {
        orders.push({ column, ascending });
        log.push(`order:${String(column)}`);
        return query;
      },
      limit(n: number) { limit = n; log.push(`limit:${n}`); return query; },
      range(from: number, to: number) { range = [from, to]; log.push(`range:${from}-${to}`); return query; },
      lte(column: keyof Row, value: string) {
        result = result.filter((r) => String(r[column]) <= value);
        log.push(`lte:${value}`);
        return query;
      },
      or(expression: string) {
        const match = /^transaction_date\.lt\.([^,]+),and\(transaction_date\.eq\.([^,]+),id\.lt\.([^)]+)\)$/.exec(expression);
        if (!match) throw new Error(`or inesperado: ${expression}`);
        if (opts.failOnCursor) failed = true;
        const [, lt, eq, idLt] = match;
        result = result.filter((r) => r.transaction_date < lt || (r.transaction_date === eq && r.id < idLt));
        log.push(`or:${eq}/${idLt}`);
        return query;
      },
      then(resolve: (value: { data: Row[] | null; error: Error | null }) => void) {
        requests.push(log.join(' '));
        if (failed) return resolve({ data: null, error: new Error('cursor recusado') });
        const sorted = [...result].sort((a, b) => {
          for (const { column, ascending } of orders) {
            const cmp = String(a[column]).localeCompare(String(b[column]));
            if (cmp !== 0) return ascending ? cmp : -cmp;
          }
          return 0;
        });
        const page = range ? sorted.slice(range[0], range[1] + 1) : sorted.slice(0, limit ?? sorted.length);
        return resolve({ data: page, error: null });
      },
    };
    return query;
  };
  return { builder, requests };
}

// 11 linhas, 7 delas no mesmo dia: com página de 3, o empate de data cruza
// várias viradas de página.
const rows: Row[] = [
  { id: 'c', transaction_date: '2026-11-10', amount: 1 },
  { id: 'k', transaction_date: '2026-11-12', amount: 2 },
  { id: 'a', transaction_date: '2026-11-10', amount: 3 },
  { id: 'g', transaction_date: '2026-11-10', amount: 4 },
  { id: 'b', transaction_date: '2026-11-09', amount: 5 },
  { id: 'e', transaction_date: '2026-11-10', amount: 6 },
  { id: 'j', transaction_date: '2026-11-11', amount: 7 },
  { id: 'd', transaction_date: '2026-11-10', amount: 8 },
  { id: 'f', transaction_date: '2026-11-10', amount: 9 },
  { id: 'h', transaction_date: '2026-11-10', amount: 10 },
  { id: 'i', transaction_date: '2026-11-08', amount: 11 },
];
const expectedOrder = ['k', 'j', 'h', 'g', 'f', 'e', 'd', 'c', 'a', 'b', 'i'];

describe('fetchAllPaginated', () => {
  it('por cursor devolve cada linha uma única vez, mesmo com empate de data entre páginas', async () => {
    const table = fakeTable(rows);
    const result = await fetchAllPaginated<Row>(table.builder, 3, { keysetDateColumn: 'transaction_date' });

    expect(result.map((r) => r.id)).toEqual(expectedOrder);
    expect(new Set(result.map((r) => r.id)).size).toBe(rows.length);
    // 11 linhas em páginas de 3: três cheias e a última com 2.
    expect(table.requests).toHaveLength(4);
    expect(table.requests[0]).not.toContain('or:');
    expect(table.requests[1]).toContain('lte:2026-11-10');
    expect(table.requests[1]).toContain('or:2026-11-10/h');
  });

  it('por cursor faz uma consulta a mais quando o total é múltiplo exato da página', async () => {
    const table = fakeTable(rows.slice(0, 9));
    const result = await fetchAllPaginated<Row>(table.builder, 3, { keysetDateColumn: 'transaction_date' });

    expect(result).toHaveLength(9);
    expect(table.requests).toHaveLength(4);
  });

  it('volta para OFFSET com a mesma ordem quando o cursor falha, sem perder linhas', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const table = fakeTable(rows, { failOnCursor: true });
    const result = await fetchAllPaginated<Row>(table.builder, 3, { keysetDateColumn: 'transaction_date' });

    expect(result.map((r) => r.id)).toEqual(expectedOrder);
    expect(table.requests.some((r) => r.includes('range:0-2'))).toBe(true);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('sem a opção de cursor mantém a paginação por OFFSET do chamador', async () => {
    const table = fakeTable(rows);
    const result = await fetchAllPaginated<Row>(() => table.builder().order('id', { ascending: true }), 4);

    expect(result.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k']);
    expect(table.requests).toEqual([
      'order:id range:0-3',
      'order:id range:4-7',
      'order:id range:8-11',
    ]);
  });
});
