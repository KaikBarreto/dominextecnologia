// Teste de ponta a ponta do pacote: banco e rotas fiscais são simulados, o
// resto (normalização, download, planilha, PDF, LEIA-ME e ZIP) roda de verdade
// e o ZIP gerado é aberto para conferir o que o contador vai receber.

import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FiscalExportInput } from './types';

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  /** Chamadas às rotas fiscais, para conferir o que foi pedido. */
  invocations: [] as Array<{ name: string; body: Row }>,
  cancelXmlSupported: true,
  goodsForbidden: false,
  /** Simula um servidor que recusa o filtro por campo de JSON dentro de `or`. */
  eventsJsonFilterRejected: false,
  /** Simula usuário sem leitura do cadastro de clientes (falha no embed). */
  customerEmbedDenied: false,
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (table: string) => {
    const filters: Array<(row: Row) => boolean> = [];
    let columns = '';
    let from = 0;
    let to = Number.POSITIVE_INFINITY;
    let usedOr = false;
    const run = (): { data: Row[] | null; error: { message: string } | null } => {
      if (table === 'nfse_events' && usedOr && db.eventsJsonFilterRejected) return { data: null, error: { message: 'PGRST100' } };
      if (table === 'nfse_emissions' && columns.includes('customer:customers') && db.customerEmbedDenied) {
        return { data: null, error: { message: 'permission denied' } };
      }
      let rows = (db.tables[table] ?? []).filter((row) => filters.every((filter) => filter(row)));
      rows = rows.slice(from, to === Number.POSITIVE_INFINITY ? undefined : to + 1);
      // O cadastro do cliente só vem quando a consulta pede o relacionamento.
      if (table === 'nfse_emissions' && !columns.includes('customer:customers')) {
        rows = rows.map(({ customer: _customer, ...rest }) => rest);
      }
      // Projeção dos campos de JSON que a consulta de eventos pede por alias.
      if (columns.includes('xml:payload->>xml')) {
        rows = rows.map((row) => {
          const payload = (row.payload ?? {}) as { xml?: string; response?: { xml?: string } };
          return { id: row.id, created_at: row.created_at, xml: payload.xml ?? null, response_xml: payload.response?.xml ?? null };
        });
      }
      return { data: rows, error: null };
    };
    const api = {
      select(value: string) {
        columns = value;
        return api;
      },
      eq(column: string, value: unknown) {
        filters.push((row) => row[column] === value);
        return api;
      },
      neq(column: string, value: unknown) {
        filters.push((row) => row[column] !== value);
        return api;
      },
      in(column: string, values: unknown[]) {
        filters.push((row) => values.includes(row[column]));
        return api;
      },
      // O filtro de período do PostgREST não é reproduzido aqui de propósito:
      // o recorte por dia civil no cliente precisa barrar o que vier a mais.
      or: () => {
        usedOr = true;
        return api;
      },
      order: () => api,
      range(start: number, end: number) {
        from = start;
        to = end;
        return api;
      },
      abortSignal: () => api,
      maybeSingle: async () => ({ data: run().data?.[0] ?? null, error: null }),
      then: (resolve: (value: { data: Row[] | null; error: { message: string } | null }) => unknown) =>
        Promise.resolve(run()).then(resolve),
    };
    return api;
  };

  const httpError = (status: number, error: string) => ({
    data: null,
    error: { context: new Response(JSON.stringify({ error }), { status }) },
  });

  return {
    supabase: {
      from: (table: string) => builder(table),
      functions: {
        invoke: async (name: string, options: { body: Row }) => {
          db.invocations.push({ name, body: options.body });
          if (name === 'nfse-danfse') return { data: { pdfBase64: btoa('%PDF-1.4 danfse') }, error: null };
          if (db.goodsForbidden) return httpError(403, 'forbidden');
          if (options.body.kind === 'cancel_xml' && !db.cancelXmlSupported) return httpError(400, 'invalid_action');
          return { data: { ok: true, url: `https://files.test/${options.body.documentId}/${options.body.kind}` }, error: null };
        },
      },
    },
  };
});

import { FiscalExportEmptyError, runFiscalExport } from './runFiscalExport';
import { fetchNfseEmissionXml } from './nfseXml';

const NFSE_XML = '<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="http://www.sped.fazenda.gov.br/nfse"><infNFSe Id="NFS1"/></NFSe>';
const NFSE_CANCEL_XML = '<evento xmlns="http://www.sped.fazenda.gov.br/nfse"><infEvento Id="EVT1"/></evento>';

function seed() {
  db.tables = {
    profiles: [{ user_id: 'u1', full_name: 'Ana Financeiro' }],
    nfe_documents: [
      {
        id: 'nfe-1', company_id: 'c1', fiscal_config_id: 'cfg', status: 'authorized', environment: 1, series: 1, number: 10,
        direction: 'saida', authorized_at: '2026-11-03T15:00:00Z', created_at: '2026-11-03T14:00:00Z',
        access_key: '3'.repeat(44), protocol: '1'.repeat(15), processed_xml_path: 'c1/55/nfe-1/a/processado.xml',
        danfe_pdf_path: 'c1/55/nfe-1/a/danfe.pdf',
        draft_payload: { party: { name: 'Cliente Um', document: '11222333000181' }, nature: 'Venda', items: [{ total: 100 }] },
      },
      {
        id: 'nfe-2', company_id: 'c1', fiscal_config_id: 'cfg', status: 'cancelled', environment: 1, series: 1, number: 11,
        direction: 'saida', authorized_at: '2026-11-04T15:00:00Z', created_at: '2026-11-04T14:00:00Z', cancelled_at: '2026-11-04T16:00:00Z',
        processed_xml_path: 'c1/55/nfe-2/a/processado.xml', danfe_pdf_path: 'c1/55/nfe-2/a/danfe.pdf',
        draft_payload: { party: { name: 'Cliente Dois' }, items: [{ total: 50 }] },
      },
      // Número 12 não existe: precisa aparecer como buraco no mapa de numeração.
      {
        id: 'nfe-3', company_id: 'c1', fiscal_config_id: 'cfg', status: 'uncertain', environment: 1, series: 1, number: 13,
        direction: 'saida', authorized_at: null, created_at: '2026-11-20T14:00:00Z', draft_payload: { items: [{ total: 70 }] },
      },
      // Fora do período (31/10 em Brasília): a consulta simulada devolve, o recorte barra.
      {
        id: 'nfe-old', company_id: 'c1', fiscal_config_id: 'cfg', status: 'authorized', environment: 1, series: 1, number: 9,
        direction: 'saida', authorized_at: '2026-10-31T20:00:00Z', created_at: '2026-10-31T19:00:00Z',
        processed_xml_path: 'c1/55/nfe-old/a/processado.xml', danfe_pdf_path: null, draft_payload: { items: [{ total: 1 }] },
      },
      // Outra empresa: nunca pode entrar.
      {
        id: 'nfe-alien', company_id: 'c2', fiscal_config_id: 'x', status: 'authorized', environment: 1, series: 1, number: 99,
        direction: 'saida', authorized_at: '2026-11-03T15:00:00Z', created_at: '2026-11-03T14:00:00Z',
        processed_xml_path: 'c2/55/nfe-alien/a/processado.xml', draft_payload: { items: [{ total: 999 }] },
      },
    ],
    nfce_documents: [],
    nfse_emissions: [
      {
        id: 'nfse-1', company_id: 'c1', fiscal_config_id: 'cfg', status: 'autorizada', fiscal_ambiente: 'producao',
        numero_nfse: '5', data_competencia: '2026-11-01', created_at: '2026-11-10T10:00:00Z', chave_acesso: '4'.repeat(50),
        valor_servico: 300, valor_iss: 15, customer: { name: 'Tomador Um', document: '99888777000166' },
        descricao_servico: 'Manutenção preventiva', xml_autorizado: null, xml_cancelamento: null,
      },
      {
        id: 'nfse-2', company_id: 'c1', fiscal_config_id: 'cfg', status: 'cancelada', fiscal_ambiente: 'producao',
        numero_nfse: '6', data_competencia: '2026-11-01', created_at: '2026-11-11T10:00:00Z',
        valor_servico: 80, customer: null, tomador_avulso: { nome: 'Avulso' }, xml_autorizado: NFSE_XML, xml_cancelamento: null,
      },
    ],
    nfse_events: [
      { id: 'ev-1', nfse_emission_id: 'nfse-1', company_id: 'c1', event_type: 'emitida', created_at: '2026-11-10T10:00:01Z', payload: { xml: NFSE_XML } },
      { id: 'ev-2', nfse_emission_id: 'nfse-2', company_id: 'c1', event_type: 'cancelamento_solicitado', created_at: '2026-11-12T10:00:00Z', payload: { response: { xml: NFSE_CANCEL_XML } } },
    ],
    inbound_nfe: [
      {
        id: 'in-1', company_id: 'c1', fiscal_config_id: 'cfg', chave: '5'.repeat(44), numero: 777, serie: 2,
        data_emissao: '2026-11-15T12:00:00Z', created_at: '2026-11-16T00:00:00Z', emitente_nome: 'Fornecedor / Matriz',
        emitente_cnpj: '55444333000122', valor: 40, situacao_sefaz: 'autorizada', resumo: false, xml_content: '<nfeProc><NFe/></nfeProc>',
      },
      {
        id: 'in-2', company_id: 'c1', fiscal_config_id: 'cfg', chave: '6'.repeat(44), numero: 778, serie: 2,
        data_emissao: '2026-11-16T12:00:00Z', created_at: '2026-11-17T00:00:00Z', emitente_nome: 'Outro Fornecedor',
        valor: 60, situacao_sefaz: 'autorizada', resumo: true, xml_content: null,
      },
    ],
    inbound_nfse: [],
  };
  db.invocations = [];
  db.cancelXmlSupported = true;
  db.goodsForbidden = false;
  db.eventsJsonFilterRejected = false;
  db.customerEmbedDenied = false;
}

const input = (partial: Partial<FiscalExportInput> = {}): FiscalExportInput => ({
  company_id: 'c1',
  fiscal_config_id: null,
  start_date: '2026-11-01',
  end_date: '2026-11-30',
  time_zone: 'America/Sao_Paulo',
  kinds: ['nfe', 'nfce', 'nfse', 'inbound_nfe', 'inbound_nfse'],
  include_saida: true,
  include_entrada: true,
  include_autorizadas: true,
  include_canceladas: true,
  include_rejeitadas: false,
  environment: 'producao',
  include_xml: true,
  include_goods_pdf: true,
  include_nfse_pdf: true,
  include_excel: true,
  include_pdf_summary: true,
  ...partial,
});

const options = () => ({
  userId: 'u1',
  userFallbackName: 'fallback@example.com',
  company: { name: 'empresa exemplo ltda', cnpj: '11222333000181', emitter_label: null },
  emitterLabels: { cfg: 'Matriz' },
  multiEmitter: false,
  signal: new AbortController().signal,
  onProgress: vi.fn(),
});

async function unzip(blob: Blob) {
  // jsdom não implementa Blob.arrayBuffer; o JSZip lê o Blob via FileReader.
  const zip = await JSZip.loadAsync(blob);
  const names = Object.keys(zip.files).filter((name) => !zip.files[name].dir).sort();
  return { zip, names };
}

describe('runFiscalExport', () => {
  beforeEach(() => {
    seed();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/pdf')) return new Response(new TextEncoder().encode('%PDF-1.4 danfe'));
        if (url.endsWith('/cancel_xml')) return new Response('<procEventoNFe><evento/></procEventoNFe>');
        return new Response('<nfeProc><NFe/></nfeProc>');
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('monta o pacote completo com XML, cancelamento, PDF, relação e LEIA-ME', async () => {
    const result = await runFiscalExport(input(), options());
    const { zip, names } = await unzip(result.blob);

    expect(result.filename).toBe('Exportação Contábil - Empresa Exemplo LTDA - Novembro de 2026.zip');
    expect(names).toEqual(
      [
        'LEIA-ME.txt',
        'NF-e/Saída/PDF/NF-e 10 - série 1.pdf',
        'NF-e/Saída/XML/Canceladas/NF-e 11 - série 1 - evento de cancelamento.xml',
        'NF-e/Saída/XML/Canceladas/NF-e 11 - série 1.xml',
        'NF-e/Saída/XML/NF-e 10 - série 1.xml',
        'NFS-e/PDF/NFS-e 5.pdf',
        'NFS-e/XML/Canceladas/NFS-e 6 - evento de cancelamento.xml',
        'NFS-e/XML/Canceladas/NFS-e 6.xml',
        'NFS-e/XML/NFS-e 5.xml',
        'Recebidas/NF-e/XML/NF-e 777 - série 2 - Fornecedor - Matriz.xml',
        'Relacao-Documentos-Fiscais.pdf',
        'Relacao-Documentos-Fiscais.xlsx',
      ].sort(),
    );

    // XML da NFS-e veio do histórico de eventos (a coluna da nota estava vazia).
    expect(await zip.file('NFS-e/XML/NFS-e 5.xml')!.async('string')).toBe(NFSE_XML);
    expect(await zip.file('NFS-e/XML/Canceladas/NFS-e 6 - evento de cancelamento.xml')!.async('string')).toBe(NFSE_CANCEL_XML);

    expect(result.stats).toMatchObject({
      total_documents: 6,
      by_kind: { nfe: 2, nfce: 0, nfse: 2, inbound_nfe: 2, inbound_nfse: 0 },
      xml_files: 5,
      cancel_xml_files: 2,
      pdf_files: 2,
      missing: 1,
      pending_skipped: 1,
    });

    const readme = await zip.file('LEIA-ME.txt')!.async('string');
    expect(readme).toContain('NF-e, série 1, de 10 a 13: 1 número(s) sem registro: 12');
    expect(readme).toContain('DOCUMENTOS AINDA EM PROCESSAMENTO');
    expect(readme).toContain('NF-e recebida 778');
    expect(readme).toContain('Gerado por Ana Financeiro');
    // Nenhum dado de outra empresa nem de fora do período.
    expect(readme).not.toContain('99');
    expect(names.join('\n')).not.toContain('NF-e 9 ');
  });

  it('planilha traz uma aba por tipo, o mapa de numeração e as pendências', async () => {
    const result = await runFiscalExport(input(), options());
    const { zip } = await unzip(result.blob);
    const workbook = XLSX.read(await zip.file('Relacao-Documentos-Fiscais.xlsx')!.async('uint8array'), { type: 'array' });

    expect(workbook.SheetNames).toEqual(['Resumo', 'NF-e', 'NFS-e', 'NF-e recebidas', 'Mapa de numeração', 'Pendências']);

    const nfe = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets['NF-e']);
    expect(nfe).toHaveLength(2);
    expect(nfe[0]).toMatchObject({ Número: '10', Situação: 'Autorizada', Valor: 100, XML: 'Incluído', PDF: 'Incluído' });
    expect(nfe[1]).toMatchObject({ Número: '11', Situação: 'Cancelada', XML: 'Incluído' });

    const mapa = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets['Mapa de numeração']);
    expect(mapa.map((row) => [row['Número'], row['Situação']])).toEqual([
      [10, 'Autorizada'],
      [11, 'Cancelada'],
      [12, 'SEM REGISTRO, verificar'],
      [13, 'Em processamento'],
    ]);

    const resumo = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets['Resumo'], { header: 1 });
    const nfeLine = resumo.find((row) => Array.isArray(row) && row[0] === 'NF-e');
    // Valor com efeito fiscal é só o das autorizadas; a cancelada fica em coluna própria.
    expect(nfeLine).toEqual(['NF-e', 1, 1, 0, 100, 50]);
  });

  it('respeita os filtros: só autorizadas, só NFS-e, sem PDF', async () => {
    const result = await runFiscalExport(
      input({ kinds: ['nfse'], include_canceladas: false, include_nfse_pdf: false, include_pdf_summary: false }),
      options(),
    );
    const { names } = await unzip(result.blob);
    expect(names).toEqual(['LEIA-ME.txt', 'NFS-e/XML/NFS-e 5.xml', 'Relacao-Documentos-Fiscais.xlsx']);
    expect(db.invocations).toHaveLength(0);
  });

  it('servidor que ainda não entrega o XML de cancelamento não quebra o pacote', async () => {
    db.cancelXmlSupported = false;
    const result = await runFiscalExport(input({ kinds: ['nfe'] }), options());
    const { zip, names } = await unzip(result.blob);
    expect(names).toContain('NF-e/Saída/XML/Canceladas/NF-e 11 - série 1.xml');
    expect(names.some((name) => name.includes('evento de cancelamento'))).toBe(false);
    expect(await zip.file('LEIA-ME.txt')!.async('string')).toContain('XML do cancelamento');
  });

  it('usuário sem acesso aos arquivos recebe a relação com as pendências, não um erro', async () => {
    db.goodsForbidden = true;
    const result = await runFiscalExport(input({ kinds: ['nfe'] }), options());
    const { names } = await unzip(result.blob);
    expect(names.filter((name) => name.endsWith('.xml'))).toEqual([]);
    expect(result.stats.missing).toBeGreaterThan(0);
  });

  it('XML da NFS-e não se perde quando o servidor recusa o filtro por campo de JSON', async () => {
    db.eventsJsonFilterRejected = true;
    const result = await runFiscalExport(input({ kinds: ['nfse'], include_nfse_pdf: false }), options());
    const { zip, names } = await unzip(result.blob);
    expect(names).toContain('NFS-e/XML/NFS-e 5.xml');
    expect(await zip.file('NFS-e/XML/NFS-e 5.xml')!.async('string')).toBe(NFSE_XML);
    expect(result.stats.missing).toBe(0);
  });

  it('usuário sem leitura do cadastro de clientes ainda exporta as NFS-e', async () => {
    db.customerEmbedDenied = true;
    const result = await runFiscalExport(input({ kinds: ['nfse'], include_nfse_pdf: false }), options());
    const { zip, names } = await unzip(result.blob);
    expect(names).toContain('NFS-e/XML/NFS-e 5.xml');
    const workbook = XLSX.read(await zip.file('Relacao-Documentos-Fiscais.xlsx')!.async('uint8array'), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets['NFS-e']);
    // O tomador avulso continua identificado; o cadastrado fica em branco, sem inventar nome.
    expect(rows.map((row) => row['Tomador'] ?? '')).toEqual(['', 'Avulso']);
  });

  it('sem documento nos filtros avisa em vez de baixar pacote vazio', async () => {
    await expect(runFiscalExport(input({ kinds: ['nfce'] }), options())).rejects.toBeInstanceOf(FiscalExportEmptyError);
  });

  it('cancelar interrompe sem gerar arquivo', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(runFiscalExport(input(), { ...options(), signal: controller.signal })).rejects.toThrow('Exportação cancelada');
  });
});

describe('XML de uma NFS-e (botão Baixar XML da nota)', () => {
  beforeEach(seed);

  it('nota antiga, sem o XML guardado nela, é atendida pelo histórico', async () => {
    expect(await fetchNfseEmissionXml('nfse-1')).toEqual({ xml: NFSE_XML, cancel: null });
  });

  it('usa o XML guardado na nota e completa o cancelamento pelo histórico', async () => {
    expect(await fetchNfseEmissionXml('nfse-2')).toEqual({ xml: NFSE_XML, cancel: NFSE_CANCEL_XML });
  });

  it('sem documento em lugar nenhum devolve vazio, para a tela avisar', async () => {
    db.tables.nfse_events = [];
    expect(await fetchNfseEmissionXml('nfse-1')).toEqual({ xml: null, cancel: null });
  });
});
