/**
 * Helper para buscar TODOS os registros de uma query Supabase, contornando
 * o limite padrão de 1000 linhas. Essencial para preservar o histórico completo
 * de OSs, equipamentos, financeiro etc. à medida que o cliente cresce.
 *
 * Uso:
 *   const data = await fetchAllPaginated(() => supabase
 *     .from('financial_transactions')
 *     .select('*')
 *     .order('transaction_date', { ascending: false })
 *   );
 */
export interface FetchAllPaginatedOptions {
  /**
   * Percorre o resultado por cursor (data + id), em vez de OFFSET.
   *
   * Com OFFSET, o banco reavalia todas as linhas a cada página: o custo da
   * página cresce com o total da empresa e o custo de carregar tudo cresce ao
   * quadrado. Por cursor, cada página lê só as próprias 1000 linhas a partir
   * de um índice (empresa, data, id).
   *
   * A ordem passa a ser determinística (`data DESC, id DESC`). Com OFFSET e
   * ordenação só por data, duas linhas do mesmo dia podiam trocar de posição
   * entre uma página e outra, repetindo uma linha e pulando outra.
   *
   * O `queryBuilder` NÃO deve aplicar `.order()`: a ordenação é do helper. A
   * coluna de data precisa ser NOT NULL e vir no `select`, junto com `id`.
   */
  keysetDateColumn?: string;
}

// O builder do PostgREST é encadeável e tipado por quem chama; aqui ele só é
// repassado, então um tipo estrutural não agregaria segurança.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ChainableQuery = any;
type QueryBuilderFactory = () => ChainableQuery;

interface KeysetRow {
  id?: string | null;
  [column: string]: unknown;
}

async function fetchAllByOffset<T>(queryBuilder: QueryBuilderFactory, pageSize: number): Promise<T[]> {
  let all: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await queryBuilder().range(from, from + pageSize - 1);
    if (error) throw error;
    const rows = (data || []) as T[];
    all = all.concat(rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

const ordered = (query: ChainableQuery, dateColumn: string): ChainableQuery => query
  .order(dateColumn, { ascending: false })
  .order('id', { ascending: false });

async function fetchAllByKeyset<T>(queryBuilder: QueryBuilderFactory, pageSize: number, dateColumn: string): Promise<T[]> {
  let all: T[] = [];
  let cursor: { date: string; id: string } | null = null;
  while (true) {
    let query = ordered(queryBuilder(), dateColumn).limit(pageSize);
    if (cursor) {
      // `data <= cursor` é redundante com o `or`, mas é o que deixa o banco
      // começar a leitura do índice já na data do cursor.
      query = query
        .lte(dateColumn, cursor.date)
        .or(`${dateColumn}.lt.${cursor.date},and(${dateColumn}.eq.${cursor.date},id.lt.${cursor.id})`);
    }
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data || []) as T[];
    all = all.concat(rows);
    if (rows.length < pageSize) break;

    const last = rows[rows.length - 1] as KeysetRow;
    const date = last[dateColumn];
    const id = last.id;
    if (typeof date !== 'string' || !date || typeof id !== 'string' || !id) {
      throw new Error(`Paginação por cursor exige "${dateColumn}" e "id" em cada linha.`);
    }
    if (cursor && cursor.date === date && cursor.id === id) {
      throw new Error('Paginação por cursor não avançou.');
    }
    cursor = { date, id };
  }
  return all;
}

export async function fetchAllPaginated<T = any>(
  queryBuilder: QueryBuilderFactory,
  pageSize = 1000,
  options: FetchAllPaginatedOptions = {},
): Promise<T[]> {
  const dateColumn = options.keysetDateColumn;
  if (!dateColumn) return fetchAllByOffset<T>(queryBuilder, pageSize);

  try {
    return await fetchAllByKeyset<T>(queryBuilder, pageSize, dateColumn);
  } catch (error) {
    // O cursor é só uma forma mais barata de ler o mesmo conjunto. Se ele
    // falhar, a tela não pode ficar sem dados: volta ao OFFSET, com a mesma
    // ordem determinística.
    console.warn('[fetchAllPaginated] cursor falhou, usando OFFSET', error);
    return fetchAllByOffset<T>(() => ordered(queryBuilder(), dateColumn), pageSize);
  }
}
