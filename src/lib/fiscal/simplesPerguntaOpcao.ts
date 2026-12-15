// Mesma regra do EcoSistema (`EcoSistemaSaaS/src/lib/fiscal/simplesPerguntaOpcao.ts`): os dois produtos emitem pelo
// mesmo motor fiscal. Mudou lá, mude aqui.
/**
 * Pergunta feita UMA vez à empresa do Simples, a partir de janeiro de 2027:
 * "Sua empresa optou por recolher IBS e CBS fora do DAS?"
 *
 * Não existe consulta oficial da opção pelo regime regular (LC 123/2006, art. 13,
 * §§ 9º a 11): quem informa é o cliente. O campo na Configuração Fiscal sozinho não
 * basta, porque depende de a empresa achar a tela. Enquanto ela não responde, vale
 * "não optou" e a nota sai como hoje.
 *
 * A resposta fica em `company_fiscal_settings.ibscbs_regime_regular_resposta`. O "sim"
 * grava junto a data de início (`ibscbs_regime_regular_inicio`), que é o que a
 * emissão lê; "não" e "não sei" não mudam nota nenhuma.
 */

export type RespostaOpcaoDoSimples = "sim" | "nao" | "nao_sei";

/** Dia (de Brasília) a partir do qual a pergunta aparece. */
export const INICIO_DA_PERGUNTA_DO_SIMPLES = "2027-01-01";
/** Quem respondeu "não sei" volta a ser perguntado depois deste prazo. */
export const DIAS_PARA_REPERGUNTAR_NAO_SEI = 7;

export interface ConfigParaPerguntaDoSimples {
  regime_tributario?: string | null;
  is_simples_nacional?: boolean | null;
  ibscbs_regime_regular_inicio?: string | null;
  ibscbs_regime_regular_resposta?: string | null;
  ibscbs_regime_regular_respondido_em?: string | null;
}

const ehSimples = (config: ConfigParaPerguntaDoSimples): boolean => {
  const regime = String(config.regime_tributario ?? "").trim().toLowerCase();
  if (regime) return regime === "simples_nacional" || regime === "simples" || regime === "simples_nacional_excesso_sublimite";
  return config.is_simples_nacional === true;
};

/** Dia de Brasília (UTC-3, sem horário de verão) de um instante. */
const diaEmBrasilia = (instante: Date): string =>
  new Date(instante.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

/**
 * A empresa precisa ser perguntada agora?
 *
 * Só o Simples (comum ou excesso de sublimite), só de 01/01/2027 em diante, e só
 * quem ainda não tem a opção registrada nem respondeu. "Não sei" volta a perguntar
 * depois de alguns dias, porque é uma resposta de quem foi consultar o contador.
 */
export function devePerguntarOpcaoDoSimples(
  config: ConfigParaPerguntaDoSimples | null | undefined,
  agora: Date = new Date(),
): boolean {
  if (!config || !ehSimples(config)) return false;
  if (diaEmBrasilia(agora) < INICIO_DA_PERGUNTA_DO_SIMPLES) return false;
  if (String(config.ibscbs_regime_regular_inicio ?? "").trim()) return false;
  const resposta = String(config.ibscbs_regime_regular_resposta ?? "").trim();
  if (!resposta) return true;
  if (resposta !== "nao_sei") return false;
  const respondidoEm = Date.parse(String(config.ibscbs_regime_regular_respondido_em ?? ""));
  if (!Number.isFinite(respondidoEm)) return true;
  return agora.getTime() - respondidoEm >= DIAS_PARA_REPERGUNTAR_NAO_SEI * 24 * 60 * 60 * 1000;
}

/**
 * Semestre em que a opção começa, sugerido a quem responde "sim": o semestre
 * corrente (a opção vale por semestre e começa em 01/01 ou 01/07).
 */
export function inicioSugeridoDaOpcao(agora: Date = new Date()): string {
  const dia = diaEmBrasilia(agora);
  const ano = dia.slice(0, 4);
  return dia.slice(5, 7) >= "07" ? `${ano}-07-01` : `${ano}-01-01`;
}

/** O que gravar para cada resposta. */
export function gravacaoDaResposta(
  resposta: RespostaOpcaoDoSimples,
  agora: Date,
  inicio?: string | null,
  atividadeAtual?: string | null,
): Record<string, string | null> {
  const base = {
    ibscbs_regime_regular_resposta: resposta,
    ibscbs_regime_regular_respondido_em: agora.toISOString(),
  };
  if (resposta !== "sim") return base;
  return {
    ...base,
    ibscbs_regime_regular_inicio: inicio || inicioSugeridoDaOpcao(agora),
    ibscbs_regime_regular_renuncia: null,
    cativ_sn: String(atividadeAtual ?? "").trim() || "01",
    // Com a opção, a alíquota do DAS deixa de ir na nota (um caminho ou o outro).
    simples_cbs_percentual: null,
    simples_ibs_percentual: null,
  };
}
