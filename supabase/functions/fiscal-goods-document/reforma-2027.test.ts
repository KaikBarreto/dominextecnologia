// Reforma Tributária na nota de MERCADORIA (NF-e 55 e NFC-e 65) da Dominex.
//
// Rodar: deno test --allow-all --no-check supabase/functions/fiscal-goods-document/reforma-2027.test.ts
//
// O que precisa ficar de pé:
//   - nota datada de 2026 sai IDÊNTICA à de antes (a recuperação de rascunho compara hash);
//   - venda de 2027 do Lucro Presumido/Real leva IBS/CBS cheios (000/000001) e PIS/Cofins em CST 08;
//   - Simples: padrão dentro do DAS (sem grupo); com a alíquota do DAS, grupo próprio do
//     Simples; com a opção pelo regime regular, grupo cheio + tpRegimeIBSCBS + cAtivSN;
//   - total da nota = soma dos itens.
import { assert, assertEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const originalServe = Deno.serve;
(Deno as unknown as { serve: unknown }).serve = () => ({});
const edge = await import('./index.ts');
(Deno as unknown as { serve: unknown }).serve = originalServe;

const EMPRESA = { document: '00000000000191', state: 'RJ', name: 'EMPRESA FICTICIA LTDA' };
const D2026 = '2026-12-20T15:00:00.000Z';
const D2027 = '2027-01-10T15:00:00.000Z';

function rascunho(over: Record<string, unknown> = {}, item: Record<string, unknown> = {}) {
  return edge.normalizeDraft({
    model: 55, direction: 'saida', sourceType: 'manual', stockId: '11111111-1111-4111-8111-111111111111',
    nature: 'VENDA DE MERCADORIA', freightMode: 9, notes: '',
    party: {
      name: 'Destinatário fictício', document: '00000000000272', address: 'Rua fictícia', addressNumber: '100',
      neighborhood: 'Centro', city: 'Cidade fictícia', state: 'RJ', zipCode: '20000000', municipalityCode: '3304557',
    },
    items: [
      { description: 'Peça A', quantity: 2, unitPrice: 1000, discount: 0, unit: 'UN', taxUnit: 'UN', ncm: '84159090', origin: '0', cfopExitInternal: '5102', cfopEntryInternal: '1102', icmsCode: '00', icmsRate: 20, pisCst: '01', pisRate: 1.65, cofinsCst: '01', cofinsRate: 7.6, ...item },
      { description: 'Peça B', quantity: 1, unitPrice: 501, discount: 0, unit: 'UN', taxUnit: 'UN', ncm: '84159090', origin: '0', cfopExitInternal: '5102', cfopEntryInternal: '1102', icmsCode: '00', icmsRate: 20, pisCst: '01', pisRate: 1.65, cofinsCst: '01', cofinsRate: 7.6, ...item },
    ],
    payments: [{ method: '01', amount: 2501, change: 0 }],
    ...over,
  });
}

const fiscal = (regime: string, over: Record<string, unknown> = {}) => ({ fiscal_ambiente: 'homologacao', regime_tributario: regime, ...over });
const SIMPLES_ITEM = { icmsCode: '102', icmsRate: 0, pisCst: '49', pisRate: 0, cofinsCst: '49', cofinsRate: 0 };
const montar = (regime: string, data: string, over: Record<string, unknown> = {}, draft = rascunho(regime === 'simples_nacional' || regime === 'mei' ? {} : {}, regime === 'simples_nacional' || regime === 'mei' ? SIMPLES_ITEM : {})) =>
  edge.buildMotorDocument(draft, EMPRESA, fiscal(regime, over), 1, 10, data);

Deno.test('2026: Lucro Real sai sem IBS/CBS e com PIS/Cofins tributados, como antes', () => {
  const doc = montar('lucro_real', D2026);
  for (const item of doc.payload.itens) {
    assert(!('ibscbs' in item.tributos));
    assert(!('codigoAtividadeSimples' in item));
    assertEquals(item.tributos.pis.cst, '01');
  }
  assert(!('baseCalculoIbsCbs' in doc.payload.total));
  assert(!('tipoRegimeIbsCbs' in doc.payload));
  assertEquals(doc.payload.total.valorPis, 41.27);
});

Deno.test('2027: Lucro Real e Presumido levam IBS/CBS cheios e o total é a soma dos itens', () => {
  for (const regime of ['lucro_real', 'lucro_presumido']) {
    const doc = montar(regime, D2027);
    const [a, b] = doc.payload.itens.map((i: any) => i.tributos.ibscbs);
    assertEquals(a, {
      cst: '000', classificacao: '000001', baseCalculo: 2000,
      uf: { aliquota: 0.05, valor: 1 }, municipio: { aliquota: 0.05, valor: 1 },
      cbs: { aliquota: 10.5, valor: 210 }, valorIbs: 2,
    });
    // 501 × 10,5% = 52,605: o arredondamento por item é o mesmo do EcoSistema (toFixed), 52,60.
    assertEquals(b.cbs, { aliquota: 10.5, valor: 52.6 });
    assertEquals(b.uf.valor, 0.25);
    const total = doc.payload.total as Record<string, number>;
    assertEquals(total.baseCalculoIbsCbs, 2501);
    assertEquals(total.valorCbs, 262.6);
    assertEquals(total.valorIbsUF, 1.25);
    assertEquals(total.valorIbsMunicipio, 1.25);
    assertEquals(total.valorIbs, 2.5);
    assert(!('valorCbsSimples' in total));
    assert(!('tipoRegimeIbsCbs' in doc.payload));
    assert(!('codigoAtividadeSimples' in doc.payload.itens[0]));
    // IBS e CBS não entram no total da nota.
    assertEquals(total.valorNfe, 2501);
  }
});

Deno.test('2027: PIS e Cofins tributados viram CST 08 sem valor na venda do regime normal', () => {
  const doc = montar('lucro_presumido', D2027);
  for (const item of doc.payload.itens) {
    assertEquals(item.tributos.pis, { cst: '08' });
    assertEquals(item.tributos.cofins, { cst: '08' });
  }
  assertEquals(doc.payload.total.valorPis, 0);
  assertEquals(doc.payload.total.valorCofins, 0);
});

Deno.test('2027: NFC-e do regime normal segue a mesma regra', () => {
  const doc = edge.buildMotorDocument(rascunho({ model: 65, party: null, nature: 'VENDA A CONSUMIDOR' }), EMPRESA, fiscal('lucro_real'), 1, 10, D2027);
  assertEquals(doc.payload.itens[0].tributos.ibscbs.cbs, { aliquota: 10.5, valor: 210 });
  assertEquals((doc.payload.total as Record<string, number>).valorCbs, 262.6);
});

Deno.test('2027: Simples sem ação da empresa fica no padrão (dentro do DAS): nota sem grupo', () => {
  const doc = montar('simples_nacional', D2027);
  for (const item of doc.payload.itens) {
    assert(!('ibscbs' in item.tributos));
    assert(!('codigoAtividadeSimples' in item));
    assertEquals(item.tributos.pis, { cst: '49' });
  }
  assert(!('baseCalculoIbsCbs' in doc.payload.total));
  assert(!('tipoRegimeIbsCbs' in doc.payload));
});

Deno.test('2027: Simples com a alíquota do DAS leva o grupo próprio do Simples e cAtivSN', () => {
  const doc = montar('simples_nacional', D2027, { simples_cbs_percentual: 1.5, simples_ibs_percentual: 0.2, cativ_sn: '02' });
  const [a, b] = doc.payload.itens;
  assertEquals(a.codigoAtividadeSimples, '02');
  assertEquals(a.tributos.ibscbs, {
    cst: '000', classificacao: '000001',
    simplesNacional: { ibs: { aliquota: 0.2, valor: 4 }, cbs: { aliquota: 1.5, valor: 30 } },
  });
  const total = doc.payload.total as Record<string, number>;
  assertEquals(total.baseCalculoIbsCbs, 0);
  assertEquals(total.valorCbs, 0);
  assertEquals(total.valorIbsSimples, Number((4 + b.tributos.ibscbs.simplesNacional.ibs.valor).toFixed(2)));
  assertEquals(total.valorCbsSimples, Number((30 + b.tributos.ibscbs.simplesNacional.cbs.valor).toFixed(2)));
  assert(!('tipoRegimeIbsCbs' in doc.payload));
});

Deno.test('2027: Simples que optou por pagar por fora leva o grupo cheio, tpRegimeIBSCBS e cAtivSN', () => {
  const opcao = { ibscbs_regime_regular_inicio: '2027-01-01', simples_cbs_percentual: 1.5 };
  const doc = montar('simples_nacional', D2027, opcao);
  assertEquals(doc.payload.tipoRegimeIbsCbs, 1);
  for (const item of doc.payload.itens) {
    assertEquals(item.codigoAtividadeSimples, '01');
    assertEquals(item.tributos.ibscbs.cbs.aliquota, 10.5);
    assert(!('simplesNacional' in item.tributos.ibscbs));
    // No ICMS continua Simples.
    assertEquals(item.tributos.icms.cst, '102');
  }
  assert(!('valorCbsSimples' in doc.payload.total));
  // Antes do início e depois da saída da opção volta ao caminho do DAS.
  assert(!('tipoRegimeIbsCbs' in montar('simples_nacional', D2027, { ibscbs_regime_regular_inicio: '2027-07-01' }).payload));
  const saiu = montar('simples_nacional', '2027-07-10T15:00:00.000Z', { ibscbs_regime_regular_inicio: '2027-01-01', ibscbs_regime_regular_renuncia: '2027-07-01' });
  assert(!('tipoRegimeIbsCbs' in saiu.payload));
});

Deno.test('MEI e nota de entrada nunca levam o grupo', () => {
  const mei = montar('mei', D2027, { simples_cbs_percentual: 1.5, ibscbs_regime_regular_inicio: '2027-01-01' });
  assert(!('ibscbs' in mei.payload.itens[0].tributos));
  const entrada = edge.buildMotorDocument(rascunho({ direction: 'entrada', nature: 'COMPRA' }), EMPRESA, fiscal('lucro_real'), 1, 10, D2027);
  assert(!('ibscbs' in entrada.payload.itens[0].tributos));
  // Na entrada o PIS/Cofins não é trocado.
  assertEquals(entrada.payload.itens[0].tributos.pis.cst, '01');
});

Deno.test('2027: CST de IBS/CBS que o sistema não monta bloqueia a nota; 000 e vazio passam', () => {
  assertThrows(
    () => edge.buildMotorDocument(rascunho({}, { ibsCbsCst: '200' }), EMPRESA, fiscal('lucro_real'), 1, 10, D2027),
    Error, 'CST de IBS/CBS 200',
  );
  edge.buildMotorDocument(rascunho({}, { ibsCbsCst: '000' }), EMPRESA, fiscal('lucro_real'), 1, 10, D2027);
  edge.buildMotorDocument(rascunho({}, { ibsCbsCst: '000001' }), EMPRESA, fiscal('lucro_real'), 1, 10, D2027);
  // Em 2026 o campo continua sem efeito, como era.
  edge.buildMotorDocument(rascunho({}, { ibsCbsCst: '200' }), EMPRESA, fiscal('lucro_real'), 1, 10, D2026);
});

Deno.test('a virada é pelo dia de Brasília', () => {
  // 02h UTC de 01/01/2027 ainda é 31/12/2026 em Brasília.
  assert(!('ibscbs' in montar('lucro_real', '2027-01-01T02:00:00.000Z').payload.itens[0].tributos));
  assert('ibscbs' in montar('lucro_real', '2027-01-01T03:00:00.000Z').payload.itens[0].tributos);
});
