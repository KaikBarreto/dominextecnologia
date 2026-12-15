// ─────────────────────────────────────────────────────────────────────────────
// CÓPIA da fonte única de IBS/CBS do EcoSistema
// (`EcoSistemaSaaS/supabase/functions/_shared/ibscbs-aliquotas.ts`, main de 15/12/2026).
// Os dois produtos emitem pelo MESMO motor fiscal, então a tabela de alíquotas por
// vigência e as regras do Simples têm de ser as mesmas. Mudou lá, copie para cá (e o
// inverso). Este arquivo não importa nada: serve à edge e ao front.
// Na Dominex ele é usado pela nota de mercadoria (`fiscal-goods-document`) e pelas
// telas de configuração. Regras próprias do EcoSistema que aparecem abaixo (compra de
// resíduos de pessoa física, classificação 410016) não são usadas aqui.
// ─────────────────────────────────────────────────────────────────────────────

// Alíquotas de IBS e CBS por VIGÊNCIA — fonte única do sistema.
//
// Quem lê:
//   - `supabase/functions/plugnotas-emit/index.ts` → `buildIbscbsGroup` (o que vai no XML);
//   - `src/utils/invoiceTaxes.ts` → `calcularIbsCbs` (a Prévia de Impostos);
//   - `src/components/notas-fiscais/ImpostosTab.tsx` → quadro "Alíquotas aplicadas"
//     das Configurações Fiscais, com a fonte de cada linha.
//
// POR QUE EXISTE (13/12/2026): as alíquotas eram três constantes numéricas escritas
// DUAS vezes dentro de `buildIbscbsGroup` (0,10 / 0,00 / 0,90, o teste de 2026) e
// copiadas uma terceira vez na prévia. Em 01/01/2027 a CBS passa a ser cobrada e as
// três mudam; nada avisava. Agora a troca acontece sozinha pela DATA DE EMISSÃO da
// nota, e uma nota datada de dezembro emitida em janeiro continua na regra de dezembro.
//
// NÃO É CONFIGURÁVEL POR EMPRESA, de propósito: alíquota de IBS/CBS é definida em lei
// e vale igual para todo contribuinte. O que muda por empresa é o CST e o cClassTrib
// (redução, diferimento, não incidência), que continuam em `company_fiscal_config`.
//
// SÓ VALE PARA OS DOIS RAMOS QUE O SISTEMA CALCULA À MÃO: diferimento (CST 51x) e
// tributação integral (CST 000 / cClassTrib 000001). Nos demais CSTs o grupo vai sem
// alíquota calculada aqui.
//
// AO ACRESCENTAR UMA VIGÊNCIA: confira o número na fonte oficial, preencha `fonte` e
// `fonteUrl`, atualize `IBSCBS_TABELA_CONFERIDA_EM` e rode
// `npx vitest run tests/functions/previaImpostosIbsCbs.test.ts
// tests/functions/ibscbsAliquotasVigencia.test.ts`.
//
// Arquivo PURO (sem import de Deno/URL): o front importa este mesmo módulo.

export interface IbsCbsVigencia {
  /** Primeiro dia de vigência, `YYYY-MM-DD`, no fuso de Brasília. */
  inicio: string;
  /** Último dia de vigência, `YYYY-MM-DD`. */
  fim: string;
  /** Rótulo curto para a tela. */
  rotulo: string;
  /** IBS estadual, em %. */
  ibsUf: number;
  /** IBS municipal, em %. */
  ibsMun: number;
  /** CBS, em %. */
  cbs: number;
  /** Base legal, em texto que o cliente consegue ler. */
  fonte: string;
  /** Página oficial onde o número pode ser conferido. */
  fonteUrl: string;
  /** Ressalva que precisa aparecer junto do número, quando houver. */
  observacao?: string;
  /**
   * Empresa do Simples Nacional destaca o grupo de IBS/CBS do REGIME REGULAR nesta
   * vigência? `true` só em 2026, quando o grupo era informativo (alíquotas de teste)
   * e a SEFAZ o autorizava também para o Simples.
   *
   * A partir de 2027 é `false`: a alíquota cheia de CBS (10,5%) é do regime regular.
   * O optante do Simples recolhe IBS/CBS dentro do DAS e a nota dele usa um grupo
   * PRÓPRIO (`gTribSN`, NT 2026.005), que o sistema ainda não monta. Destacar 10,5%
   * numa nota do Simples seria informar imposto que a empresa não deve e crédito que
   * o comprador não tem (LC 214, art. 47, § 9º). Enquanto o grupo próprio não existe,
   * a nota do Simples sai SEM o grupo, igual à de quem nunca ligou a reforma; a
   * obrigação de informar começa em 01/03/2027 para mercadorias (Ato Conjunto
   * RFB/CGIBS 7/2026, leitura nossa). Optante que escolheu recolher IBS/CBS pelo
   * regime regular precisa de `tpRegimeIBSCBS`, também pendente.
   */
  simplesDestacaGrupoRegular: boolean;
  /**
   * PIS e Cofins estão EXTINTOS nesta vigência? A partir de 2027 sim: a EC 132/2023
   * (ADCT, art. 126, II) extingue as contribuições e a LC 214/2025 (arts. 542 e 544,
   * III) revoga a legislação em 01/01/2027. A NT 2025.002 v1.61 dispensa os grupos de
   * PIS e COFINS em nota com data de emissão a partir de 2027 (regras Q01-20 e S01-20,
   * exceção 2) e não diz que CST usar.
   *
   * O que o sistema faz quando `true`: nota que DESTACARIA PIS/Cofins (alíquota maior
   * que zero) sai com CST 08, "operação sem incidência da contribuição", valor zero.
   * É um caminho que já existe e já é autorizado todo dia. Quem já usa CST sem
   * destaque (07, 08, 49, 99...) não muda. Exceção legal fora do sistema: fato gerador
   * até 31/12/2026 (LC 214, art. 408) continua em PIS/Cofins; para isso a nota precisa
   * ser datada de 2026.
   */
  pisCofinsExtintos: boolean;
  /**
   * O sistema escolhe sozinho a classificação de IBS/CBS quando a configuração da
   * empresa está vazia ou claramente não serve? (Ver `parIbsCbsAutomatico`.)
   * Ligado a partir de 2027, quando a CBS passa a ser cobrada: decisão do Kaik em
   * 13/12/2026, para a nota sair certa sem depender de aviso ao cliente. Em 2026
   * fica desligado e nada muda.
   */
  classificacaoAutomatica: boolean;
}

/** Data em que os números abaixo foram conferidos nas fontes oficiais. */
export const IBSCBS_TABELA_CONFERIDA_EM = '2026-12-13';

/**
 * Vigências em ordem cronológica, sem buraco e sem sobreposição
 * (`tests/functions/ibscbsAliquotasVigencia.test.ts` confere).
 */
export const IBSCBS_VIGENCIAS: readonly IbsCbsVigencia[] = [
  {
    inicio: '2026-01-01',
    fim: '2026-12-31',
    rotulo: '2026 (ano de teste)',
    ibsUf: 0.10,
    ibsMun: 0.00,
    cbs: 0.90,
    fonte: 'Lei Complementar nº 214/2025, arts. 343 e 346',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    observacao: 'Valores de teste: destacados na nota, sem recolhimento para quem cumpre as obrigações.',
    simplesDestacaGrupoRegular: true,
    pisCofinsExtintos: false,
    classificacaoAutomatica: false,
  },
  {
    inicio: '2027-01-01',
    fim: '2027-12-31',
    rotulo: '2027',
    ibsUf: 0.05,
    ibsMun: 0.05,
    // 10,5%: a referência fixada pelo Senado, SEM descontar 0,1 ponto. Até 13/12/2026
    // esta linha dizia 10,40 (10,5 menos 0,1, leitura nossa do art. 347 da LC 214). No
    // teste em homologação desse dia (SEFAZ/RJ, NF-e 29, série 889), a nota com pCBS
    // 10,40 voltou rejeição 1037 "Alíquota da CBS inválida" e a mesma nota com 10,50
    // foi autorizada (protocolo 333260001169635). A regra UB56-10 da NT 2025.002-RTC
    // (exceção 6) manda a homologação aceitar em 2026 "a alíquota da CBS de 2027": o
    // número carregado lá é 10,50. Produção só dá para conferir a partir de 01/01/2027.
    cbs: 10.50,
    fonte:
      'Resolução do Senado Federal nº 61/2026 (CBS de referência de 10,5%); Lei Complementar nº 214/2025, arts. 344 e 347',
    fonteUrl:
      'https://www12.senado.leg.br/noticias/materias/2026/12/09/senado-fixa-em-10-5-a-aliquota-de-referencia-da-cbs-novo-tributo-para-2027',
    observacao:
      'A CBS de 10,5% é a alíquota de referência. É o número que a SEFAZ aceitou nos testes de 13/12/2026; se a tabela técnica da NF-e publicar valor diferente, este quadro é atualizado.',
    simplesDestacaGrupoRegular: false,
    pisCofinsExtintos: true,
    classificacaoAutomatica: true,
  },
];

/**
 * Dia civil em Brasília (`YYYY-MM-DD`) de um instante. Sem argumento, ou com valor
 * ilegível, devolve o dia de hoje em Brasília: é o que a SEFAZ grava no `dhEmi` de
 * uma nota emitida agora sem data escolhida.
 *
 * Aceita `YYYY-MM-DD` puro e devolve como veio, sem passar por fuso: `new Date('2027-01-01')`
 * é meia-noite UTC, que em Brasília ainda é 31/12.
 */
export function diaEmBrasilia(valor?: string | Date | null): string {
  if (typeof valor === 'string') {
    const texto = valor.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;
  }
  let instante = valor instanceof Date ? valor : valor ? new Date(valor) : new Date();
  if (Number.isNaN(instante.getTime())) instante = new Date();
  // en-CA formata como YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

/**
 * Primeiro dia do mês de emissão gravado numa chave de acesso de NF-e
 * (posições 3 a 6 = AAMM). Devolve `null` se a chave não tiver 44 dígitos ou o
 * mês for impossível.
 */
export function dataDaChaveDeAcesso(chave?: string | null): string | null {
  const digitos = String(chave ?? '').replace(/\D/g, '');
  if (digitos.length !== 44) return null;
  const ano = 2000 + Number(digitos.slice(2, 4));
  const mes = Number(digitos.slice(4, 6));
  if (mes < 1 || mes > 12) return null;
  return `${ano}-${String(mes).padStart(2, '0')}-01`;
}

export interface ContextoVigenciaDaNota {
  /** Data de emissão escolhida na nota; vazio = hoje. */
  dataEmissao?: string | Date | null;
  /** `invoices.finalidade`: 1 normal, 2 complementar, 3 ajuste, 4 devolução, 5 nota de crédito, 6 nota de débito. */
  finalidade?: number | string | null;
  /** `invoices.tp_nf_credito` (tpNFCredito), só na nota de crédito. */
  tipoNotaCredito?: string | null;
  /** `invoices.tp_nf_debito` (tpNFDebito), só na nota de débito. */
  tipoNotaDebito?: string | null;
  /** Chaves das notas referenciadas (cabeçalho e itens). */
  chavesReferenciadas?: Array<string | null | undefined>;
}

/**
 * Data que decide a VIGÊNCIA das regras da nota (alíquotas, PIS/Cofins, Simples,
 * classificação automática e textos).
 *
 * Regra geral: a data de emissão.
 *
 * Exceção: DEVOLUÇÃO (finNFe 4) e COMPLEMENTAR (finNFe 2) que referenciam uma nota
 * de vigência ANTERIOR seguem a vigência da nota referenciada. Elas desfazem ou
 * completam uma operação que nasceu na regra antiga: devolver em janeiro de 2027
 * uma venda de dezembro de 2026 com CBS de 10,5% criaria um imposto que a operação
 * original nunca teve, e zerar o PIS/Cofins dela contraria o art. 408 da LC 214
 * (fato gerador até 31/12/2026 continua em PIS/Cofins).
 *
 * Base na NT 2025.002-RTC v1.61: a regra da alíquota não se aplica a devolução nem
 * a complementar (UB18-10 e UB56-20, exceção 2), e o grupo de IBS/CBS nem é exigido
 * quando elas referenciam nota anterior a 2027 (UB12-10, exceção 1). A NT dispensa;
 * espelhar a nota de origem é a leitura adotada aqui (INTERPRETAÇÃO, a confirmar
 * com o contador).
 *
 * NOTA DE CRÉDITO (finNFe 5) dos tipos 01, 03, 04 e 06 e NOTA DE DÉBITO (finNFe 6)
 * dos tipos 04 e 09 entram na MESMA exceção: são exatamente os tipos que a NT
 * dispensa da regra de alíquota junto com a devolução e a complementar (UB18-10 e
 * UB56-20, exceção 2). Uma nota de crédito de janeiro de 2027 que reduz uma venda
 * de dezembro de 2026 ajusta o imposto que aquela venda teve, não o de 2027. Os
 * demais tipos seguem a data de emissão.
 *
 * A data da nota referenciada vem do AAMM da chave de acesso. Com várias chaves,
 * vale a mais antiga: a nota inteira segue uma regra só.
 */
const TIPOS_NOTA_CREDITO_QUE_SEGUEM_A_ORIGEM = ['01', '03', '04', '06'];
const TIPOS_NOTA_DEBITO_QUE_SEGUEM_A_ORIGEM = ['04', '09'];

function doisDigitosDoTipo(tipo?: string | null): string {
  const texto = String(tipo ?? '').trim();
  return /^[0-9]{1,2}$/.test(texto) ? texto.padStart(2, '0') : '';
}

function notaSegueAVigenciaDaOrigem(contexto: ContextoVigenciaDaNota): boolean {
  const finalidade = Number(contexto.finalidade ?? 1);
  if (finalidade === 2 || finalidade === 4) return true;
  if (finalidade === 5) {
    return TIPOS_NOTA_CREDITO_QUE_SEGUEM_A_ORIGEM.includes(doisDigitosDoTipo(contexto.tipoNotaCredito));
  }
  if (finalidade === 6) {
    return TIPOS_NOTA_DEBITO_QUE_SEGUEM_A_ORIGEM.includes(doisDigitosDoTipo(contexto.tipoNotaDebito));
  }
  return false;
}

export function dataDeVigenciaDaNota(contexto: ContextoVigenciaDaNota): string | Date | null {
  const dataEmissao = contexto.dataEmissao ?? null;
  if (!notaSegueAVigenciaDaOrigem(contexto)) return dataEmissao;
  const datas = (contexto.chavesReferenciadas ?? [])
    .map((chave) => dataDaChaveDeAcesso(chave))
    .filter((data): data is string => !!data)
    .sort();
  if (datas.length === 0) return dataEmissao;
  const maisAntiga = datas[0];
  const vigenciaDaEmissao = aliquotasIbsCbsNaData(dataEmissao);
  const vigenciaDaOrigem = aliquotasIbsCbsNaData(maisAntiga);
  return vigenciaDaOrigem.inicio < vigenciaDaEmissao.inicio ? maisAntiga : dataEmissao;
}

/**
 * Alíquotas de IBS e CBS vigentes na data de emissão.
 *
 * Data anterior à primeira vigência usa a primeira; data posterior à última usa a
 * ÚLTIMA CONHECIDA. Parar de emitir por falta de linha na tabela seria pior que
 * emitir com o número mais recente publicado, e o teste de vigência reprova o build
 * quando a tabela está perto de vencer sem a linha seguinte.
 */
export function aliquotasIbsCbsNaData(dataEmissao?: string | Date | null): IbsCbsVigencia {
  const dia = diaEmBrasilia(dataEmissao);
  for (const vigencia of IBSCBS_VIGENCIAS) {
    if (dia >= vigencia.inicio && dia <= vigencia.fim) return vigencia;
  }
  if (dia < IBSCBS_VIGENCIAS[0].inicio) return IBSCBS_VIGENCIAS[0];
  return IBSCBS_VIGENCIAS[IBSCBS_VIGENCIAS.length - 1];
}

/** Regimes do Simples Nacional como gravados em `company_fiscal_config.regime_tributario`. */
function ehSimplesNacional(regime?: string | null, legadoIsSimples?: boolean | null): boolean {
  const valor = String(regime ?? '').trim().toLowerCase();
  if (valor === 'simples_nacional' || valor === 'simples' || valor === 'simples_nacional_excesso_sublimite') {
    return true;
  }
  if (valor) return false;
  return legadoIsSimples === true;
}

/**
 * SIMPLES HÍBRIDO: optante do Simples Nacional que escolheu recolher IBS e CBS pelo
 * REGIME REGULAR (LC 123/2006, art. 13, §§ 9º a 11). A opção vale por semestre: quem
 * optou até 30/10/2026 começa em 01/01/2027. Para IBS/CBS essa empresa é regime
 * regular: destaca o grupo cheio, e a nota leva `tpRegimeIBSCBS = 1` no emitente e
 * `cAtivSN` em cada item (NT 2026.005 v1.01, item 2.3, campos em produção desde
 * 14/12/2026). No ICMS ela continua Simples (CSOSN).
 *
 * As duas datas vêm de `company_fiscal_config`:
 *   - `ibscbs_regime_regular_inicio`: primeiro dia COM a opção (01/01 ou 01/07);
 *   - `ibscbs_regime_regular_renuncia`: primeiro dia SEM a opção, quando houver.
 * Sem data de início não há opção. MEI não entra: não tem regime próprio aqui.
 */
export interface OpcaoRegimeRegularDoSimples {
  inicio?: string | null;
  renuncia?: string | null;
}

/** `tpRegimeIBSCBS` do Simples com opção pelo regime regular (NT 2026.005, C21a). */
export const TP_REGIME_IBSCBS_SIMPLES_REGIME_REGULAR = 1;
/** Códigos de `cAtivSN` (NT 2026.005, I17d) e o padrão para venda de mercadoria. */
export const CODIGOS_ATIVIDADE_SIMPLES = ['01', '02', '03', '04', '90'] as const;
export const CODIGO_ATIVIDADE_SIMPLES_PADRAO = '01';

function diaDaOpcao(valor?: string | null): string {
  const texto = String(valor ?? '').trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : '';
}

/** A empresa é Simples com IBS/CBS pelo regime regular NESTA data? */
export function simplesNoRegimeRegularDeIbsCbs(
  regime: string | null | undefined,
  legadoIsSimples: boolean | null | undefined,
  opcao: OpcaoRegimeRegularDoSimples | null | undefined,
  dataEmissao?: string | Date | null,
): boolean {
  if (!ehSimplesNacional(regime, legadoIsSimples)) return false;
  const inicio = diaDaOpcao(opcao?.inicio);
  if (!inicio) return false;
  const dia = diaEmBrasilia(dataEmissao);
  if (dia < inicio) return false;
  const renuncia = diaDaOpcao(opcao?.renuncia);
  return !renuncia || dia < renuncia;
}

/** Código de atividade do Simples que vai no item: o da configuração ou o padrão. */
export function codigoAtividadeSimples(configurado?: string | null): string {
  const texto = String(configurado ?? '').trim();
  return (CODIGOS_ATIVIDADE_SIMPLES as readonly string[]).includes(texto)
    ? texto
    : CODIGO_ATIVIDADE_SIMPLES_PADRAO;
}

/**
 * A nota desta empresa leva o grupo de IBS/CBS do regime regular na data de emissão?
 *
 * Regime normal: sempre. Simples Nacional: nas vigências marcadas com
 * `simplesDestacaGrupoRegular` (hoje, só 2026) OU quando a empresa optou pelo regime
 * regular de IBS/CBS e a opção vale na data (`simplesNoRegimeRegularDeIbsCbs`). Mesma
 * regra na emissão e na prévia.
 * O critério de "é Simples" é o de `_shared/tax-regime.ts` (`isFederalSimplesRegime`),
 * repetido aqui para este arquivo continuar sem import e importável pelo front.
 */
export function empresaDestacaIbsCbsRegular(
  regime: string | null | undefined,
  legadoIsSimples: boolean | null | undefined,
  dataEmissao?: string | Date | null,
  opcaoRegimeRegular?: OpcaoRegimeRegularDoSimples | null,
): boolean {
  if (!ehSimplesNacional(regime, legadoIsSimples)) return true;
  if (simplesNoRegimeRegularDeIbsCbs(regime, legadoIsSimples, opcaoRegimeRegular, dataEmissao)) return true;
  return aliquotasIbsCbsNaData(dataEmissao).simplesDestacaGrupoRegular;
}

/**
 * GRUPO PRÓPRIO DO SIMPLES (`gTribSN`, NT 2026.005 v1.01, item 2.3): o optante do
 * Simples que NÃO optou pelo regime regular informa, no fornecimento, o IBS e a CBS
 * que recolhe DENTRO DO DAS, pela alíquota efetiva do mês. Obrigatório para o Simples
 * na venda de mercadoria a partir de 01/03/2027.
 *
 *   CRT 1 (Simples):                 só `gTribSN` com `gIBSSN` e `gCBSSN`.
 *   CRT 2 (excesso de sublimite):    grupo regular com IBS da vigência e CBS ZERADA,
 *                                    mais `gTribSN` só com `gCBSSN`.
 *
 * A alíquota efetiva muda com o faturamento dos últimos 12 meses e não sai de tabela:
 * quem informa é o contador, em `company_fiscal_config.simples_cbs_percentual` e
 * `simples_ibs_percentual`. SEM o percentual da CBS a nota sai como antes (sem grupo).
 * Vale só nas vigências em que o Simples não destaca o grupo regular (2027 em diante).
 */
export interface PercentuaisDoSimples {
  /** Alíquota efetiva da CBS dentro do DAS, em %. Vazio = empresa não informou. */
  cbs?: number | string | null;
  /** Alíquota efetiva do IBS dentro do DAS, em %. Vazio = zero. Não vale para o CRT 2. */
  ibs?: number | string | null;
}

export interface ContextoGrupoDoSimples {
  regime: string | null | undefined;
  legadoIsSimples: boolean | null | undefined;
  opcaoRegimeRegular?: OpcaoRegimeRegularDoSimples | null;
  dataEmissao?: string | Date | null;
  /**
   * A nota é um FORNECIMENTO do emitente: venda normal, ou retorno que espelha a venda
   * (nota de crédito 03 e 06). Compra, devolução e as demais notas não levam o grupo.
   */
  ehFornecimento: boolean;
  percentuais: PercentuaisDoSimples | null | undefined;
  /** Valor do item (a mesma base do grupo de IBS/CBS). */
  base: number;
}

export interface ValorDoSimples { aliquota: number; valor: number }

export interface GrupoDoSimples {
  /** CRT 2: leva também o grupo regular (IBS da vigência, CBS zerada). */
  excessoDeSublimite: boolean;
  cbs: ValorDoSimples;
  /** Só no CRT 1. */
  ibs?: ValorDoSimples;
  /** Só no CRT 2: grupo regular que acompanha o `gTribSN`. */
  regular?: { ibsUf: ValorDoSimples; ibsMun: ValorDoSimples; cbs: ValorDoSimples; valorIbs: number };
}

/**
 * A nota é um FORNECIMENTO do emitente para o grupo do Simples? Nesta entrega: só a
 * venda normal (saída, finalidade 1) que não é baixa por perda. Devolução, nota de
 * crédito e de débito, complementar e nota de compra ficam sem o grupo.
 */
export function notaEhFornecimentoDoSimples(nota: {
  isEntrada: boolean;
  finalidade?: number | string | null;
  ehPerda?: boolean;
}): boolean {
  if (nota.isEntrada || nota.ehPerda === true) return false;
  const finalidade = Number(nota.finalidade ?? 1) || 1;
  return finalidade === 1;
}

/**
 * Par CST/cClassTrib do item que leva o grupo do Simples. Fixo em 000/000001 nesta
 * entrega: é o único par de tributação que o motor monta com valores, e a NT não
 * cria classificação própria para o Simples. Outro código depende do contador.
 */
export const PAR_PADRAO_DO_SIMPLES = { cst: '000', cclasstrib: '000001' } as const;

/** Percentual informado (0 a 100), ou null quando vazio ou inválido. */
export function percentualDoSimples(valor?: number | string | null): number | null {
  if (valor === null || valor === undefined) return null;
  const texto = typeof valor === 'number' ? String(valor) : valor.trim().replace(',', '.');
  if (texto === '') return null;
  const numero = Number(texto);
  return Number.isFinite(numero) && numero >= 0 && numero <= 100 ? numero : null;
}

const duasCasas = (valor: number) => Number(valor.toFixed(2));

/** O grupo próprio do Simples deste item, ou null quando a nota não o leva. */
export function grupoIbsCbsDoSimples(contexto: ContextoGrupoDoSimples): GrupoDoSimples | null {
  if (!ehSimplesNacional(contexto.regime, contexto.legadoIsSimples)) return null;
  if (!contexto.ehFornecimento) return null;
  if (simplesNoRegimeRegularDeIbsCbs(
    contexto.regime, contexto.legadoIsSimples, contexto.opcaoRegimeRegular, contexto.dataEmissao,
  )) return null;
  const vigencia = aliquotasIbsCbsNaData(contexto.dataEmissao);
  if (vigencia.simplesDestacaGrupoRegular) return null;
  const cbsPercentual = percentualDoSimples(contexto.percentuais?.cbs);
  if (cbsPercentual === null) return null;

  const base = Number(contexto.base) || 0;
  const cbs = { aliquota: cbsPercentual, valor: duasCasas(base * (cbsPercentual / 100)) };
  const excessoDeSublimite = String(contexto.regime ?? '').trim().toLowerCase() === 'simples_nacional_excesso_sublimite';
  if (excessoDeSublimite) {
    const ibsUf = { aliquota: vigencia.ibsUf, valor: duasCasas(base * (vigencia.ibsUf / 100)) };
    const ibsMun = { aliquota: vigencia.ibsMun, valor: duasCasas(base * (vigencia.ibsMun / 100)) };
    return {
      excessoDeSublimite: true,
      cbs,
      regular: { ibsUf, ibsMun, cbs: { aliquota: 0, valor: 0 }, valorIbs: duasCasas(ibsUf.valor + ibsMun.valor) },
    };
  }
  const ibsPercentual = percentualDoSimples(contexto.percentuais?.ibs) ?? 0;
  return {
    excessoDeSublimite: false,
    cbs,
    ibs: { aliquota: ibsPercentual, valor: duasCasas(base * (ibsPercentual / 100)) },
  };
}

/** CST de PIS/Cofins usado quando a contribuição está extinta: "operação sem incidência". */
export const CST_PIS_COFINS_EXTINTO = '08';

/** PIS e Cofins estão extintos na data de emissão? (2027 em diante.) */
export function pisCofinsExtintosNaData(dataEmissao?: string | Date | null): boolean {
  return aliquotasIbsCbsNaData(dataEmissao).pisCofinsExtintos;
}

/** Classificação escolhida pelo sistema e o motivo (para log e para a tela). */
export interface ParIbsCbsAutomatico {
  cst: string;
  cclasstrib: string;
  motivo: 'compra_pessoa_fisica' | 'venda_sem_configuracao';
}

export interface ContextoParAutomatico {
  dataEmissao?: string | Date | null;
  regime?: string | null;
  legadoIsSimples?: boolean | null;
  /**
   * Simples com IBS/CBS pelo regime regular na data (`simplesNoRegimeRegularDeIbsCbs`):
   * para a classificação automática vale como regime normal.
   */
  simplesNoRegimeRegular?: boolean;
  isEntrada: boolean;
  /** A outra parte da nota tem CPF (pessoa física). `false` quando é CNPJ ou desconhecido. */
  contraparteEhPessoaFisica: boolean;
  /** `invoices.nature_operation`. */
  natureza?: string | null;
  ehExportacao: boolean;
  /** O operador escreveu CST e cClassTrib NESTA nota (override manual): vence tudo. */
  temParDaNota: boolean;
  /** `calcular_ibs_cbs_auto` da empresa. */
  ativado: boolean;
  /** Par da configuração da empresa para a direção da nota (pode vir vazio). */
  cst: string;
  cclasstrib: string;
}

/**
 * CLASSIFICAÇÃO AUTOMÁTICA DE IBS/CBS (a partir de 2027). Devolve o par que o sistema
 * usa NO LUGAR do configurado, ou `null` para seguir a configuração da empresa.
 *
 * Só age em dois casos, medidos na base em 13/12/2026:
 *
 * A) COMPRA DE PESSOA FÍSICA com a entrada vazia ou em 000/000001 (tributação
 *    integral). Eram 8.533 notas por mês em 23 empresas. Pessoa física que vende
 *    resíduo não é contribuinte: a compra não tem IBS/CBS a destacar, e 000 em 2027
 *    destacaria CBS de 10,5% em cada compra de catador. Vai 410/410016, cuja descrição
 *    oficial é "Fornecimento ou aquisição de resíduos sólidos, observado o art. 170 da
 *    Lei Complementar nº 214, de 2025" (IT 2025.002), já autorizado em produção para
 *    as empresas que o configuraram. O crédito presumido NÃO nasce daqui: é pedido à
 *    parte, por evento.
 *
 * B) VENDA de empresa do regime normal SEM configuração de IBS/CBS. Eram 17 empresas.
 *    A nota do regime normal é obrigada a levar o grupo desde 03/08/2026 e, em 2027, a
 *    CBS é cobrada. Vai 000/000001 (tributação integral), que é a regra geral da venda
 *    de reciclável pelo depósito. Só em nota cuja natureza começa com "Venda"; não vale
 *    para exportação nem devolução.
 *
 * Nunca age: no Simples (tratado em `empresaDestacaIbsCbsRegular`), em devolução, em
 * nota com par escrito à mão, nem quando a empresa configurou outra classificação
 * (diferimento, resíduos etc.): configuração explícita diferente de 000 é respeitada.
 */
export function parIbsCbsAutomatico(contexto: ContextoParAutomatico): ParIbsCbsAutomatico | null {
  if (!aliquotasIbsCbsNaData(contexto.dataEmissao).classificacaoAutomatica) return null;
  if (contexto.temParDaNota) return null;
  if (ehSimplesNacional(contexto.regime, contexto.legadoIsSimples) && contexto.simplesNoRegimeRegular !== true) return null;

  const natureza = String(contexto.natureza ?? '').trim().toLowerCase();
  if (natureza.includes('devolu')) return null;

  const semPar = !contexto.ativado || !contexto.cst || !contexto.cclasstrib;
  const parIntegral = contexto.ativado && contexto.cst === '000' && contexto.cclasstrib === '000001';

  if (contexto.isEntrada) {
    if (contexto.contraparteEhPessoaFisica && (semPar || parIntegral)) {
      return { cst: '410', cclasstrib: '410016', motivo: 'compra_pessoa_fisica' };
    }
    return null;
  }

  if (semPar && !contexto.ehExportacao && natureza.startsWith('venda')) {
    return { cst: '000', cclasstrib: '000001', motivo: 'venda_sem_configuracao' };
  }
  return null;
}
