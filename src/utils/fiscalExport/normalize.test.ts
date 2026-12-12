import { describe, expect, it } from 'vitest';
import {
  civilDay,
  classifyNfseXml,
  countDocuments,
  documentBaseName,
  documentFolder,
  goodsDocStatus,
  inboundNfseDocStatus,
  isInPeriod,
  nfseDocStatus,
  normalizeGoodsRow,
  normalizeInboundNfeRow,
  normalizeNfseRow,
  selectForPackage,
  uniquePath,
  utcWindow,
} from './normalize';
import type { FiscalExportDocument, FiscalExportInput } from './types';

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
  include_nfse_pdf: false,
  include_excel: true,
  include_pdf_summary: true,
  ...partial,
});

const doc = (partial: Partial<FiscalExportDocument>): FiscalExportDocument => ({
  id: 'abcdef123456',
  kind: 'nfe',
  status: 'autorizada',
  direction: 'saida',
  fiscal_config_id: null,
  environment: 'producao',
  number: '15',
  series: '1',
  access_key: null,
  protocol: null,
  date: '2026-11-10',
  cancelled_at: null,
  party_name: 'Cliente Exemplo Ltda',
  party_document: '11222333000181',
  description: null,
  total: 100,
  iss: null,
  retentions: null,
  error_message: null,
  inline_xml: null,
  inline_cancel_xml: null,
  has_stored_xml: true,
  has_stored_pdf: true,
  summary_only: false,
  ...partial,
});

describe('situação normalizada', () => {
  it('cancelamento ainda não confirmado continua valendo como autorizada', () => {
    expect(goodsDocStatus('cancellation_pending', null)).toBe('autorizada');
    expect(nfseDocStatus('cancelamento_pendente')).toBe('autorizada');
  });

  it('rascunho fica fora do acervo e envio sem resposta fica pendente', () => {
    expect(goodsDocStatus('draft', null)).toBeNull();
    expect(nfseDocStatus('rascunho')).toBeNull();
    expect(goodsDocStatus('uncertain', null)).toBe('pendente');
    expect(nfseDocStatus('confirmacao_pendente')).toBe('pendente');
    // Legado: nunca terminal, então não pode ser exportado como rejeitada.
    expect(nfseDocStatus('falhou')).toBe('pendente');
  });

  it('denegada pela SEFAZ não é documento autorizado', () => {
    expect(goodsDocStatus('authorized', 'denegada')).toBe('rejeitada');
  });

  it('NFS-e recebida substituída sai junto das canceladas', () => {
    expect(inboundNfseDocStatus('substituida')).toBe('cancelada');
    expect(inboundNfseDocStatus('autorizada')).toBe('autorizada');
  });
});

describe('recorte por dia civil no fuso da empresa', () => {
  it('nota emitida às 23h30 de Brasília pertence ao dia local, não ao dia UTC', () => {
    // 2026-12-01T02:30Z = 30/11 23:30 em São Paulo.
    expect(civilDay('2026-12-01T02:30:00Z', 'America/Sao_Paulo')).toBe('2026-11-30');
    expect(isInPeriod('2026-11-30', input())).toBe(true);
  });

  it('competência (data pura) não sofre conversão de fuso', () => {
    expect(civilDay('2026-11-01', 'America/Sao_Paulo')).toBe('2026-11-01');
  });

  it('primeiro e último dia do período são inclusivos', () => {
    expect(isInPeriod('2026-11-01', input())).toBe(true);
    expect(isInPeriod('2026-11-30', input())).toBe(true);
    expect(isInPeriod('2026-10-31', input())).toBe(false);
    expect(isInPeriod('2026-12-01', input())).toBe(false);
  });

  it('janela da consulta cobre com folga os dois extremos', () => {
    expect(utcWindow(input())).toEqual({ from: '2026-10-31T00:00:00.000Z', to: '2026-12-02T00:00:00.000Z' });
  });
});

describe('linhas do banco', () => {
  it('NF-e usa a data de autorização e soma os itens como a listagem', () => {
    const normalized = normalizeGoodsRow(
      {
        id: 'n1',
        status: 'authorized',
        environment: 1,
        series: 1,
        number: 42,
        direction: 'entrada',
        authorized_at: '2026-11-05T14:00:00Z',
        created_at: '2026-10-28T10:00:00Z',
        processed_xml_path: 'c1/55/n1/artifacts/x/processado.xml',
        danfe_pdf_path: null,
        draft_payload: { party: { name: 'Fornecedor', document: '123' }, nature: 'Compra', items: [{ total: 10.5 }, { total: 4.5 }] },
      },
      55,
      'America/Sao_Paulo',
    );
    expect(normalized).toMatchObject({
      kind: 'nfe',
      direction: 'entrada',
      date: '2026-11-05',
      total: 15,
      number: '42',
      series: '1',
      environment: 'producao',
      has_stored_xml: true,
      has_stored_pdf: false,
    });
  });

  it('NFC-e é sempre saída, mesmo sem coluna de operação', () => {
    const normalized = normalizeGoodsRow(
      { id: 'c1', status: 'cancelled', environment: 2, series: 3, number: 9, created_at: '2026-11-05T14:00:00Z', draft_payload: {} },
      65,
      null,
    );
    expect(normalized).toMatchObject({ kind: 'nfce', direction: 'saida', status: 'cancelada', environment: 'homologacao' });
  });

  it('NFS-e usa a competência e o tomador avulso quando não há cadastro', () => {
    const normalized = normalizeNfseRow(
      {
        id: 's1',
        status: 'autorizada',
        data_competencia: '2026-11-01',
        created_at: '2026-12-02T10:00:00Z',
        numero_nfse: '7',
        valor_servico: '250.00',
        valor_iss: 12.5,
        valor_pis: 1,
        valor_cofins: 2,
        tomador_avulso: { nome: 'Maria Avulsa', documento: '12345678901' },
        customer: null,
      },
      'America/Sao_Paulo',
    );
    expect(normalized).toMatchObject({
      date: '2026-11-01',
      party_name: 'Maria Avulsa',
      total: 250,
      iss: 12.5,
      retentions: 3,
    });
  });

  it('recebida só com resumo é marcada para o contador saber por que não há XML', () => {
    const normalized = normalizeInboundNfeRow(
      { id: 'r1', chave: '1'.repeat(44), data_emissao: '2026-11-10T12:00:00Z', resumo: true, xml_content: null, valor: 10 },
      null,
    );
    expect(normalized).toMatchObject({ summary_only: true, inline_xml: null, status: 'autorizada', direction: 'entrada' });
  });
});

describe('filtros do modal', () => {
  const docs = [
    doc({ id: 'a', status: 'autorizada', direction: 'saida' }),
    doc({ id: 'b', status: 'cancelada', direction: 'entrada' }),
    doc({ id: 'c', status: 'rejeitada' }),
    doc({ id: 'd', status: 'pendente' }),
    doc({ id: 'e', kind: 'nfce', status: 'autorizada' }),
  ];

  it('nota em processamento nunca entra no pacote', () => {
    const selected = selectForPackage(docs, input({ include_rejeitadas: true }));
    expect(selected.map((entry) => entry.id)).toEqual(['a', 'b', 'c', 'e']);
  });

  it('operação filtra só a NF-e; NFC-e não é afetada', () => {
    const selected = selectForPackage(docs, input({ include_entrada: false, include_saida: false }));
    expect(selected.map((entry) => entry.id)).toEqual(['e']);
  });

  it('contagem separa situações e avisa as pendentes', () => {
    const counts = countDocuments(docs, input({ include_entrada: false }));
    expect(counts.nfe).toEqual({ autorizadas: 1, canceladas: 0, rejeitadas: 1, pendentes: 1 });
    expect(counts.nfce.autorizadas).toBe(1);
  });
});

describe('XML da NFS-e no histórico', () => {
  it('distingue a nota do evento de cancelamento pelo conteúdo', () => {
    expect(classifyNfseXml('<?xml version="1.0"?><NFSe xmlns="x"><infNFSe Id="NFS1"/></NFSe>')).toBe('nfse');
    expect(classifyNfseXml('<evento xmlns="x"><infEvento Id="EVT1"/></evento>')).toBe('evento');
    expect(classifyNfseXml('{"erro":"x"}')).toBeNull();
    expect(classifyNfseXml(null)).toBeNull();
  });
});

describe('organização do ZIP', () => {
  it('separa operação, tipo de arquivo e canceladas; mês só quando o período cruza meses', () => {
    expect(documentFolder(doc({}), false, 'xml')).toBe('NF-e/Saída/XML');
    expect(documentFolder(doc({ status: 'cancelada', direction: 'entrada' }), true, 'xml')).toBe('2026-11/NF-e/Entrada/XML/Canceladas');
    expect(documentFolder(doc({ kind: 'nfse' }), false, 'pdf')).toBe('NFS-e/PDF');
    expect(documentFolder(doc({ kind: 'inbound_nfse' }), false, 'xml')).toBe('Recebidas/NFS-e/XML');
  });

  it('nome do arquivo não leva caractere proibido e desempata recebidas pelo emitente', () => {
    expect(documentBaseName(doc({}))).toBe('NF-e 15 - série 1');
    expect(documentBaseName(doc({ kind: 'inbound_nfe', party_name: 'ACME / Filial: "Sul"' }))).toBe('NF-e 15 - série 1 - ACME - Filial- -Sul-');
    expect(documentBaseName(doc({ kind: 'nfse', number: null }))).toBe('NFS-e sem-numero-abcdef');
  });

  it('dois documentos com o mesmo nome não se sobrescrevem', () => {
    const used = new Set<string>();
    expect(uniquePath(used, 'NF-e/Saída/XML', 'NF-e 1 - série 1', 'xml')).toBe('NF-e/Saída/XML/NF-e 1 - série 1.xml');
    expect(uniquePath(used, 'NF-e/Saída/XML', 'NF-e 1 - série 1', 'xml')).toBe('NF-e/Saída/XML/NF-e 1 - série 1 (2).xml');
  });
});
