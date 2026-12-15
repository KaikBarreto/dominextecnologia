// IBS/CBS da nota de MERCADORIA da Dominex (NF-e modelo 55 e NFC-e modelo 65).
//
// A tabela de alíquotas por ano e as regras do Simples moram em `./ibscbs-aliquotas.ts`
// (cópia da fonte única do EcoSistema: os dois produtos emitem pelo mesmo motor). Aqui
// fica só o que é próprio da Dominex: QUEM leva o grupo e com qual classificação.
//
// Regras (provisórias até a validação do contador; base: LC 214/2025, NT 2025.002-RTC
// e NT 2026.005):
//   - Nota datada até 31/12/2026: nada muda (a Dominex não destacava IBS/CBS em 2026).
//   - Nota de ENTRADA e MEI: sem grupo.
//   - Lucro Presumido e Lucro Real, venda de 2027 em diante: tributação integral
//     (CST 000, cClassTrib 000001) com as alíquotas do ano.
//   - Simples Nacional: o padrão da lei é IBS/CBS dentro do DAS. Sem ação da empresa
//     a nota sai sem grupo. Com a alíquota do DAS informada, leva o grupo próprio do
//     Simples (gTribSN). Com a opção pelo regime regular registrada, leva o grupo
//     cheio, `tpRegimeIBSCBS = 1` e o código de atividade em cada item.
//   - PIS e Cofins são extintos em 01/01/2027: na venda do regime normal o CST
//     tributado vira 08, sem valor.
//
// O motor só monta com valores o par 000/000001. Item com outro CST de IBS/CBS no
// cadastro é recusado antes do envio, em vez de sair com imposto errado.

import {
  aliquotasIbsCbsNaData,
  codigoAtividadeSimples,
  CST_PIS_COFINS_EXTINTO,
  grupoIbsCbsDoSimples,
  notaEhFornecimentoDoSimples,
  PAR_PADRAO_DO_SIMPLES,
  pisCofinsExtintosNaData,
  simplesNoRegimeRegularDeIbsCbs,
  TP_REGIME_IBSCBS_SIMPLES_REGIME_REGULAR,
} from "./ibscbs-aliquotas.ts";

type Linha = Record<string, unknown>;

export type CaminhoIbsCbsDaMercadoria = "sem_grupo" | "integral" | "simples_das";

export interface ContextoIbsCbsDaMercadoria {
  /** `company_fiscal_settings.regime_tributario`. */
  regime: string;
  adjustment?: boolean;
  direction: string;
  /** Data de emissão que vai no XML (ou vazio = agora). */
  issueDate?: string | Date | null;
  /** Linha de `company_fiscal_settings` (só os campos do Simples são lidos). */
  fiscal: Linha;
}

const REGIMES_NORMAIS = new Set(["lucro_presumido", "lucro_real"]);
const CST_PIS_COFINS_TRIBUTADOS = new Set(["01", "02", "03", "49", "99"]);
const duasCasas = (valor: number) => Number(valor.toFixed(2));
const regimeDe = (contexto: ContextoIbsCbsDaMercadoria) => String(contexto.regime ?? "").trim().toLowerCase();
const opcaoDe = (fiscal: Linha) => ({
  inicio: fiscal.ibscbs_regime_regular_inicio as string | null | undefined,
  renuncia: fiscal.ibscbs_regime_regular_renuncia as string | null | undefined,
});

/** Simples com a opção pelo regime regular de IBS/CBS em vigor na data da nota. */
export function simplesComOpcaoNaMercadoria(contexto: ContextoIbsCbsDaMercadoria): boolean {
  return simplesNoRegimeRegularDeIbsCbs(regimeDe(contexto), null, opcaoDe(contexto.fiscal), contexto.issueDate);
}

/** Qual caminho de IBS/CBS vale para os itens desta nota. */
export function caminhoIbsCbsDaMercadoria(contexto: ContextoIbsCbsDaMercadoria): CaminhoIbsCbsDaMercadoria {
  const regime = regimeDe(contexto);
  if (contexto.direction !== "saida" || regime === "mei") return "sem_grupo";
  // 2026 (ano de teste): a Dominex não destacava o grupo, e continua assim.
  if (!aliquotasIbsCbsNaData(contexto.issueDate).classificacaoAutomatica) return contexto.adjustment && REGIMES_NORMAIS.has(regime) ? "integral" : "sem_grupo";
  if (REGIMES_NORMAIS.has(regime)) return "integral";
  if (regime !== "simples_nacional") return "sem_grupo";
  if (simplesComOpcaoNaMercadoria(contexto)) return "integral";
  const grupoDoDas = grupoIbsCbsDoSimples({
    regime,
    legadoIsSimples: true,
    opcaoRegimeRegular: opcaoDe(contexto.fiscal),
    dataEmissao: contexto.issueDate,
    ehFornecimento: notaEhFornecimentoDoSimples({ isEntrada: false, finalidade: 1 }),
    percentuais: {
      cbs: contexto.fiscal.simples_cbs_percentual as number | string | null | undefined,
      ibs: contexto.fiscal.simples_ibs_percentual as number | string | null | undefined,
    },
    base: 0,
  });
  return grupoDoDas ? "simples_das" : "sem_grupo";
}

/**
 * O CST de IBS/CBS digitado no cadastro do item cabe no que o motor monta?
 * Vazio, 000 e 000001 são a tributação integral. Qualquer outro código devolve a
 * mensagem de erro (a nota não é enviada).
 */
export function problemaDoCstIbsCbsDoItem(cstDoItem: unknown, descricaoDoItem: string): string | null {
  const codigo = String(cstDoItem ?? "").replace(/\D/g, "");
  if (codigo === "" || codigo === "000" || codigo === "000001") return null;
  return `${descricaoDoItem}: o CST de IBS/CBS ${codigo} ainda não é montado pelo sistema. Deixe o campo em branco para tributação integral (000) ou fale com o suporte.`;
}

export interface TotaisIbsCbsDoItem {
  base: number;
  ibsUf: number;
  ibsMun: number;
  cbs: number;
  simplesIbs: number;
  simplesCbs: number;
}

export interface IbsCbsDoItem {
  ibscbs: Linha;
  totais: TotaisIbsCbsDoItem;
  /** `cAtivSN` do item: só no Simples (com a opção ou com o grupo do DAS). */
  codigoAtividadeSimples?: string;
}

/** Grupo de IBS/CBS de UM item (ou null quando a nota não leva o grupo). */
export function ibsCbsDoItemDaMercadoria(
  contexto: ContextoIbsCbsDaMercadoria,
  caminho: CaminhoIbsCbsDaMercadoria,
  baseDoItem: number,
): IbsCbsDoItem | null {
  if (caminho === "sem_grupo") return null;
  const regime = regimeDe(contexto);
  const atividade = regime === "simples_nacional"
    ? codigoAtividadeSimples(contexto.fiscal.cativ_sn as string | null | undefined)
    : undefined;
  if (caminho === "integral") {
    const vigencia = aliquotasIbsCbsNaData(contexto.issueDate);
    // Arredondamento POR ITEM, a 2 casas: é o valor que vai no XML e que a SEFAZ soma
    // (o total da nota não tem tolerância, regra W41-10).
    const ibsUf = duasCasas(baseDoItem * (vigencia.ibsUf / 100));
    const ibsMun = duasCasas(baseDoItem * (vigencia.ibsMun / 100));
    const cbs = duasCasas(baseDoItem * (vigencia.cbs / 100));
    return {
      ibscbs: {
        cst: PAR_PADRAO_DO_SIMPLES.cst,
        classificacao: PAR_PADRAO_DO_SIMPLES.cclasstrib,
        baseCalculo: baseDoItem,
        uf: { aliquota: vigencia.ibsUf, valor: ibsUf },
        municipio: { aliquota: vigencia.ibsMun, valor: ibsMun },
        cbs: { aliquota: vigencia.cbs, valor: cbs },
        valorIbs: duasCasas(ibsUf + ibsMun),
      },
      totais: { base: baseDoItem, ibsUf, ibsMun, cbs, simplesIbs: 0, simplesCbs: 0 },
      ...(atividade ? { codigoAtividadeSimples: atividade } : {}),
    };
  }
  const grupo = grupoIbsCbsDoSimples({
    regime,
    legadoIsSimples: true,
    opcaoRegimeRegular: opcaoDe(contexto.fiscal),
    dataEmissao: contexto.issueDate,
    ehFornecimento: true,
    percentuais: {
      cbs: contexto.fiscal.simples_cbs_percentual as number | string | null | undefined,
      ibs: contexto.fiscal.simples_ibs_percentual as number | string | null | undefined,
    },
    base: baseDoItem,
  });
  if (!grupo) return null;
  const ibs = grupo.ibs ?? { aliquota: 0, valor: 0 };
  return {
    // Sem grupo regular não existe base no item (mesmo desenho provado no EcoSistema).
    ibscbs: {
      cst: PAR_PADRAO_DO_SIMPLES.cst,
      classificacao: PAR_PADRAO_DO_SIMPLES.cclasstrib,
      simplesNacional: { ibs, cbs: grupo.cbs },
    },
    totais: { base: 0, ibsUf: 0, ibsMun: 0, cbs: 0, simplesIbs: ibs.valor, simplesCbs: grupo.cbs.valor },
    codigoAtividadeSimples: atividade,
  };
}

/** Totais de IBS/CBS da nota: a SOMA do que foi informado em cada item. */
export function totaisIbsCbsDaMercadoria(itens: TotaisIbsCbsDoItem[], temGrupoDoSimples: boolean): Linha {
  const soma = (pega: (t: TotaisIbsCbsDoItem) => number) => duasCasas(itens.reduce((acc, t) => acc + pega(t), 0));
  const ibsUf = soma((t) => t.ibsUf);
  const ibsMun = soma((t) => t.ibsMun);
  return {
    baseCalculoIbsCbs: soma((t) => t.base),
    valorDiferimentoIbsUF: 0,
    valorDevolucaoIbsUF: 0,
    valorIbsUF: ibsUf,
    valorDiferimentoIbsMunicipio: 0,
    valorDevolucaoIbsMunicipio: 0,
    valorIbsMunicipio: ibsMun,
    valorIbs: duasCasas(ibsUf + ibsMun),
    valorIbsCreditoPresumido: 0,
    valorIbsCreditoPresumidoSuspensao: 0,
    valorCbs: soma((t) => t.cbs),
    valorCbsDiferimento: 0,
    valorCbsDevolucao: 0,
    valorCbsCreditoPresumido: 0,
    valorCbsCreditoPresumidoSuspensao: 0,
    ...(temGrupoDoSimples
      ? { valorIbsSimples: soma((t) => t.simplesIbs), valorCbsSimples: soma((t) => t.simplesCbs) }
      : {}),
  };
}

/**
 * CST de PIS ou Cofins que vai na nota. A partir de 2027 as duas contribuições não
 * existem mais: na VENDA do regime normal o CST tributado vira 08 (sem incidência),
 * sem valor. Simples, MEI, entrada e CST já sem valor ficam como estão.
 */
export function cstPisCofinsNaVigencia(cst: string, contexto: ContextoIbsCbsDaMercadoria): string {
  if (contexto.direction !== "saida") return cst;
  if (!REGIMES_NORMAIS.has(regimeDe(contexto))) return cst;
  if (!pisCofinsExtintosNaData(contexto.issueDate)) return cst;
  return CST_PIS_COFINS_TRIBUTADOS.has(cst) ? CST_PIS_COFINS_EXTINTO : cst;
}

export { TP_REGIME_IBSCBS_SIMPLES_REGIME_REGULAR };
