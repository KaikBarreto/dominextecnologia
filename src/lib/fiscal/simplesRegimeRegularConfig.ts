// Mesma regra do EcoSistema (`EcoSistemaSaaS/src/lib/fiscal/simplesRegimeRegularConfig.ts`): os dois produtos emitem pelo
// mesmo motor fiscal. Mudou lá, mude aqui.
/**
 * Regra do bloco "IBS e CBS pelo regime regular" da Configuração Fiscal.
 *
 * Empresa do Simples Nacional (CRT 1 e 2) pode optar, no Portal do Simples, por
 * recolher IBS e CBS pelo regime regular (LC 123/2006, art. 13, §§ 9º a 11). A
 * opção vale por semestre: começa em 01/01 ou em 01/07. Com ela a nota leva o
 * grupo regular cheio, `tpRegimeIBSCBS = 1` e `cAtivSN` em cada item (NT 2026.005).
 *
 * A regra de EMISSÃO mora em `supabase/functions/_shared/ibscbs-aliquotas.ts`
 * (`simplesNoRegimeRegularDeIbsCbs`). Aqui é só o que a tela oferece, aceita e grava.
 */
import {
  CODIGO_ATIVIDADE_SIMPLES_PADRAO,
  CODIGOS_ATIVIDADE_SIMPLES,
  percentualDoSimples,
} from "../../../supabase/functions/_shared/ibscbs-aliquotas";

/** Primeiro semestre em que a opção existe. */
export const PRIMEIRO_INICIO_DO_REGIME_REGULAR = "2027-01-01";

export const ERRO_REGIME_REGULAR_INICIO =
  "A opção pelo regime regular começa em 1º de janeiro ou 1º de julho. Escolha o semestre de início.";
export const ERRO_REGIME_REGULAR_RENUNCIA =
  "A saída do regime regular só vale na virada do semestre (1º de janeiro ou 1º de julho), depois da data de início.";
export const ERRO_SIMPLES_PERCENTUAL =
  "A alíquota do Simples vai de 0% a 100%. Confira o número que o contador passou.";
export const ERRO_SIMPLES_IBS_SEM_CBS =
  "Informe a alíquota da CBS no Simples. Só o IBS não monta o grupo na nota.";

/** Códigos de atividade do Simples (`cAtivSN`), no texto da nota técnica resumido. */
export const ATIVIDADES_DO_SIMPLES: Array<{ codigo: string; rotulo: string }> = [
  { codigo: "01", rotulo: "01 · Revenda ou venda de mercadoria (Anexo I)" },
  { codigo: "02", rotulo: "02 · Outros bens, sem ICMS (Anexo I)" },
  { codigo: "03", rotulo: "03 · Indústria incentivada na Zona Franca (Anexo II)" },
  { codigo: "04", rotulo: "04 · Outros bens na Zona Franca, sem ICMS (Anexo II)" },
  { codigo: "90", rotulo: "90 · Operações não tributáveis" },
];

const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const ehInicioDeSemestre = (dia: string) => DIA_ISO.test(dia) && (dia.endsWith("-01-01") || dia.endsWith("-07-01"));

/** "2027-07-01" → "01/07/2027". */
export function formatarDiaDaOpcao(dia: string): string {
  return DIA_ISO.test(dia) ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}` : dia;
}

/**
 * Semestres oferecidos em "Começa em": de 01/01/2027 até o fim do ano seguinte ao
 * de hoje. Uma data já gravada fora dessa lista continua aparecendo, para a tela
 * nunca trocar sozinha o que está no banco.
 */
export function opcoesDeInicioDoRegimeRegular(hoje: Date, atual?: string | null): string[] {
  const ultimoAno = Math.max(hoje.getFullYear() + 1, 2027);
  const opcoes: string[] = [];
  for (let ano = 2027; ano <= ultimoAno; ano += 1) {
    opcoes.push(`${ano}-01-01`, `${ano}-07-01`);
  }
  const gravado = String(atual ?? "").trim();
  if (gravado && !opcoes.includes(gravado)) opcoes.push(gravado);
  return opcoes.sort();
}

/**
 * Semestres oferecidos em "Saiu da opção em": os que vêm DEPOIS do início, até o fim
 * do ano seguinte ao de hoje. A opção não tem volta dentro do semestre, então a saída
 * é sempre uma virada de semestre. Uma data já gravada continua aparecendo.
 */
export function opcoesDeSaidaDoRegimeRegular(inicio: string, hoje: Date, atual?: string | null): string[] {
  if (!DIA_ISO.test(inicio)) return [];
  const ultimoAno = Math.max(hoje.getFullYear() + 1, Number(inicio.slice(0, 4)) + 1);
  const opcoes: string[] = [];
  for (let ano = Number(inicio.slice(0, 4)); ano <= ultimoAno; ano += 1) {
    for (const dia of [`${ano}-01-01`, `${ano}-07-01`]) if (dia > inicio) opcoes.push(dia);
  }
  const gravado = String(atual ?? "").trim();
  if (gravado && !opcoes.includes(gravado)) opcoes.push(gravado);
  return opcoes.sort();
}

export interface OpcaoRegimeRegularEntrada {
  /** A empresa é do Simples (CRT 1 ou 2)? Fora dele a opção não existe. */
  simples: boolean;
  inicio: string | null | undefined;
  renuncia: string | null | undefined;
  atividade: string | null | undefined;
}

export type OpcaoRegimeRegularResultado =
  | { valido: true; inicio: string | null; renuncia: string | null; atividade: string | null }
  | { valido: false; erro: string };

/** O que a tela grava nas três colunas, ou o motivo de não salvar. */
export function resolverOpcaoRegimeRegularDoSimples(entrada: OpcaoRegimeRegularEntrada): OpcaoRegimeRegularResultado {
  const inicio = String(entrada.inicio ?? "").trim();
  const renuncia = String(entrada.renuncia ?? "").trim();
  const atividade = String(entrada.atividade ?? "").trim();

  // Sem a opção (ou fora do Simples): as três colunas ficam vazias.
  if (!entrada.simples || !inicio) {
    return { valido: true, inicio: null, renuncia: null, atividade: null };
  }
  if (inicio < PRIMEIRO_INICIO_DO_REGIME_REGULAR || !ehInicioDeSemestre(inicio)) return { valido: false, erro: ERRO_REGIME_REGULAR_INICIO };
  // A opção é irretratável dentro do semestre (LC 123, art. 13, § 10): a saída também
  // só acontece em 01/01 ou 01/07.
  if (renuncia && (!ehInicioDeSemestre(renuncia) || renuncia <= inicio)) {
    return { valido: false, erro: ERRO_REGIME_REGULAR_RENUNCIA };
  }
  return {
    valido: true,
    inicio,
    renuncia: renuncia || null,
    atividade: (CODIGOS_ATIVIDADE_SIMPLES as readonly string[]).includes(atividade)
      ? atividade
      : CODIGO_ATIVIDADE_SIMPLES_PADRAO,
  };
}

/**
 * GRUPO PRÓPRIO DO SIMPLES (gTribSN): alíquotas efetivas de CBS e IBS dentro do DAS,
 * informadas pelo contador. Valem para o Simples SEM a opção pelo regime regular;
 * com a opção, ou fora do Simples, as duas colunas ficam vazias. No excesso de
 * sublimite (CRT 2) só a CBS vai no grupo, então o IBS não é gravado.
 */
export interface PercentuaisDoSimplesEntrada {
  simples: boolean;
  excessoDeSublimite: boolean;
  /** A empresa tem a opção pelo regime regular marcada (data de início preenchida)? */
  comOpcaoPeloRegimeRegular: boolean;
  cbs: string | number | null | undefined;
  ibs: string | number | null | undefined;
}

export type PercentuaisDoSimplesResultado =
  | { valido: true; cbs: number | null; ibs: number | null }
  | { valido: false; erro: string };

const vazio = (valor: string | number | null | undefined) =>
  valor === null || valor === undefined || String(valor).trim() === "";

export function resolverPercentuaisDoSimples(entrada: PercentuaisDoSimplesEntrada): PercentuaisDoSimplesResultado {
  if (!entrada.simples || entrada.comOpcaoPeloRegimeRegular) return { valido: true, cbs: null, ibs: null };
  const cbs = vazio(entrada.cbs) ? null : percentualDoSimples(entrada.cbs);
  if (!vazio(entrada.cbs) && cbs === null) return { valido: false, erro: ERRO_SIMPLES_PERCENTUAL };
  if (entrada.excessoDeSublimite) return { valido: true, cbs, ibs: null };
  const ibs = vazio(entrada.ibs) ? null : percentualDoSimples(entrada.ibs);
  if (!vazio(entrada.ibs) && ibs === null) return { valido: false, erro: ERRO_SIMPLES_PERCENTUAL };
  if (cbs === null && ibs !== null) return { valido: false, erro: ERRO_SIMPLES_IBS_SEM_CBS };
  return { valido: true, cbs, ibs };
}

/**
 * Código de atividade do Simples (`cAtivSN`) que a tela grava: vale tanto para quem
 * tem a opção pelo regime regular quanto para quem informou a CBS do Simples. Sem
 * nenhum dos dois o campo nem aparece, e a coluna fica vazia.
 */
export function resolverAtividadeDoSimples(entrada: {
  simples: boolean;
  usaNaNota: boolean;
  atividade: string | null | undefined;
}): string | null {
  if (!entrada.simples || !entrada.usaNaNota) return null;
  const atividade = String(entrada.atividade ?? "").trim();
  return (CODIGOS_ATIVIDADE_SIMPLES as readonly string[]).includes(atividade)
    ? atividade
    : CODIGO_ATIVIDADE_SIMPLES_PADRAO;
}
