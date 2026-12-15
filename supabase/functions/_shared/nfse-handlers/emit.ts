// =============================================================================
// Handler de EMISSÃO de NFS-e (rota: nfse-emit).
// =============================================================================
// AUTENTICADA: Authorization Bearer + módulo 'nfe' ativo + can_manage_system.
//
// ┌───────────────────────────────────────────────────────────────────────────┐
// │ DOIS CHAMADORES, DOIS GATES, UM ÚNICO MONTADOR DE DPS                     │
// │                                                                           │
// │   handleNfseEmit(req)        → authorizeFiscalManager (JWT + módulo +     │
// │   (porta do HUMANO)            can_manage_system) → emitirNfseAutorizada  │
// │                                                                           │
// │   nfse-auto-runner           → CRON_SECRET + entitlement + módulo + cota  │
// │   (porta da AUTOMAÇÃO)         por job → emitirNfseAutorizada             │
// │                                                                           │
// │ `emitirNfseAutorizada` é o NÚCLEO: recebe contexto JÁ PROVADO e não sabe  │
// │ nada de requisição HTTP. Ela NUNCA lê o tenant do body — `EmitBody` não   │
// │ tem `companyId` e nenhuma atribuição de `companyId` parte de `body`.      │
// │                                                                           │
// │ POR QUE EXTRAIR em vez de afrouxar o gate: `_shared/fiscal-auth.ts` é o   │
// │ gate de SETE edges fiscais. Abrir nele um ramo sem JWT (ou aceitar        │
// │ CRON_SECRET) abriria as sete de uma vez. E o runner forjar/emprestar JWT  │
// │ de um usuário real seria impersonar humano em documento fiscal — além de  │
// │ deixar de faturar, em silêncio, todo tenant sem usuário com              │
// │ can_manage_system. Duplicar a montagem da DPS no runner criaria uma       │
// │ SEGUNDA VERDADE sobre o que vai na nota: a próxima rejeição E0625/E1235   │
// │ passaria a acontecer só num dos dois caminhos.                            │
// │                                                                           │
// │ Regra de autorização completa:                                            │
// │ docs/planos/2026-10-16-nfse-automatica-regra-de-autorizacao.md (R2, R4)   │
// └───────────────────────────────────────────────────────────────────────────┘
//
// Fluxo:
//   - Auth de tenant via fiscal-auth.ts.
//   - Body: { emissionId?, customerId | tomadorAvulso, servico: {...},
//             valores: {...}, dataCompetencia?, idempotencyKey?, opSimpNac?,
//             regApTribSN? }.
//     Overrides por nota têm precedência sobre o rascunho, que tem precedência
//     sobre os defaults da empresa em company_fiscal_settings.
//   - TOMADOR: `customerId` (cliente cadastrado) XOR `tomadorAvulso` (digitado
//     na hora, snapshot só desta nota — migration 20260906210000). Os dois no
//     mesmo body = 400; nenhum dos dois = 400. A ESTRUTURA do bloco `tomador` da
//     DPS é IDÊNTICA nos dois caminhos: muda a fonte do dado, nunca o formato.
//   - INTERMEDIÁRIO: cadastrado ou avulso, escopado ao tenant e enviado no XML
//     enquanto o grupo `interm` da DPS não existir ponta a ponta. Ver o gate.
//   - Carrega customers (tomador) + company_fiscal_settings (prestador) + companies.
//     NÃO lê service_orders — emissão é independente da Ordem de Serviço.
//   - COMPETÊNCIA: body → rascunho → hoje NO FUSO DA EMPRESA
//     (`company_settings.timezone`). Nunca o dia UTC. Ver `hojeNoFuso`.
//   - Valida (422 PT-BR) ANTES de falar com o motor fiscal.
//   - cTribMun (código da prefeitura, 3 díg.): body → rascunho → herança
//     inequívoca de `service_types.codigo_tributacao_municipal` pelo cTribNac.
//     Body fora do formato = 422 PT-BR; rascunho/herança fora do formato =
//     descarte silencioso (ver validarCTribMunDoBody em common.ts).
//   - Idempotência: idempotencyKey do body OU determinística
//     (company_id + customerId + valor + dataCompetencia). Tentativa que FALHOU
//     não bloqueia nova emissão: a linha é REAPROVEITADA (ver abaixo).
//   - Recusa da administração tributária NÃO some: vira linha `rejeitada` com o
//     motivo + evento com a resposta crua (ver `registrarTentativaFalha`).
//   - Monta a DPS no vocabulário do layout nacional e entrega ao motor próprio.
//   - Grava nfse_emissions + nfse_events (sempre escopado por company_id).
//
// ⚠️ REGRAS FISCAIS QUE NÃO PODEM REGREDIR (correções de 2026-09-02):
//   - `opSimpNac` derivado de `regime_tributario`; `regApTribSN` obrigatório
//     quando opSimpNac='3'.
//   - `tpRetIssqn` '1' = NÃO retido (o default estava invertido).
//   - Supressão de `aliquotaIssqn` na tripla opSimpNac='3' + regApTribSN='1' +
//     tpRetIssqn='1' (rejeição E0625), inclusive quando a alíquota vem do
//     fallback `company_fiscal_settings.iss_aliquota`.
// =============================================================================

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  authorizeFiscalManager,
  corsHeaders,
  jsonResponse,
} from "../fiscal-auth.ts";
import {
  friendlyFiscalMessage,
  getNfseEngine,
  NfseProviderError,
  NfseProviderUnconfiguredError,
} from "../nfse-provider.ts";
import type {
  NfseProviderCtx,
  NfseResultado,
  NfseValores,
} from "../nfse-provider.ts";
import { NFSE_STATUS } from "../nfse-status.ts";
import { nfseIbsCbsCompleto, nfseIbsCbsPelaMetade } from "../nfse-ibscbs-classificacao.ts";
import { pisCofinsExtintosNaData } from "../ibscbs-aliquotas.ts";
import {
  clean,
  cleanCTribMun,
  COL_CREATED_BY,
  COL_CTRIBMUN,
  COL_INTERMEDIARIO_AVULSO,
  COL_NFSE_AUTO_JOB_ID,
  COL_ORIGEM,
  COL_TOMADOR_AVULSO,
  enderecoAvulsoCompleto,
  isUnknownColumnError,
  logId,
  normalizarPessoaAvulsa,
  onlyDigits,
  providerErrorResponse,
  validarCTribMunDoBody,
  validarPessoaAvulsaParaEmissao,
  withoutColumn,
} from "./common.ts";
import type { PessoaAvulsa } from "./common.ts";
import { guardarXmlFiscal } from "./xml-custody.ts";
import {
  normalizeFiscalEnvironment,
  scopeNfseIdempotencyKey,
} from "./environment.ts";
import {
  assertAdditionalIdentity,
  FiscalConfigError,
  isDefaultFiscalConfig,
  loadFiscalConfig,
  parseFiscalConfigId,
} from "../fiscal-config.ts";

const TAG = "[nfse-emit]";

export interface NfseReadinessError {
  error:
    | "municipality_not_enabled"
    | "certificate_missing"
    | "certificate_expiry_unknown"
    | "certificate_expired"
    | "fiscal_environment_invalid";
  message: string;
}

export const SIMPLES_NACIONAL_EMISSOR_NACIONAL_DESDE = "2026-11-01";

/**
 * Regra federal da Resolução CGSN 191/2026.
 *
 * A partir de 01/11/2026, ME/EPP optante do Simples emite pela Sefin Nacional
 * mesmo quando o município mantém emissor próprio. A comparação é por dia
 * civil ISO da competência, não pelo instante UTC da requisição.
 */
export function emissaoNacionalObrigatoriaSimples(
  regimeTributario: unknown,
  dataCompetencia: unknown,
): boolean {
  const competencia = clean(dataCompetencia);
  return clean(regimeTributario).toLowerCase() === "simples_nacional" &&
    /^\d{4}-\d{2}-\d{2}$/.test(competencia) &&
    competencia >= SIMPLES_NACIONAL_EMISSOR_NACIONAL_DESDE;
}

/** Gate único de cobertura e certificado, antes de consumir número ou transmitir. */
export function validarProntidaoFiscal(
  fiscal: Record<string, unknown>,
  agoraMs = Date.now(),
  dataCompetencia?: string,
): NfseReadinessError | null {
  const ambiente = normalizeFiscalEnvironment(fiscal.fiscal_ambiente);
  if (!ambiente) {
    return {
      error: "fiscal_environment_invalid",
      message:
        "Selecione o ambiente fiscal nas configurações antes de emitir a nota.",
    };
  }
  // A parametrizacao da producao restrita nao replica necessariamente a
  // cobertura municipal real. Em homologacao, o proprio POST da DPS e a
  // validacao definitiva — sem efeito fiscal. Em producao, a cobertura
  // oficial continua obrigatoria e falha fechado.
  const coberturaFederalSimples = emissaoNacionalObrigatoriaSimples(
    fiscal.regime_tributario,
    dataCompetencia,
  );
  if (
    ambiente === "producao" && fiscal.pode_emitir !== true &&
    !coberturaFederalSimples
  ) {
    return {
      error: "municipality_not_enabled",
      message:
        "Confirme a liberação do município no Portal Nacional antes de emitir a nota fiscal.",
    };
  }
  if (!clean(fiscal.certificado_ref)) {
    return {
      error: "certificate_missing",
      message:
        "Envie o certificado digital A1 da empresa antes de emitir notas fiscais.",
    };
  }

  const validade = clean(fiscal.certificate_expires_at);
  const validadeMs = validade ? Date.parse(validade) : Number.NaN;
  if (!validade || !Number.isFinite(validadeMs)) {
    return {
      error: "certificate_expiry_unknown",
      message:
        "Não foi possível confirmar a validade do certificado digital. Envie o certificado novamente.",
    };
  }
  if (validadeMs <= agoraMs) {
    return {
      error: "certificate_expired",
      message:
        "O certificado digital está expirado. Envie um certificado válido antes de emitir.",
    };
  }
  return null;
}

/**
 * Colunas OPCIONAIS que podem não existir ainda em outro ambiente (janela de
 * deploy: edge nova + migration ainda não aplicada).
 *
 * Perder um campo opcional é infinitamente melhor que perder o REGISTRO de uma
 * nota que já pode ter sido enviada ao fisco. O `created_by` (autoria) entra
 * aqui pelo mesmo motivo do cTribMun.
 */
const COLUNAS_TOLERANTES = [
  COL_CTRIBMUN,
  COL_CREATED_BY,
  COL_TOMADOR_AVULSO,
  COL_INTERMEDIARIO_AVULSO,
  // `origem` e `nfse_auto_job_id` (migration 20261016140000) entram aqui pelo
  // MESMO motivo do `created_by`: elas são rastro, e perder rastro é melhor que
  // perder a linha de uma nota que já foi ao governo. Também é o que mantém
  // esta edge backward-compatible com ambiente onde a migration da NFS-e
  // automática ainda não foi aplicada (servidor vai na frente do frontend, mas
  // nunca exigindo schema que ainda não existe).
  COL_ORIGEM,
  COL_NFSE_AUTO_JOB_ID,
  "fiscal_ambiente",
  "valor_inss",
  "valor_irrf",
  "deducoes",
  "desconto_condicionado",
  "desconto_incondicionado",
  "documento_responsabilidade_tecnica",
  "documento_referencia",
  "informacoes_complementares",
  "ibscbs_ativo",
  "ibscbs_cindop",
  "ibscbs_cst",
  "ibscbs_cclasstrib",
  "ibscbs_indfinal",
  "ibscbs_inddest",
];

// ⚠️ Assimetria PROPOSITAL com `save-draft.ts`, onde as colunas do avulso NÃO
// são toleradas. Lá nada foi enviado a lugar nenhum: falhar alto e pedir pra
// tentar de novo é honesto. Aqui a gravação acontece DEPOIS de falar com o
// governo — a nota pode já existir na prefeitura, e perder a LINHA inteira
// (com número, chave e status) é muito pior que perder o snapshot do tomador.

/**
 * Roda a gravação e, se o banco reclamar de uma coluna OPCIONAL inexistente,
 * remove aquela coluna do payload e tenta de novo (uma vez por coluna).
 */
async function rodarTolerandoColunaAusente(
  run: (
    payload: Record<string, unknown>,
  ) => PromiseLike<
    {
      data: Record<string, any> | null;
      error: { code?: string; message: string } | null;
    }
  >,
  payload: Record<string, unknown>,
): Promise<
  { row: Record<string, any> | null; err: { message: string } | null }
> {
  const pendentes = [...COLUNAS_TOLERANTES];
  let atual = payload;
  let { data, error } = await run(atual);

  while (error && pendentes.length > 0) {
    const idx = pendentes.findIndex((coluna) =>
      isUnknownColumnError(error, coluna)
    );
    if (idx === -1) break;
    const [coluna] = pendentes.splice(idx, 1);
    atual = withoutColumn(atual, coluna);
    ({ data, error } = await run(atual));
  }

  return { row: data ?? null, err: error };
}

/**
 * Status de TENTATIVA que não bloqueiam uma nova emissão com a mesma chave de
 * idempotência. Sem isto, a linha de rejeição criada abaixo viraria uma prisão:
 * o usuário corrige o dado, tenta de novo e recebe "nota já emitida" apontando
 * para a própria rejeição.
 */
const STATUS_DE_TENTATIVA_FALHA = new Set<string>([
  NFSE_STATUS.REJEITADA,
  NFSE_STATUS.FALHOU,
]);

/**
 * Uma confirmação pendente não é uma rejeição segura para retransmitir: o
 * documento pode ter sido autorizado e só a resposta ter se perdido. Esse
 * estado precisa ser reconciliado por consulta antes de qualquer novo envio.
 */
const STATUS_DE_RESULTADO_INCERTO = new Set<string>([
  NFSE_STATUS.CONFIRMACAO_PENDENTE,
]);

/**
 * Quando uma versão antiga do front cria um rascunho antes de retentar uma
 * rejeição, a chave determinística base já pertence à linha rejeitada. A nova
 * tentativa recebe um sufixo estável derivado do próprio rascunho, preservando
 * as duas trilhas e evitando a UNIQUE depois de a DPS já ter sido transmitida.
 */
export function retryKeyForDraft(base: string, emissionId: string): string {
  const suffix = `#retry-${clean(emissionId)}`;
  return `${base.slice(0, Math.max(0, 512 - suffix.length))}${suffix}`;
}

export function shouldReturnExistingEmission(input: {
  existingId?: string | null;
  emissionId?: string | null;
  tentativaAnterior: string;
  retentativaComNovoRascunho: boolean;
  reemissaoPosCancelamento: boolean;
}): boolean {
  return !!input.existingId && input.existingId !== input.emissionId &&
    !input.tentativaAnterior && !input.retentativaComNovoRascunho &&
    !input.reemissaoPosCancelamento;
}

/**
 * Status em que a nota JÁ FOI DOCUMENTO FISCAL: existiu, tem número e chave, e
 * tem guarda legal de 5 anos.
 *
 * Diferença crítica em relação a `STATUS_DE_TENTATIVA_FALHA`: uma tentativa
 * rejeitada nunca existiu para a administração tributária, então a linha pode
 * ser reaproveitada. Uma nota CANCELADA existiu — reaproveitar a linha apagaria
 * o histórico dela. Então aqui a gente NÃO reusa: cria linha nova com uma chave
 * de idempotência sufixada, e a nota cancelada fica intacta para sempre.
 *
 * Por que isto importa: cancelar e reemitir é operação fiscal NORMAL (errou o
 * valor, cancela e emite certo). Antes, a chave determinística
 * (empresa+cliente+valor+competência) fazia a reemissão bater na nota cancelada
 * e devolver "nota já emitida" — travando o usuário até o dia seguinte ou
 * obrigando-o a mudar o valor.
 */
const STATUS_JA_FOI_DOCUMENTO = new Set<string>([
  NFSE_STATUS.CANCELADA,
  NFSE_STATUS.CANCELAMENTO_PENDENTE,
]);

/**
 * Códigos de erro em que a nota NÃO chegou à administração tributária — falha de
 * pré-condição nossa ou da conta, não do documento.
 *
 * Estes NÃO viram linha em `nfse_emissions`: seriam ruído na lista do cliente
 * (uma "nota rejeitada" que a prefeitura nunca viu), e a tela já mostra o motivo
 * real, que é de configuração. O que precisa deixar rastro é a tentativa que
 * chegou a ser julgada — essa sim vira linha.
 *
 * ⚠️ `servico_indisponivel` entra aqui de propósito: quando o motor próprio ou o
 * governo está fora, o documento não foi processado e o usuário vai repetir em
 * seguida. Criar linha a cada tentativa encheria a lista de lixo.
 */
const ERROS_SEM_TENTATIVA = new Set<string>([
  // motor próprio — falham ANTES de transmitir
  "certificado_ausente",
  "certificado_ilegivel",
  "cnpj_ausente",
  "servico_indisponivel",
  "certificado_invalido",
  "cobertura_indisponivel",
]);

/** `true` quando o erro representa RECUSA DO DOCUMENTO (e não indisponibilidade). */
export function ehRecusaDeDocumento(err: unknown): boolean {
  if (!(err instanceof NfseProviderError)) return false;
  if (ERROS_SEM_TENTATIVA.has(clean(err.codigo))) return false;
  // HTTP 422 sozinho não prova que a administração tributária recusou a nota. A
  // tela só pode afirmar "rejeitada pela prefeitura" quando há código fiscal
  // identificável no retorno oficial (E####) ou o contrato do motor
  // resposta precisa trazer um código fiscal reconhecível.
  const codigo = clean(err.codigo).toUpperCase();
  return (codigo === "DOCUMENTO_REJEITADO" || /^E\d{3,}$/i.test(codigo)) &&
    (err.status === 400 || err.status === 422);
}

/** `true` quando a tentativa merece virar linha em `nfse_emissions`. */
export function deveRegistrarTentativa(err: unknown): boolean {
  // Integração não configurada: não houve tentativa.
  if (err instanceof NfseProviderUnconfiguredError) return false;
  if (err instanceof NfseProviderError) {
    return !ERROS_SEM_TENTATIVA.has(clean(err.codigo));
  }
  // Erro inesperado (bug nosso): não sabemos se transmitiu. Registrar como
  // `falhou` é a leitura honesta — e é justamente o caso em que o rastro vale
  // mais, porque é o que ninguém previu.
  return true;
}

/** Valida YYYY-MM-DD; devolve a string limpa ou "" se inválida. */
function cleanDate(v: unknown): string {
  const s = clean(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

// ─── Relógio fiscal da DPS ───────────────────────────────────────────────────
//
// O motor próprio monta `dhEmi` em America/Sao_Paulo. A competência precisa
// usar o MESMO dia civil: entre 00:00 e 02:59 UTC o UTC já virou, mas o relógio
// fiscal ainda está no dia anterior. Usar o fuso do navegador ou até o fuso
// operacional da empresa nessa janela produz a rejeição oficial "dCompet
// posterior a dhEmi".

const NFSE_FISCAL_TIME_ZONE = "America/Sao_Paulo";

/** Dia (YYYY-MM-DD) do instante no mesmo fuso usado pelo `dhEmi` da DPS. */
export function dataFiscalNfse(agoraMs = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NFSE_FISCAL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(agoraMs));
}

export interface NfseCompetenceDateError {
  error: "future_competence";
  message: string;
}

/** Valida a regra oficial antes de idempotência, cota, numeração ou transmissão. */
export function validarDataCompetenciaFiscal(
  dataCompetencia: string,
  agoraMs = Date.now(),
): NfseCompetenceDateError | null {
  if (dataCompetencia > dataFiscalNfse(agoraMs)) {
    return {
      error: "future_competence",
      message: "A competência não pode ser uma data futura.",
    };
  }
  return null;
}

/**
 * Idempotency-Key determinística estável por (company, tomador, valor, competência).
 * Combina com a UNIQUE (company_id, idempotency_key). NÃO depende da OS.
 *
 * `identidadeTomador` é o `customers.id` quando o tomador é cadastrado e
 * `avulso:<CPF/CNPJ>` quando foi digitado na hora — o documento é o que
 * identifica a pessoa numa nota fiscal, então duas notas iguais pro mesmo
 * documento continuam batendo na mesma chave, como sempre foi.
 *
 * ⚠️ `dataCompetencia` faz parte da chave. Quando ela vem do fallback, a chave
 * passa a carregar o dia FISCAL em vez do dia UTC,
 * então uma nota emitida na janela das 21h à meia-noite gera uma chave diferente
 * da que teria sido gerada antes. Isso NÃO cria nota duplicada:
 *   - nota que já existe com a chave antiga continua existindo e é encontrada
 *     por qualquer caminho que informe a competência explicitamente;
 *   - a proteção real contra duplicidade é a UNIQUE (company_id,
 *     idempotency_key), que continua valendo sobre o valor NOVO;
 *   - duas emissões do mesmo dia, pelo caminho novo, produzem a MESMA chave e a
 *     segunda devolve 200 "já emitida" como sempre.
 * O único efeito é na retentativa feita EXATAMENTE na virada do dia fiscal:
 * aí a competência muda e a chave muda, que é o comportamento correto e já era o
 * de antes (só que na virada do UTC).
 */
function deterministicKey(
  companyId: string,
  identidadeTomador: string,
  valor: number,
  dataCompetencia: string,
  identidadeIntermediario = "",
): string {
  const cents = Math.round(valor * 100);
  const sufixoIntermediario = identidadeIntermediario
    ? `_interm_${identidadeIntermediario}`
    : "";
  return `nfse_${companyId}_${identidadeTomador}_${cents}_${dataCompetencia}${sufixoIntermediario}`
    .slice(0, 512);
}

/**
 * Identidade do tomador para a chave de idempotência.
 * Avulso sem documento cai no nome só pra não colidir com outro avulso — mas
 * esse caso nunca chega a virar linha: `validarPessoaAvulsaParaEmissao` já
 * barrou a emissão (422) muito antes de qualquer gravação.
 */
function identidadeDoTomador(
  customerId: string,
  avulso: PessoaAvulsa | null,
): string {
  if (customerId) return customerId;
  const doc = onlyDigits(avulso?.documento);
  if (doc) return `avulso:${doc}`;
  return `avulso:${clean(avulso?.nome).toLowerCase()}`;
}

/**
 * Corpo da emissão.
 *
 * ⚠️ NÃO TEM, e não pode passar a ter, `companyId`. O tenant é pré-condição
 * provada por quem chama o núcleo — nunca dado de entrada. Se um dia alguém
 * mandar `companyId` no body, ele morre no parse por não existir aqui.
 */
export interface EmitBody {
  // emissionId: emite A PARTIR de um rascunho já salvo (status='rascunho').
  // Quando presente, o rascunho é a FONTE dos dados; o body sobrescreve campo a
  // campo se vier. Em vez de INSERT, a MESMA linha do rascunho "vira" emitida.
  emissionId?: string;
  /**
   * Emitente (linha de `company_fiscal_settings`). Ausente/null = principal.
   * Precedência: body → rascunho → principal. Validado contra o tenant do
   * token; emitente inativo não emite.
   */
  fiscal_config_id?: string | null;
  customerId?: string;
  /**
   * Tomador DIGITADO NA HORA (sem cadastro em `customers`).
   * ALTERNATIVA a `customerId` — exatamente um dos dois. Formato:
   *   { nome, documento, email?, endereco?: { logradouro, numero, complemento?,
   *     bairro, cidade?, uf?, cep, ibge } }
   * O endereço é TUDO OU NADA (ver `validarPessoaAvulsaParaEmissao`).
   */
  tomadorAvulso?: unknown;
  /** Intermediário cadastrado, opcional e escopado ao mesmo tenant. */
  intermediarioCustomerId?: string;
  /**
   * Intermediário digitado na hora. Alternativa a intermediarioCustomerId.
   */
  intermediarioAvulso?: unknown;
  servico?: {
    descricao?: string;
    codigoServico?: string;
    codigoNbs?: string;
    // Município de incidência do ISSQN (IBGE, 7 dígitos). Ausente → rascunho →
    // município do emissor (fallback histórico).
    municipioIncidenciaIbge?: string;
    // cTribMun (3 dígitos) — código da prefeitura, complementar ao nacional.
    // number aceito porque campo numérico no front manda 101, não "101".
    codigoTributacaoMunicipal?: string | number;
    documentoResponsabilidadeTecnica?: string;
    documentoReferencia?: string;
    pedidoB2b?: string;
  };
  valores?: {
    valorServico?: number | string;
    aliquotaIss?: number | string;
    // Alias histórico do front. Mesma precedência.
    aliquotaIssqn?: number | string;
    // tribIssqn: situação do ISSQN — enum '1'..'4'.
    tribIssqn?: string;
    // tpRetIssqn: tipo de retenção do ISSQN — enum '1'..'3' ('1' = NÃO retido).
    tpRetIssqn?: string;
    valorPis?: number | string;
    valorCofins?: number | string;
    valorCsll?: number | string;
    valorInss?: number | string;
    valorIrrf?: number | string;
    deducoes?: number | string;
    descontoCondicionado?: number | string;
    descontoIncondicionado?: number | string;
    percentualTotalTributosSimplesNacional?: number | string;
    // Alias do front pro mesmo campo acima. Mesma precedência.
    percentualTribSn?: number | string;
  };
  ibsCbs?: {
    ativo?: boolean;
    codigoIndicadorOperacao?: string;
    cst?: string;
    classificacaoTributaria?: string;
    consumidorFinal?: string;
    destinatarioDiferente?: string;
  };
  dataCompetencia?: string;
  idempotencyKey?: string;
  // Overrides fiscais por nota. Quando ausentes, derivamos de
  // company_fiscal_settings (regime_tributario / reg_ap_trib_sn).
  opSimpNac?: string;
  regApTribSN?: string;
}

/** Valor monetário/tributo (>= 0). `null` se ausente, inválido ou negativo. */
function parseNonNegative(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Alíquota (%) a partir de valor cru do body/banco. `null` se ausente/inválido. */
function parseAliquota(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Primeiro valor "presente" (ignora null/undefined/string vazia). */
function firstNonEmpty(...vals: unknown[]): unknown {
  for (const v of vals) {
    if (v !== null && v !== undefined && v !== "") return v;
  }
  return null;
}

/** Valida código IBGE de município (7 dígitos). Retorna "" se inválido. */
function cleanIbge(v: unknown): string {
  const s = clean(v);
  return /^\d{7}$/.test(s) ? s : "";
}

/**
 * Deriva `opSimpNac` do regime tributário do prestador.
 *   '1' = não optante · '2' = optante MEI · '3' = optante Simples (ME/EPP).
 * Regime ausente/desconhecido → null (NÃO enviamos o campo; não se chuta regime).
 */
function opSimpNacFromRegime(regime: unknown): string | null {
  switch (clean(regime).toLowerCase()) {
    case "simples_nacional":
      return "3";
    case "mei":
      return "2";
    case "lucro_presumido":
    case "lucro_real":
      return "1";
    default:
      return null;
  }
}

/** Zero-pad à esquerda até `len` (corta à direita se exceder). */
function padLeft(v: string, len: number): string {
  const digits = v.replace(/\D/g, "");
  return digits.padStart(len, "0").slice(-len);
}

/**
 * Herança do cTribMun a partir do CADASTRO DE TIPO DE SERVIÇO (fallback).
 *
 * ⚠️ Não existe vínculo direto nota↔tipo de serviço no schema: `service_order_id`
 * foi removida de `nfse_emissions` por decisão de produto (migration
 * 20260614150000) e a tela de nota escolhe o cTribNac num catálogo oficial, não
 * um tipo de serviço. O único elo confiável é o próprio cTribNac.
 *
 * Por isso a herança só acontece quando é INEQUÍVOCA: entre os tipos de serviço
 * ATIVOS do tenant com aquele cTribNac, todos os que têm cTribMun preenchido
 * apontam para o MESMO código. Divergência → não herda (carimbar o serviço errado
 * na prefeitura é pior que omitir e receber a rejeição E0312, que é legível).
 *
 * Qualquer falha de leitura (inclusive coluna ainda inexistente no banco) devolve
 * "" e a emissão segue: isto é um conforto, nunca um bloqueio.
 */
async function herdarCTribMunDoTipoDeServico(
  supabase: { from: (t: string) => any },
  companyId: string,
  codigoServico: string,
): Promise<string> {
  if (!codigoServico) return "";
  try {
    const { data, error } = await supabase
      .from("service_types")
      .select("codigo_tributacao_municipal")
      .eq("company_id", companyId)
      .eq("codigo_servico", codigoServico)
      .eq("is_active", true)
      .limit(50);
    if (error || !Array.isArray(data)) return "";
    const distintos = new Set<string>();
    for (const row of data) {
      const c = cleanCTribMun(
        (row as Record<string, unknown>)?.codigo_tributacao_municipal,
      );
      if (c) distintos.add(c);
    }
    return distintos.size === 1 ? [...distintos][0] : "";
  } catch {
    return "";
  }
}

/**
 * Contexto JÁ PROVADO da emissão. Quem monta este objeto é quem provou o
 * tenant: `handleNfseEmit` (pelo JWT, via `authorizeFiscalManager`) ou
 * `nfse-auto-runner` (pelo retorno de `nfse_auto_claim`, que re-deriva a
 * coerência job ↔ parcela ↔ contrato ↔ cliente em SQL).
 */
export interface EmitirNfseAutorizadaInput {
  /** service-role client (bypassa RLS — toda query é filtrada por companyId). */
  supabase: SupabaseClient;
  /**
   * ÚNICA fonte do tenant daqui pra baixo.
   *
   * ⚠️ NÃO existe (e não pode passar a existir) um caminho em que este valor
   * venha de `body`. Se um dia alguém mandar `companyId` no corpo da
   * requisição, ele é ignorado: `EmitBody` não tem o campo e nada é lido de lá.
   */
  companyId: string;
  /**
   * Autor humano da nota, ou `null` quando foi a automação.
   *
   * `null` é a resposta HONESTA para "quem apertou o botão?" numa nota
   * automática: ninguém apertou. Carimbar aqui o usuário que ligou o switch (ou
   * o último admin, ou um usuário de sistema sintético) é falso testemunho
   * sobre documento fiscal — e é essa pessoa que seria chamada se a nota
   * estivesse errada. A responsabilidade humana fica em
   * `contracts.nfse_auto_enabled_by/at`, alcançável por `nfseAutoJobId`.
   */
  autorUserId: string | null;
  origem: "manual" | "automatica";
  /** Job da fila automática (só em `origem: "automatica"`). */
  nfseAutoJobId?: string | null;
  /**
   * Parcela de contrato que originou a nota (só no caminho automático).
   *
   * Ausente = comportamento histórico do caminho manual (nota STANDALONE, sem
   * vínculo financeiro). Presente, o vínculo é gravado porque os produtores da
   * fila (trigger de pagamento e cron de enfileiramento) perguntam
   * "esta parcela já tem nota viva?" justamente por
   * `nfse_emissions.financial_transaction_id` — sem o vínculo, a mesma parcela
   * poderia ser reenfileirada depois.
   *
   * ⚠️ A coluna é `ON DELETE SET NULL`: parcela apagada apaga o vínculo. Por
   * isso ela NUNCA é a trava de duplicidade (a trava é a UNIQUE
   * (company_id, idempotency_key), com a chave derivada DA PARCELA) — é rastro
   * e conveniência de consulta.
   */
  financialTransactionId?: string | null;
  /**
   * Vai para `fiscal_certificate_audit.contexto` na decifra do certificado.
   * Ausente = `"emitir_nfse"` (comportamento histórico do caminho manual).
   * O runner manda `emitir_nfse_auto:<job_id>`, pra auditoria de custódia do
   * certificado apontar exatamente qual job usou a chave privada de qual CNPJ.
   */
  contextoAuditoria?: string;
  body: EmitBody;
}

/**
 * Porta do HUMANO. Gate inalterado: `Authorization: Bearer <jwt>` + módulo
 * 'nfe' + `can_manage_system` (que honra o curinga '*' no servidor).
 *
 * ⚠️ Esta função NÃO ganha ramo sem JWT, nem aceita CRON_SECRET, nem passa a
 * aceitar `companyId` no body. Automação entra pelo núcleo, não por aqui.
 */
export async function handleNfseEmit(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse(
      { error: "method_not_allowed", message: "Método HTTP não suportado." },
      405,
    );
  }

  // O try/catch continua envolvendo TUDO, inclusive o gate: antes da extração
  // do núcleo, uma exceção dentro de `authorizeFiscalManager` (createClient,
  // rede no `auth.getUser()`) caía no catch geral e virava 500 em PT-BR COM os
  // headers de CORS. Sem este bloco, ela passaria a virar um 500 cru do
  // runtime, sem CORS — e o browser mostraria "erro de rede" em vez da
  // mensagem. Nenhum comportamento da porta do humano muda.
  try {
    const auth = await authorizeFiscalManager(req);
    if (!auth.ok) return auth.response;
    const { companyId, supabase, userId } = auth;

    let body: EmitBody;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({
        error: "invalid_body",
        message: "Requisição inválida.",
      }, 400);
    }

    return await emitirNfseAutorizada({
      supabase,
      companyId,
      autorUserId: userId,
      origem: "manual",
      body,
    });
  } catch (err) {
    const providerResp = providerErrorResponse(err, { friendly: true });
    if (providerResp) return providerResp;

    console.error(`${TAG} unexpected error`, {
      message: (err as Error)?.message ?? String(err),
    });
    return jsonResponse(
      {
        error: "internal_error",
        message: "Falha inesperada ao emitir a nota fiscal. Tente novamente.",
      },
      500,
    );
  }
}

/**
 * NÚCLEO da emissão. Monta a DPS, valida, consome o número, fala com o motor
 * e grava `nfse_emissions` + `nfse_events`.
 *
 * Não conhece `Request`, não conhece header, não conhece JWT e não conhece
 * CRON_SECRET: autorização é pré-condição, resolvida por quem chama.
 *
 * ⚠️ O par (`companyId`, linha de `company_fiscal_settings`) tem UMA ÚNICA
 * ORIGEM, e é aqui: a config fiscal é carregada abaixo com
 * `.eq("company_id", companyId)`. A assinatura NÃO aceita `fiscal`
 * pré-carregado, de propósito. Em `_shared/providers/sefin.ts` o certificado A1
 * que ASSINA a nota vem de `ctx.fiscal`, enquanto `ctx.companyId` vira o
 * `empresaId` do microserviço e a linha de `fiscal_certificate_audit`: se os
 * dois pudessem vir de lugares diferentes, a nota sairia assinada com o
 * certificado da empresa A, registrada como B no nosso banco, e a auditoria de
 * decifra apontaria o CNPJ errado — documento fiscal emitido com a identidade
 * de outra empresa, que não se corrige depois. Enquanto a origem é única, isso
 * é impossível por construção; aceitar `fiscal` por parâmetro transformaria
 * esse desastre num bug de uma linha.
 */
export async function emitirNfseAutorizada(
  input: EmitirNfseAutorizadaInput,
): Promise<Response> {
  const { supabase, companyId, body, origem } = input;
  const autorUserId = input.autorUserId;
  const nfseAutoJobId = input.nfseAutoJobId ?? null;
  const contextoAuditoria = clean(input.contextoAuditoria) || "emitir_nfse";
  // Vazio no caminho manual: a nota standalone continua nascendo com
  // `financial_transaction_id = null`, byte a byte como sempre foi.
  const vinculoParcela: Record<string, unknown> =
    clean(input.financialTransactionId)
      ? { financial_transaction_id: clean(input.financialTransactionId) }
      : {};

  try {
    // ---- Emissão A PARTIR de um rascunho (opcional).
    const emissionId = clean(body?.emissionId);
    let draft: Record<string, any> | null = null;
    if (emissionId) {
      const { data: draftRow } = await supabase
        .from("nfse_emissions")
        .select("*")
        .eq("id", emissionId)
        .eq("company_id", companyId)
        .eq("status", "rascunho")
        .maybeSingle();
      if (!draftRow) {
        return jsonResponse(
          { error: "draft_not_found", message: "Rascunho não encontrado." },
          404,
        );
      }
      draft = draftRow;
    }

    // ---- TOMADOR: cliente cadastrado XOR tomador avulso (digitado na hora).
    //
    // Precedência igual à do resto do handler: o BODY manda; o rascunho é
    // fallback. A novidade é que cada nível tem DUAS fontes possíveis e elas se
    // excluem — a nota tem um tomador só.
    const customerIdBody = clean(body?.customerId);
    const tomadorAvulsoBody = normalizarPessoaAvulsa(body?.tomadorAvulso);
    if (customerIdBody && tomadorAvulsoBody) {
      return jsonResponse(
        {
          error: "tomador_ambiguo",
          message:
            "Escolha o tomador de UMA forma só: selecione um cliente cadastrado ou digite os dados manualmente.",
        },
        400,
      );
    }

    let customerId = "";
    let tomadorAvulso: PessoaAvulsa | null = null;
    if (customerIdBody) {
      customerId = customerIdBody;
    } else if (tomadorAvulsoBody) {
      tomadorAvulso = tomadorAvulsoBody;
    } else {
      // Nada no body → o rascunho decide. O CHECK do banco garante que só uma
      // das duas colunas está preenchida; o `else if` aqui é cinto de segurança
      // para linhas gravadas antes da constraint.
      customerId = clean(draft?.customer_id);
      if (!customerId) {
        tomadorAvulso = normalizarPessoaAvulsa(draft?.tomador_avulso);
      }
    }

    if (!customerId && !tomadorAvulso) {
      return jsonResponse(
        {
          error: "missing_customer",
          message:
            "Informe o tomador da nota: selecione um cliente ou digite os dados.",
        },
        400,
      );
    }

    const intermediarioCustomerIdBody = clean(body?.intermediarioCustomerId);
    const intermediarioAvulsoBody = normalizarPessoaAvulsa(body?.intermediarioAvulso);
    if (intermediarioCustomerIdBody && intermediarioAvulsoBody) {
      return jsonResponse(
        {
          error: "intermediario_ambiguo",
          message:
            "Escolha o intermediário de uma forma só: selecione um cadastro ou digite os dados manualmente.",
        },
        400,
      );
    }
    let intermediarioCustomerId = intermediarioCustomerIdBody;
    let intermediarioAvulso = intermediarioAvulsoBody;
    if (!intermediarioCustomerId && !intermediarioAvulso) {
      intermediarioCustomerId = clean(draft?.intermediario_customer_id);
      if (!intermediarioCustomerId) {
        intermediarioAvulso = normalizarPessoaAvulsa(draft?.intermediario_avulso);
      }
    }

    // valorServico: body sobrescreve; senão vem do rascunho.
    const valorServico = Number(
      body?.valores?.valorServico ?? draft?.valor_servico ?? 0,
    );
    if (!(valorServico > 0)) {
      return jsonResponse(
        {
          error: "invalid_value",
          message: "Informe um valor de serviço maior que zero.",
        },
        400,
      );
    }

    // dataCompetencia: body (YYYY-MM-DD) OU rascunho OU HOJE FISCAL DA DPS.
    //
    // ⚠️ Este valor entra na chave determinística de idempotência logo abaixo.
    // Ver a nota em `deterministicKey` sobre o efeito na reemissão.
    const agoraFiscalMs = Date.now();
    let dataCompetencia = cleanDate(body?.dataCompetencia) ||
      cleanDate(draft?.data_competencia);
    if (!dataCompetencia) {
      dataCompetencia = dataFiscalNfse(agoraFiscalMs);
    }
    const erroDataCompetencia = validarDataCompetenciaFiscal(
      dataCompetencia,
      agoraFiscalMs,
    );
    if (erroDataCompetencia) {
      return jsonResponse(erroDataCompetencia, 422);
    }

    // REFORMA TRIBUTÁRIA: PIS e Cofins são extintos em 01/01/2027 (LC 214/2025, arts.
    // 542 e 544), e a retenção na fonte passa a ser só de CSLL (art. 509). Serviço de
    // competência 2027 em diante não tem PIS/Cofins a reter: recusamos AQUI, antes de
    // reservar número de DPS ou chamar o motor, com a orientação, em vez de descartar
    // em silêncio um valor que muda o líquido da nota. Mesma regra do EcoSistema; a
    // data vem da tabela única de vigências (`_shared/ibscbs-aliquotas.ts`).
    {
      const pisRetido = parseNonNegative(body?.valores?.valorPis ?? draft?.valor_pis);
      const cofinsRetido = parseNonNegative(body?.valores?.valorCofins ?? draft?.valor_cofins);
      if (
        pisCofinsExtintosNaData(dataCompetencia) &&
        ((pisRetido != null && pisRetido > 0) || (cofinsRetido != null && cofinsRetido > 0))
      ) {
        return jsonResponse(
          {
            error: "pis_cofins_extintos",
            message:
              "PIS e Cofins foram extintos em 01/01/2027 e não há mais retenção dessas contribuições em serviço prestado a partir dessa data. Zere a retenção de PIS e de COFINS desta nota e emita de novo. A retenção de CSLL, IRRF e INSS continua valendo.",
          },
          422,
        );
      }
    }

    // ---- Config fiscal (EMITENTE): uma única leitura define ambiente,
    // cobertura, certificado, numeração DPS e contexto do motor. O ambiente
    // precisa existir antes da idempotência para homologação nunca bloquear
    // produção. Emitente: body → rascunho → principal, sempre lido por
    // id + company_id do token (nunca confiado ao cliente).
    // Mesmo tipo solto da leitura `select("*")` que existia aqui (cliente sem tipos gerados).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let fiscal: Record<string, any> | null;
    try {
      const fiscalConfigId = parseFiscalConfigId(body?.fiscal_config_id) ??
        (clean(draft?.fiscal_config_id) || null);
      fiscal = await loadFiscalConfig(supabase, companyId, fiscalConfigId, {
        requireActive: true,
      });
      assertAdditionalIdentity(fiscal);
    } catch (err) {
      if (err instanceof FiscalConfigError) {
        return jsonResponse(err.body(), err.status);
      }
      throw err;
    }
    if (!fiscal) {
      return jsonResponse(
        {
          error: "fiscal_not_configured",
          message:
            "A emissão fiscal ainda não foi configurada para esta empresa.",
        },
        422,
      );
    }
    const fiscalEnvironment = normalizeFiscalEnvironment(
      fiscal.fiscal_ambiente,
    );
    if (!fiscalEnvironment) {
      return jsonResponse(
        {
          error: "fiscal_environment_invalid",
          message:
            "Selecione o ambiente fiscal nas configurações antes de emitir a nota.",
        },
        422,
      );
    }

    // ---- Idempotency-Key: body OU determinística estável (sem OS). Até uma
    // chave explícita recebe namespace do ambiente.
    let rawIdempotencyKey = clean(body?.idempotencyKey) ||
      deterministicKey(
        companyId,
        identidadeDoTomador(customerId, tomadorAvulso),
        valorServico,
        dataCompetencia,
        intermediarioCustomerId || intermediarioAvulso
          ? identidadeDoTomador(intermediarioCustomerId, intermediarioAvulso)
          : "",
      );
    // Emitente ADICIONAL ganha namespace próprio: o mesmo tomador/valor/data
    // emitido por dois CNPJs são duas notas, não uma repetição. A principal
    // mantém a chave de sempre (idempotência histórica intacta).
    const emitenteAdicional = !isDefaultFiscalConfig(fiscal);
    if (emitenteAdicional) {
      rawIdempotencyKey = `cfg:${clean(fiscal.id)}:${rawIdempotencyKey}`;
    }
    let idempotencyKey = scopeNfseIdempotencyKey(
      rawIdempotencyKey,
      fiscalEnvironment,
    );

    // ---- Idempotência local: se já existe emissão com essa chave, devolve a existente.
    let { data: existing } = await supabase
      .from("nfse_emissions")
      .select("*")
      .eq("company_id", companyId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    // Compatibilidade com notas anteriores ao namespace por ambiente. Nunca
    // reutilizamos uma chave legada sem ambiente comprovado: isso poderia
    // confundir homologação com produção. Ambiente oposto não bloqueia a nova
    // tentativa; ambiente igual preserva a idempotência histórica.
    if (!existing && rawIdempotencyKey !== idempotencyKey) {
      const { data: legacy } = await supabase
        .from("nfse_emissions")
        .select("*")
        .eq("company_id", companyId)
        .eq("idempotency_key", rawIdempotencyKey)
        .maybeSingle();
      if (legacy) {
        const legacyEnvironment = normalizeFiscalEnvironment(
          legacy.fiscal_ambiente,
        );
        if (!legacyEnvironment) {
          return jsonResponse(
            {
              error: "fiscal_environment_unknown",
              message:
                "Já existe uma tentativa antiga com ambiente fiscal não confirmado. Fale com o suporte antes de emitir novamente.",
            },
            409,
          );
        }
        if (legacyEnvironment === fiscalEnvironment) existing = legacy;
      }
    }

    const existingStatus = clean(existing?.status).toLowerCase();
    if (
      existing && existing.id !== emissionId &&
      STATUS_DE_RESULTADO_INCERTO.has(existingStatus)
    ) {
      return jsonResponse(
        {
          error: "nfse_confirmation_pending",
          message:
            "A tentativa anterior ainda aguarda confirmação oficial. Atualize o status antes de emitir novamente.",
        },
        409,
      );
    }

    // Compatibilidade com versões antigas do front: elas salvavam um rascunho
    // novo antes de retentar uma rejeição. A chave base continua reservada à
    // tentativa anterior; o novo rascunho recebe uma chave de retry própria.
    const retentativaComNovoRascunho = !!(
      existing && emissionId && existing.id !== emissionId &&
      STATUS_DE_TENTATIVA_FALHA.has(existingStatus)
    );
    if (retentativaComNovoRascunho) {
      idempotencyKey = retryKeyForDraft(idempotencyKey, emissionId);
    }

    // Tentativa anterior que FALHOU não bloqueia: a linha é reaproveitada pela
    // nova tentativa (UPDATE), em vez de virar 200 "já emitida" ou colidir com a
    // UNIQUE (company_id, idempotency_key) num INSERT.
    const tentativaAnterior = existing &&
        existing.id !== emissionId &&
        !retentativaComNovoRascunho &&
        STATUS_DE_TENTATIVA_FALHA.has(existingStatus)
      ? String(existing.id)
      : "";

    // Nota que já foi documento fiscal e foi cancelada: NÃO bloqueia a
    // reemissão e NÃO é reaproveitada. Geramos uma chave sufixada (#2, #3, ...)
    // para o INSERT novo não colidir com a UNIQUE, e a linha cancelada
    // permanece com seu número e sua chave de acesso.
    let reemissaoPosCancelamento = false;
    if (
      existing && existing.id !== emissionId &&
      STATUS_JA_FOI_DOCUMENTO.has(clean(existing.status).toLowerCase())
    ) {
      const base = idempotencyKey;
      const { data: irmas } = await supabase
        .from("nfse_emissions")
        .select("idempotency_key")
        .eq("company_id", companyId)
        .like("idempotency_key", `${base}%`);
      // A chave base conta como a #1. A próxima é o total + 1.
      const proxima = (irmas?.length ?? 1) + 1;
      idempotencyKey = `${base}#${proxima}`.slice(0, 512);
      reemissaoPosCancelamento = true;
      console.log(`${TAG} reemissao pos-cancelamento`, {
        company_id: logId(companyId),
        cancelada: logId(String(existing.id)),
        sequencia: proxima,
      });
    }

    if (shouldReturnExistingEmission({
      existingId: existing?.id,
      emissionId,
      tentativaAnterior,
      retentativaComNovoRascunho,
      reemissaoPosCancelamento,
    })) {
      return jsonResponse(
        {
          emission: existing,
          already_emitted: true,
          message: "Nota fiscal já emitida para este cliente e valor.",
        },
        200,
      );
    }

    // ---- Gate de cota mensal por nível (tier). Roda DEPOIS da idempotência
    // (reemissão de nota existente NÃO consome cota) e ANTES de chamar o motor.
    // O `error: "nfse_quota_exceeded"` é contrato com o front — não mudar.
    if (fiscalEnvironment === "producao") {
      const { data: quota, error: quotaErr } = await supabase.rpc(
        "nfse_can_emit",
        {
          p_company_id: companyId,
        },
      );
      if (quotaErr) {
        console.error(`${TAG} nfse_can_emit error`, {
          company_id: logId(companyId),
          message: quotaErr.message,
        });
        return jsonResponse(
          {
            error: "quota_check_failed",
            message:
              "Não foi possível verificar o limite de emissões. Tente novamente em instantes.",
          },
          500,
        );
      }
      if (quota && quota.allowed === false) {
        const nextTier = quota.next_tier ?? null;
        const upsell = nextTier
          ? ` Faça upgrade para o ${nextTier.name} e emita até ${
            nextTier.limit == null ? "ilimitadas" : nextTier.limit
          } notas por mês.`
          : "";
        return jsonResponse(
          {
            error: "nfse_quota_exceeded",
            message:
              `Você atingiu o limite de ${quota.limit} notas fiscais deste mês no seu nível atual.${upsell}`,
            used: quota.used,
            limit: quota.limit,
            tier: quota.tier,
            next_tier: nextTier,
          },
          402,
        );
      }
    }

    // ---- Carrega tomador, intermediário opcional e CNPJ da empresa. Todos os
    // cadastros são escopados pelo mesmo company_id antes de chegar ao motor.
    // já foi carregada antes da idempotência e a mesma linha segue até o motor.
    const [{ data: customer }, { data: intermediaryCustomer }, { data: companyRow }] = await Promise.all([
      // Tomador avulso não tem linha em `customers` — a consulta nem acontece.
      // (Escopada por company_id quando acontece: o tomador é do tenant.)
      customerId
        ? supabase
          .from("customers")
          .select(
            "id, name, company_name, customer_type, document, email, address, address_number, neighborhood, city, state, zip_code, ibge_municipality_code",
          )
          .eq("id", customerId)
          .eq("company_id", companyId)
          .maybeSingle()
        : Promise.resolve({ data: null as Record<string, unknown> | null }),
      intermediarioCustomerId
        ? supabase
          .from("customers")
          .select(
            "id, name, company_name, customer_type, document, email, address, address_number, neighborhood, city, state, zip_code, ibge_municipality_code",
          )
          .eq("id", intermediarioCustomerId)
          .eq("company_id", companyId)
          .maybeSingle()
        : Promise.resolve({ data: null as Record<string, unknown> | null }),
      // `email` entra no XML como `prest/email` — é o ÚNICO dado do prestador
      // além de CNPJ e regime que o layout nacional aceita quando ele é o
      // emitente (nome/endereço/IM são rejeitados: E0121/E0128/E0120).
      // Emitente ADICIONAL: CNPJ/e-mail da própria linha (sem consulta).
      emitenteAdicional
        ? Promise.resolve({
          data: { cnpj: fiscal.cnpj, email: fiscal.email } as Record<string, unknown>,
        })
        : supabase.from("companies").select("cnpj, email").eq("id", companyId)
          .maybeSingle(),
    ]);

    if (customerId && !customer) {
      return jsonResponse(
        { error: "customer_not_found", message: "Cliente não encontrado." },
        404,
      );
    }
    if (intermediarioCustomerId && !intermediaryCustomer) {
      return jsonResponse(
        { error: "intermediary_not_found", message: "Intermediário não encontrado." },
        404,
      );
    }

    // ---- Tomador avulso: cobrança de campo acontece AQUI, antes de qualquer
    // coisa irreversível (a RPC de numeração da DPS só roda mais abaixo).
    if (tomadorAvulso) {
      const erroTomador = validarPessoaAvulsaParaEmissao(
        tomadorAvulso,
        "tomador",
      );
      if (erroTomador) {
        return jsonResponse(
          { error: "invalid_tomador", message: erroTomador },
          422,
        );
      }
    }
    if (intermediarioAvulso) {
      const erroIntermediario = validarPessoaAvulsaParaEmissao(
        intermediarioAvulso,
        "intermediário",
      );
      if (erroIntermediario) {
        return jsonResponse(
          { error: "invalid_intermediary", message: erroIntermediario },
          422,
        );
      }
    }

    // ---- VALIDAÇÕES (422 PT-BR antes de falar com o motor fiscal).
    const missing: string[] = [];
    const readinessError = validarProntidaoFiscal(
      fiscal as Record<string, unknown>,
      Date.now(),
      dataCompetencia,
    );
    if (readinessError) {
      return jsonResponse(
        readinessError,
        422,
      );
    }

    const engine = getNfseEngine();

    // Código de serviço: body → rascunho → padrão da empresa.
    const codigoServico = clean(body?.servico?.codigoServico) ||
      clean(draft?.codigo_servico) ||
      clean(fiscal.codigo_servico_default);
    if (!codigoServico) missing.push("Código de serviço");
    if (!clean(fiscal.municipio_ibge)) missing.push("Código IBGE do município");

    // CNPJ do PRESTADOR (só dígitos) — obrigatório na DPS nacional.
    const cnpjPrestador = onlyDigits(companyRow?.cnpj);
    if (!cnpjPrestador) {
      missing.push(
        emitenteAdicional ? "CNPJ do emitente (prestador)" : "CNPJ da empresa (prestador)",
      );
    }

    // Documento do tomador: do cadastro OU do avulso (já validado acima, com
    // dígito verificador; aqui é só a rede de segurança compartilhada).
    const tomadorDocumento = customerId
      ? onlyDigits(customer?.document)
      : onlyDigits(tomadorAvulso?.documento);
    if (!tomadorDocumento) missing.push("CPF/CNPJ do cliente");
    const intermediarioDocumentoValidacao = intermediarioCustomerId
      ? onlyDigits(intermediaryCustomer?.document)
      : onlyDigits(intermediarioAvulso?.documento);
    if ((intermediarioCustomerId || intermediarioAvulso) && !intermediarioDocumentoValidacao) {
      missing.push("CPF/CNPJ do intermediário");
    }

    // Código NBS: body → rascunho → padrão da empresa. Obrigatório.
    const codigoNbs = clean(body?.servico?.codigoNbs) ||
      clean(draft?.codigo_nbs) ||
      clean(fiscal.codigo_nbs_default);
    if (!codigoNbs) {
      return jsonResponse(
        {
          error: "missing_nbs",
          message:
            "Configure o código NBS do serviço nas configurações fiscais antes de emitir.",
        },
        422,
      );
    }

    // ---- cTribMun informado EXPLICITAMENTE nesta emissão: valida agora (422) em
    // vez de descartar. Roda depois da idempotência (nota já emitida continua
    // devolvendo 200) e ANTES da RPC de numeração — erro de formato não pode
    // queimar um número de DPS.
    const cTribMunBody = validarCTribMunDoBody(
      body?.servico?.codigoTributacaoMunicipal,
    );
    if (cTribMunBody.erro) {
      return jsonResponse(
        { error: "invalid_ctribmun", message: cTribMunBody.erro },
        422,
      );
    }

    // IBS/CBS da NFS-e: precedência nota → rascunho → default da empresa.
    // O Portal Nacional calcula os valores; enviamos somente a classificação.
    const source = body?.ibsCbs ? body.ibsCbs : draft && [draft.ibscbs_cindop, draft.ibscbs_cst, draft.ibscbs_cclasstrib].some(Boolean)
      ? { codigoIndicadorOperacao: draft.ibscbs_cindop, cst: draft.ibscbs_cst, classificacaoTributaria: draft.ibscbs_cclasstrib, consumidorFinal: draft.ibscbs_indfinal, destinatarioDiferente: draft.ibscbs_inddest }
      : { codigoIndicadorOperacao: fiscal.nfse_ibscbs_cindop, cst: fiscal.nfse_ibscbs_cst, classificacaoTributaria: fiscal.nfse_ibscbs_cclasstrib, consumidorFinal: fiscal.nfse_ibscbs_indfinal, destinatarioDiferente: fiscal.nfse_ibscbs_inddest };
    const classificacao = {
      codigoIndicadorOperacao: clean(source.codigoIndicadorOperacao),
      cst: clean(source.cst),
      classificacaoTributaria: clean(source.classificacaoTributaria),
      consumidorFinal: clean(source.consumidorFinal || "0"),
      destinatarioDiferente: clean(source.destinatarioDiferente || "0"),
    };
    if (nfseIbsCbsPelaMetade(classificacao)) return jsonResponse({ error: "invalid_ibscbs", message: "Complete os três códigos IBS/CBS orientados pelo contador ou deixe os três em branco." }, 422);
    const ibsCbs = nfseIbsCbsCompleto(classificacao) ? classificacao : null;
    if (ibsCbs && (
      !/^\d{6}$/.test(ibsCbs.codigoIndicadorOperacao)
      || !/^\d{3}$/.test(ibsCbs.cst)
      || !/^\d{6}$/.test(ibsCbs.classificacaoTributaria)
      || !/^[01]$/.test(ibsCbs.consumidorFinal)
      || !/^[01]$/.test(ibsCbs.destinatarioDiferente)
    )) {
      return jsonResponse({
        error: "invalid_ibscbs",
        message: "Revise a classificação IBS/CBS da NFS-e: cIndOp (6 dígitos), CST (3) e cClassTrib (6).",
      }, 422);
    }

    if (missing.length > 0) {
      return jsonResponse(
        {
          error: "missing_fields",
          message: `Não foi possível emitir a nota. Faltando: ${
            missing.join(", ")
          }.`,
          missing_fields: missing,
        },
        422,
      );
    }

    // ---- Simples Nacional (opSimpNac / regApTribSN).
    // '1' não optante · '2' optante MEI · '3' optante Simples (ME/EPP).
    // Derivado de regime_tributario; o body pode sobrescrever. Regime
    // desconhecido/ausente → NÃO enviamos o campo (não se chuta regime fiscal).
    //
    // ⚠️ Este bloco e o percentual abaixo foram SUBIDOS para cá (antes ficavam
    // depois da RPC de numeração) por um motivo só: o gate de dado logo abaixo
    // precisa rodar ANTES de `nfse_next_dps_number`. Gate que falha depois de
    // consumir número de DPS fura a numeração sem necessidade.
    const opSimpNacOverride = clean(body?.opSimpNac);
    const opSimpNac = /^[1-3]$/.test(opSimpNacOverride)
      ? opSimpNacOverride
      : opSimpNacFromRegime(fiscal.regime_tributario);

    // regApTribSN: obrigatório quando opSimpNac='3'.
    // '1' federais e municipal pelo SN · '2' federais pelo SN e ISSQN por fora ·
    // '3' ambos por fora do SN. Body → reg_ap_trib_sn da empresa → '1'.
    let regApTribSN: string | null = null;
    if (opSimpNac === "3") {
      const regOverride = clean(body?.regApTribSN);
      const regDefault = clean(fiscal.reg_ap_trib_sn);
      regApTribSN = /^[1-3]$/.test(regOverride)
        ? regOverride
        : (/^[1-3]$/.test(regDefault) ? regDefault : "1");
    }

    // ---- Percentual total de tributos (grupo `totTrib` da DPS).
    // Precedência inalterada: body → rascunho → default da empresa
    // (`company_fiscal_settings.percentual_trib_sn`).
    const percentualTotalTributos = parseNonNegative(
      firstNonEmpty(
        body?.valores?.percentualTotalTributosSimplesNacional,
        body?.valores?.percentualTribSn,
        draft?.percentual_trib_sn,
        fiscal.percentual_trib_sn,
      ),
    );

    // ---- GATE DE DADO — `totTrib` ausente derruba a nota na PREFEITURA.
    //
    // O QUE ACONTECEU (piloto de 2026-10-16, homologação): a nota foi recusada
    // com `E1235 — the element 'trib' has incomplete content, expected
    // 'tribFed, totTrib'`. `totTrib` é obrigatório no schema do layout
    // nacional, e o ÚNICO jeito de ele ir no XML é este percentual: o motor
    // só monta o grupo quando `percentualTotalTributosSimplesNacional` vem
    // preenchido (`providers/sefin.ts`). Com a coluna NULL, o XML sai sem
    // `totTrib` e volta recusado com uma mensagem que o cliente não tem como
    // interpretar ("sem detalhamento").
    //
    // POR QUE SÓ NO CAMINHO AUTOMÁTICO: na emissão manual quem preenche é a
    // PESSOA, no formulário (`ImpostosSection`), e ela manda o valor no body
    // mesmo quando a empresa não tem default salvo. Medido em produção: a
    // empresa que emite hoje tem `percentual_trib_sn = NULL` e suas notas saem
    // porque o campo vem do formulário, nota a nota. Gatear o caminho manual
    // aqui quebraria quem está emitindo bem agora, e a porta do humano não
    // muda de comportamento. Lá, a recusa chega na tela na hora, com a pessoa
    // olhando, e vira linha `rejeitada` com o motivo.
    // Na automação não há ninguém olhando: a recusa viria horas depois, em
    // lote, e para TODAS as parcelas do contrato.
    //
    // POR QUE NÃO É SÓ DO SIMPLES NACIONAL: `totTrib` é exigido pelo schema
    // independentemente do regime, e a nossa única fonte dele é esta coluna.
    // Empresa de qualquer regime com o campo vazio tomaria a mesma E1235.
    if (origem === "automatica" && percentualTotalTributos == null) {
      return jsonResponse(
        {
          error: "missing_total_tributos",
          message:
            "Informe o percentual total de tributos nas configurações fiscais da empresa antes de usar a emissão automática. Sem esse percentual a prefeitura recusa a nota.",
        },
        422,
      );
    }

    // ---- Monta tomador.
    // ⚠️ A ESTRUTURA do bloco é a mesma nas duas origens — muda só a FONTE dos
    // dados. Não inventar campo novo aqui: o layout nacional recusa a nota por
    // detalhe (E0121/E0128/E1235 já custaram emissões neste projeto).
    const tomadorTipoInscricao = tomadorDocumento.length > 11 ? "2" : "1"; // 2=CNPJ, 1=CPF
    const razaoSocialTomador = customerId
      ? (clean(customer?.company_name) || clean(customer?.name) || "Consumidor")
      : (clean(tomadorAvulso?.nome) || "Consumidor");
    const emailTomador = customerId
      ? clean(customer?.email)
      : clean(tomadorAvulso?.email);
    // Endereço do TOMADOR — opcional na DPS, mas TUDO OU NADA quando vai
    // (armadilha 7: bloco pela metade = rejeição E1235 com mensagem enganosa).
    // Cadastro: mantido byte a byte como sempre foi (o cliente pode ter cadastro
    // incompleto e o microserviço já omite o bloco nesse caso).
    // Avulso: só monta quando COMPLETO — e o incompleto já virou 422 acima, com
    // a lista do que falta, em vez de sumir calado.
    const enderecoTomador = customerId
      ? {
        municipioIbge: cleanIbge(customer?.ibge_municipality_code) || undefined,
        cep: onlyDigits(customer?.zip_code) || undefined,
        logradouro: clean(customer?.address) || undefined,
        numero: clean(customer?.address_number) || undefined,
        bairro: clean(customer?.neighborhood) || undefined,
      }
      : (enderecoAvulsoCompleto(tomadorAvulso?.endereco)
        ? {
          municipioIbge: cleanIbge(tomadorAvulso?.endereco?.ibge) || undefined,
          cep: onlyDigits(tomadorAvulso?.endereco?.cep) || undefined,
          logradouro: clean(tomadorAvulso?.endereco?.logradouro) || undefined,
          numero: clean(tomadorAvulso?.endereco?.numero) || undefined,
          complemento: clean(tomadorAvulso?.endereco?.complemento) || undefined,
          bairro: clean(tomadorAvulso?.endereco?.bairro) || undefined,
        }
        : undefined);
    const intermediarioDocumento = intermediarioCustomerId
      ? onlyDigits(intermediaryCustomer?.document)
      : onlyDigits(intermediarioAvulso?.documento);
    const enderecoIntermediario = intermediarioCustomerId
      ? {
        municipioIbge: cleanIbge(intermediaryCustomer?.ibge_municipality_code) || undefined,
        cep: onlyDigits(intermediaryCustomer?.zip_code) || undefined,
        logradouro: clean(intermediaryCustomer?.address) || undefined,
        numero: clean(intermediaryCustomer?.address_number) || undefined,
        bairro: clean(intermediaryCustomer?.neighborhood) || undefined,
      }
      : (enderecoAvulsoCompleto(intermediarioAvulso?.endereco)
        ? {
          municipioIbge: cleanIbge(intermediarioAvulso?.endereco?.ibge) || undefined,
          cep: onlyDigits(intermediarioAvulso?.endereco?.cep) || undefined,
          logradouro: clean(intermediarioAvulso?.endereco?.logradouro) || undefined,
          numero: clean(intermediarioAvulso?.endereco?.numero) || undefined,
          complemento: clean(intermediarioAvulso?.endereco?.complemento) || undefined,
          bairro: clean(intermediarioAvulso?.endereco?.bairro) || undefined,
        }
        : undefined);
    const intermediarioPayload = intermediarioDocumento
      ? {
        tipoInscricao: intermediarioDocumento.length > 11 ? "2" : "1",
        inscricaoFederal: intermediarioDocumento,
        razaoSocial: intermediarioCustomerId
          ? (clean(intermediaryCustomer?.company_name) || clean(intermediaryCustomer?.name) || "Intermediário")
          : (clean(intermediarioAvulso?.nome) || "Intermediário"),
        email: intermediarioCustomerId
          ? clean(intermediaryCustomer?.email) || undefined
          : clean(intermediarioAvulso?.email) || undefined,
        endereco: enderecoIntermediario,
      }
      : undefined;
    // Discriminação: body → rascunho (descricao_servico) → fallback.
    const discriminacao = clean(body?.servico?.descricao) ||
      clean(draft?.descricao_servico) ||
      "Prestação de serviços técnicos.";

    // ---- Alíquota de ISS (%): body → rascunho → default da empresa.
    const issAliquota = parseAliquota(
      firstNonEmpty(body?.valores?.aliquotaIss, body?.valores?.aliquotaIssqn),
    ) ??
      parseAliquota(draft?.aliquota_issqn) ??
      parseAliquota(fiscal.iss_aliquota) ?? 0;
    const valorIss = issAliquota > 0
      ? Math.round(valorServico * (issAliquota / 100) * 100) / 100
      : null;

    // ---- numeroDps: RPC atômica SÓ AGORA (após TODAS as validações e a
    // checagem de idempotência). Reuso de emissão existente já retornou antes
    // deste ponto → não consome número de DPS.
    const codigoMunicipioEmissor = clean(fiscal.municipio_ibge);
    const tipoInscricaoPrestador = "2"; // 2 = CNPJ do prestador
    const serieDps = clean(fiscal.serie_dps) || "1"; // obrigatório: nunca undefined

    const { data: numeroDpsRaw, error: numeroErr } = await supabase.rpc(
      "nfse_next_dps_number",
      // Numeração DPS POR EMITENTE: na Sefin a sequência é por CNPJ.
      { p_company_id: companyId, p_fiscal_config_id: clean(fiscal.id) || null },
    );
    if (numeroErr || numeroDpsRaw == null) {
      console.error(`${TAG} next_dps_number error`, {
        company_id: logId(companyId),
        message: numeroErr?.message ?? "null",
      });
      return jsonResponse(
        {
          error: "dps_number_failed",
          message:
            "Não foi possível gerar o número da nota. Tente novamente em instantes.",
        },
        500,
      );
    }
    const numeroDps = String(numeroDpsRaw);

    // ---- idDps: layout nacional da DPS (45 chars).
    // "DPS" + municipioEmissor(7) + tipoInscricaoPrestador(1) +
    // inscricaoFederalPrestador(14) + serieDps(5) + numeroDps(15) = 45.
    const idDps = "DPS" +
      padLeft(codigoMunicipioEmissor, 7) +
      tipoInscricaoPrestador +
      padLeft(cnpjPrestador, 14) +
      padLeft(serieDps, 5) +
      padLeft(numeroDps, 15);

    // ---- Retenção do ISSQN (tpRetIssqn): '1' NÃO retido · '2' retido pelo
    // tomador · '3' retido pelo intermediário. body → rascunho.
    // `tpRetIssqnInformado` = "" quando ninguém informou (NÃO enviamos o campo e o
    // layout nacional trata como não retido). `tpRetIssqnEfetivo` é o valor que
    // vale na prática — usado só para decidir a supressão da alíquota (abaixo).
    const tpRetIssqnInformado = (() => {
      const t = clean(body?.valores?.tpRetIssqn) || clean(draft?.tp_ret_issqn);
      return /^[1-3]$/.test(t) ? t : "";
    })();
    const tpRetIssqnEfetivo = tpRetIssqnInformado || "1";

    // ---- E0625 — "Não é permitido informar alíquota quando não há indicação de
    // retenção do ISSQN". `aliquotaIssqn` é dispensada (e omitida no XML) para
    // ME/EPP no SN sem retenção (opSimpNac=3, regApTribSN=1, tpRetIssqn=1).
    //
    // ⚠️ NÃO GENERALIZAR. A supressão vale SÓ para essa TRIPLA exata. Empresa fora
    // do Simples (ou no SN com regApTribSN 2/3, ou com ISS retido) precisa informar
    // a alíquota — suprimir nesses casos quebraria a nota. Este bloco existe porque
    // a alíquota também vem do default da empresa (iss_aliquota), então "campo em
    // branco na tela" NÃO impede o envio.
    const suprimeAliquotaIssqn = opSimpNac === "3" &&
      regApTribSN === "1" &&
      tpRetIssqnEfetivo === "1";

    // ---- Bloco `valores` no vocabulário do layout nacional.
    // Campo AUSENTE = não enviar (diferente de zero).
    const valores: NfseValores = { valorServico };
    if (issAliquota > 0) {
      // A supressão da E0625 leva SÓ a alíquota; `tribIssqn` continua sendo enviado.
      if (!suprimeAliquotaIssqn) valores.aliquotaIssqn = issAliquota;
      valores.tribIssqn = "1"; // default: operação normal tributada
    }
    // Situação do ISSQN: body → rascunho (trib_issqn). Enum válido ('1'..'4').
    {
      const t = clean(body?.valores?.tribIssqn) || clean(draft?.trib_issqn);
      if (/^[1-4]$/.test(t)) valores.tribIssqn = t;
    }
    // Só enviamos tpRetIssqn quando realmente informado.
    if (tpRetIssqnInformado) valores.tpRetIssqn = tpRetIssqnInformado;
    // Tributos federais (só quando presentes e > 0). body → rascunho.
    {
      const pis = parseNonNegative(body?.valores?.valorPis ?? draft?.valor_pis);
      if (pis != null && pis > 0) valores.valorPis = pis;
      const cofins = parseNonNegative(
        body?.valores?.valorCofins ?? draft?.valor_cofins,
      );
      if (cofins != null && cofins > 0) valores.valorCofins = cofins;
      const csll = parseNonNegative(
        body?.valores?.valorCsll ?? draft?.valor_csll,
      );
      if (csll != null && csll > 0) valores.valorCsll = csll;
      const inss = parseNonNegative(body?.valores?.valorInss ?? draft?.valor_inss);
      if (inss != null && inss > 0) valores.valorInss = inss;
      const irrf = parseNonNegative(body?.valores?.valorIrrf ?? draft?.valor_irrf);
      if (irrf != null && irrf > 0) valores.valorIrrf = irrf;
      const deducoes = parseNonNegative(body?.valores?.deducoes ?? draft?.deducoes);
      if (deducoes != null && deducoes > 0) valores.deducoes = deducoes;
      const descontoCondicionado = parseNonNegative(
        body?.valores?.descontoCondicionado ?? draft?.desconto_condicionado,
      );
      if (descontoCondicionado != null && descontoCondicionado > 0) {
        valores.descontoCondicionado = descontoCondicionado;
      }
      const descontoIncondicionado = parseNonNegative(
        body?.valores?.descontoIncondicionado ?? draft?.desconto_incondicionado,
      );
      if (descontoIncondicionado != null && descontoIncondicionado > 0) {
        valores.descontoIncondicionado = descontoIncondicionado;
      }
    }
    // Percentual total de tributos (grupo `totTrib`): já resolvido acima, junto
    // com o gate que impede a automação de mandar a nota sem ele. Campo
    // AUSENTE continua sendo "não enviar" (≠ zero) no caminho manual.
    if (percentualTotalTributos != null) {
      valores.percentualTotalTributosSimplesNacional = percentualTotalTributos;
    }

    // ISS registrado na NOSSA linha: quando a alíquota é suprimida (E0625), a nota
    // não carrega ISS destacado — a empresa recolhe pelo DAS. Gravar valor aqui
    // viraria número fantasma no relatório.
    const valorIssRegistrado = suprimeAliquotaIssqn ? null : valorIss;

    // ---- Município de incidência do ISSQN.
    // body → rascunho → município do emissor (fallback).
    const municipioIncidencia =
      cleanIbge(body?.servico?.municipioIncidenciaIbge) ||
      cleanIbge(draft?.municipio_incidencia_ibge) ||
      codigoMunicipioEmissor;

    // ---- cTribMun (código de tributação municipal, 3 dígitos).
    // Precedência: override por nota (body, já validado) → rascunho → tipo de
    // serviço do tenant (herança inequívoca por cTribNac). Em NENHUM caso um
    // valor fora do formato chega à prefeitura.
    // Sem cTribMun a nota tende a ser rejeitada com E0312 nos municípios que
    // administram o código; não bloqueamos aqui porque nem todo município exige.
    // O valor do body já foi validado acima (422 se o usuário mandou lixo);
    // rascunho e herança passam por descarte silencioso de propósito.
    const codigoTributacaoMunicipal = cTribMunBody.valor ||
      cleanCTribMun(draft?.codigo_tributacao_municipal) ||
      await herdarCTribMunDoTipoDeServico(supabase, companyId, codigoServico);
    const documentoResponsabilidadeTecnica =
      clean(body?.servico?.documentoResponsabilidadeTecnica) ||
      clean(draft?.documento_responsabilidade_tecnica);
    const documentoReferencia = clean(body?.servico?.documentoReferencia) ||
      clean(draft?.documento_referencia);
    const pedidoB2b = clean(body?.servico?.pedidoB2b);
    const informacoesComplementares = pedidoB2b
      ? `Pedido: ${pedidoB2b}`
      : clean(draft?.informacoes_complementares);

    // ---- Persistência da linha: SUCESSO e FRACASSO passam pelo mesmo caminho.
    //
    // Alvo do UPDATE (quando existe):
    //   - `emissionId`      → rascunho que está virando emissão;
    //   - `tentativaAnterior` → linha de tentativa que falhou e será reaproveitada.
    // Sem alvo → INSERT.
    const alvoId = emissionId || tentativaAnterior;

    // ---- Autoria da nota (`created_by`).
    // A edge roda com service_role: auth.uid() NÃO vem de graça, então o valor
    // é carimbado com o `autorUserId` que o chamador já resolveu (do JWT, no
    // caminho manual; `null` no caminho automático — ver EmitirNfseAutorizadaInput).
    // Regra: o autor ORIGINAL nunca é reescrito. Se a linha-alvo já tem autor
    // (rascunho salvo por alguém, ou tentativa anterior), mantemos; se está
    // NULL (nota antiga / rascunho pré-migration), preenchemos agora.
    //
    // ⚠️ Emissão automática NÃO apaga autoria humana existente: quando
    // `autorUserId` é null e a linha-alvo já tem autor, o `autorDoAlvo` vence e
    // o UPDATE nem toca a coluna. Quando a linha não tem autor, gravar null é
    // gravar a verdade.
    const autorDoAlvo = clean(
      (emissionId ? draft?.[COL_CREATED_BY] : existing?.[COL_CREATED_BY]) ?? "",
    );
    const autoriaSeVazia: Record<string, unknown> = autorDoAlvo
      ? {}
      : { [COL_CREATED_BY]: autorUserId };

    const camposComuns: Record<string, unknown> = {
      // Exatamente uma das duas fontes do tomador fica gravada — o par é escrito
      // JUNTO porque o CHECK `nfse_emissions_tomador_exclusivo` proíbe as duas
      // preenchidas, e um rascunho pode estar trocando de uma pra outra.
      customer_id: customerId ? clean(customer?.id) || customerId : null,
      [COL_TOMADOR_AVULSO]: tomadorAvulso,
      intermediario_customer_id: intermediarioCustomerId
        ? clean(intermediaryCustomer?.id) || intermediarioCustomerId
        : null,
      [COL_INTERMEDIARIO_AVULSO]: intermediarioAvulso,
      idempotency_key: idempotencyKey,
      // Emitente da nota: status/cancelamento/DANFSE usam ESTA config, nunca a
      // que estiver selecionada no momento.
      fiscal_config_id: clean(fiscal.id) || null,
      // Imutável depois da transmissão: operações futuras usam este ambiente,
      // nunca o ambiente que a empresa estiver usando naquele momento.
      fiscal_ambiente: fiscalEnvironment,
      valor_servico: valorServico,
      valor_iss: valorIssRegistrado,
      descricao_servico: discriminacao,
      // ---- SNAPSHOT DO QUE FOI À PREFEITURA.
      //
      // Estas oito colunas existem desde a criação da tabela e, até aqui,
      // NENHUMA era escrita por este handler: quem as preenchia era só o
      // `save-draft`. Consequência medida no piloto de 2026-10-16: a nota
      // AUTORIZADA (número 1, chave 3304557226193889700019300...) ficou com
      // `data_competencia`, `codigo_servico`, `codigo_nbs`,
      // `municipio_incidencia_ibge`, `aliquota_issqn`, `trib_issqn`,
      // `tp_ret_issqn` e `percentual_trib_sn` todos NULL — a linha não
      // espelhava o documento que o governo autorizou.
      //
      // ⚠️ NÃO é um defeito só da automação: vale para QUALQUER emissão
      // standalone (sem rascunho), inclusive a manual. Emissão a partir de
      // rascunho parecia correta por acidente, porque o `save-draft` já tinha
      // gravado as colunas antes.
      //
      // Cada valor abaixo é o EFETIVAMENTE ENVIADO, nunca o "pedido": quando a
      // alíquota é suprimida pela E0625, por exemplo, a nota não carrega ISS
      // destacado e a coluna fica NULL de propósito — igual ao `valor_iss`
      // logo acima. Mesma regra que já valia para o cTribMun: a linha tem que
      // espelhar o que foi à prefeitura.
      //
      // `regime_apuracao` NÃO entra aqui de propósito: em produção ela guarda
      // 'competencia' (regime contábil caixa/competência), não é campo da DPS,
      // e `EmitBody` nem aceita `regimeApuracao`. Preenchê-la com um valor do
      // XML seria inventar semântica nova numa coluna que já tem dono.
      data_competencia: dataCompetencia || null,
      codigo_servico: codigoServico || null,
      codigo_nbs: codigoNbs || null,
      municipio_incidencia_ibge: municipioIncidencia || null,
      aliquota_issqn: valores.aliquotaIssqn ?? null,
      trib_issqn: valores.tribIssqn ?? null,
      tp_ret_issqn: tpRetIssqnInformado || null,
      percentual_trib_sn: percentualTotalTributos,
      valor_pis: valores.valorPis ?? null,
      valor_cofins: valores.valorCofins ?? null,
      valor_csll: valores.valorCsll ?? null,
      valor_inss: valores.valorInss ?? null,
      valor_irrf: valores.valorIrrf ?? null,
      deducoes: valores.deducoes ?? null,
      desconto_condicionado: valores.descontoCondicionado ?? null,
      desconto_incondicionado: valores.descontoIncondicionado ?? null,
      documento_responsabilidade_tecnica: documentoResponsabilidadeTecnica || null,
      documento_referencia: documentoReferencia || null,
      informacoes_complementares: informacoesComplementares || null,
      ibscbs_ativo: !!ibsCbs,
      ibscbs_cindop: ibsCbs?.codigoIndicadorOperacao ?? null,
      ibscbs_cst: ibsCbs?.cst ?? null,
      ibscbs_cclasstrib: ibsCbs?.classificacaoTributaria ?? null,
      ibscbs_indfinal: ibsCbs?.consumidorFinal ?? "0",
      ibscbs_inddest: ibsCbs?.destinatarioDiferente ?? "0",
      // Registra o cTribMun EFETIVAMENTE enviado (pode ter vindo da herança do
      // tipo de serviço) — a linha tem que espelhar o que foi à prefeitura.
      [COL_CTRIBMUN]: codigoTributacaoMunicipal || null,
      // ORIGEM + JOB andam SEMPRE JUNTOS, inclusive no caminho manual (onde o
      // job é null). O par descreve a tentativa que está sendo gravada nesta
      // linha; omitir um dos dois num UPDATE deixaria a linha contando história
      // mista (ex.: `origem='manual'` com `nfse_auto_job_id` de um job velho,
      // ou vice-versa) e a auditoria "quem emitiu esta nota?" responderia errado.
      [COL_ORIGEM]: origem,
      [COL_NFSE_AUTO_JOB_ID]: nfseAutoJobId,
    };

    /**
     * Grava a linha da emissão, seja qual for o desfecho.
     *
     * O `.eq("status", ...)` no UPDATE é guarda de corrida: só sobrescreve a
     * linha que ainda está no estado que esperávamos. Uma nota que virou
     * autorizada entre a leitura e a escrita NUNCA é rebaixada por aqui.
     *
     * O retry sem a coluna do cTribMun cobre a janela de deploy em que a edge
     * já subiu e a migration não: perder um campo OPCIONAL é muito melhor que
     * perder o registro de uma nota que já foi enviada ao fisco.
     */
    const persistirLinha = async (
      extra: Record<string, unknown>,
    ): Promise<
      { row: Record<string, any> | null; err: { message: string } | null }
    > => {
      if (alvoId) {
        const payload: Record<string, unknown> = {
          ...camposComuns,
          ...vinculoParcela,
          ...autoriaSeVazia,
          ...extra,
          updated_at: new Date().toISOString(),
        };
        const runUpdate = (p: Record<string, unknown>) => {
          const base = supabase
            .from("nfse_emissions")
            .update(p)
            .eq("id", alvoId)
            .eq("company_id", companyId);
          return (emissionId
            ? base.eq("status", "rascunho")
            : base.in("status", [...STATUS_DE_TENTATIVA_FALHA]))
            .select("*")
            .maybeSingle();
        };
        return await rodarTolerandoColunaAusente(runUpdate, payload);
      }

      // STANDALONE: sem service_order_id. `financial_transaction_id` fica null
      // no caminho manual e carrega a PARCELA no caminho automático.
      const payload: Record<string, unknown> = {
        company_id: companyId,
        financial_transaction_id: null,
        ...camposComuns,
        ...vinculoParcela,
        [COL_CREATED_BY]: autorUserId,
        ...extra,
      };
      const runInsert = (p: Record<string, unknown>) =>
        supabase.from("nfse_emissions").insert(p).select("*").single();
      return await rodarTolerandoColunaAusente(runInsert, payload);
    };

    /**
     * Registra a TENTATIVA que não virou nota.
     *
     * ⚠️ Isto existe por causa de um diagnóstico real: quando a emissão falha, o
     * usuário levava um toast e a nota SUMIA — sem rastro de que tentou nem do
     * motivo. Foi a resposta crua guardada em `nfse_events` que permitiu
     * descobrir a origem de uma falha de roteamento fiscal. Sem linha, aquele
     * diagnóstico seria impossível.
     *
     * Não pode derrubar a resposta ao usuário: falha ao registrar vai para o log
     * e o erro original segue seu caminho.
     */
    const registrarTentativaFalha = async (err: unknown): Promise<void> => {
      const recusa = ehRecusaDeDocumento(err);
      const statusFalha = recusa
        ? NFSE_STATUS.REJEITADA
        : NFSE_STATUS.CONFIRMACAO_PENDENTE;
      const codigo = err instanceof NfseProviderError ? clean(err.codigo) : "";
      // Mesma mensagem PT-BR que o usuário vê na tela — a linha não pode contar
      // uma história diferente do toast.
      const mensagem = err instanceof NfseProviderError
        ? friendlyFiscalMessage(err.codigo, err.message)
        : "A emissão não foi confirmada pelo portal fiscal. O sistema vai conferir antes de permitir novo envio.";

      try {
        const { row, err: erroGravacao } = await persistirLinha({
          status: statusFalha,
          error_message: mensagem,
          ...(emissionId ? { emitida_em: new Date().toISOString() } : {}),
        });

        if (erroGravacao || !row) {
          console.error(`${TAG} falha ao registrar tentativa`, {
            company_id: logId(companyId),
            status: statusFalha,
            message: erroGravacao?.message ?? "linha não persistida",
          });
          return;
        }

        // A resposta CRUA do motor é o ouro do diagnóstico. Fica no evento
        // (append-only), nunca na tela.
        await supabase.from("nfse_events").insert({
          nfse_emission_id: row.id,
          company_id: companyId,
          event_type: statusFalha,
          status: statusFalha,
          payload: {
            codigo: codigo || null,
            mensagem,
            motor: engine.nome,
            raw: err instanceof NfseProviderError ? (err.raw ?? null) : null,
          },
        });
      } catch (erroInterno) {
        console.error(`${TAG} falha ao registrar tentativa`, {
          company_id: logId(companyId),
          message: (erroInterno as Error)?.message ?? String(erroInterno),
        });
      }
    };

    // ---- Entrega ao motor próprio.
    //
    // ⚠️ `companyId` e `fiscal` saem da MESMA iteração e da MESMA leitura: o
    // `fiscal` acima foi lido com `.eq("company_id", companyId)`. É isso que
    // impede, por construção, assinar a nota de uma empresa com o certificado
    // de outra (ver o cabeçalho de `emitirNfseAutorizada`).
    const ctx: NfseProviderCtx = {
      supabase,
      companyId,
      fiscal: fiscal as Record<string, unknown>,
      contextoAuditoria,
    };

    let resultado: NfseResultado;
    try {
      resultado = await engine.emitir(ctx, {
        idempotencyKey,
        dps: {
          idDps,
          serieDps,
          numeroDps,
          dataCompetencia,
          codigoMunicipioEmissor,
          tipoInscricaoPrestador,
          inscricaoFederalPrestador: cnpjPrestador,
          opSimpNac,
          regApTribSN,
          emailPrestador: clean(companyRow?.email) || null,
        },
        tomador: {
          tipoInscricao: tomadorTipoInscricao,
          inscricaoFederal: tomadorDocumento,
          razaoSocial: razaoSocialTomador,
          email: emailTomador || undefined,
          // Endereço do CLIENTE (nunca do prestador). Vai no XML quando disponível.
          endereco: enderecoTomador,
        },
        intermediario: intermediarioPayload,
        servico: {
          codigoServico,
          codigoNbs,
          municipioIncidencia,
          discriminacao,
          codigoTributacaoMunicipal: codigoTributacaoMunicipal || undefined,
          documentoResponsabilidadeTecnica:
            documentoResponsabilidadeTecnica || undefined,
          documentoReferencia: documentoReferencia || undefined,
          informacoesComplementares: informacoesComplementares || undefined,
        },
        valores,
        ibsCbs: ibsCbs
          ? {
            ...ibsCbs,
            consumidorFinal: ibsCbs.consumidorFinal as "0" | "1",
            destinatarioDiferente: ibsCbs.destinatarioDiferente as "0" | "1",
          }
          : undefined,
      });
    } catch (err) {
      // Recusa da prefeitura / falha do motor: a TENTATIVA não pode sumir.
      // O número de DPS já foi consumido e continua consumido — buraco na
      // numeração de DPS não é infração; perder o registro da tentativa é que
      // deixa o cliente (e nós) sem diagnóstico.
      if (deveRegistrarTentativa(err)) await registrarTentativaFalha(err);
      // A resposta ao usuário continua sendo a do catch externo (PT-BR amigável).
      throw err;
    }

    const referencia = resultado.referencia ?? null;
    const requisicaoId = resultado.requisicaoId ?? null;
    const statusRecebido = resultado.status || NFSE_STATUS.PENDENTE;
    const statusTerminal = new Set<string>([
      NFSE_STATUS.AUTORIZADA,
      NFSE_STATUS.REJEITADA,
      NFSE_STATUS.CANCELADA,
    ]).has(statusRecebido);
    // O motor não pode promover para terminal sem indicar que recebeu a
    // comprovação oficial. Isso protege inclusive integrações que mudem seu
    // payload sem aviso.
    const status = statusTerminal && resultado.confirmadoPeloFisco !== true
      ? NFSE_STATUS.CONFIRMACAO_PENDENTE
      : statusRecebido;

    // ---- Motor síncrono: a nota já volta autorizada, com
    // número e chave. Gravar agora evita a janela em que a tela mostra
    // "autorizada" sem número até alguém consultar o status.
    const dadosAutorizacao: Record<string, unknown> = {};
    if (status === NFSE_STATUS.AUTORIZADA) {
      if (resultado.numero) dadosAutorizacao.numero_nfse = resultado.numero;
      if (resultado.chaveAcesso) {
        dadosAutorizacao.chave_acesso = resultado.chaveAcesso;
      }
      if (resultado.protocolo) dadosAutorizacao.protocolo = resultado.protocolo;
      dadosAutorizacao.emitida_em = resultado.emitidaEm ||
        new Date().toISOString();
    }

    // ---- Grava a emissão (company_id carimbado — RLS exige).
    const { row: emission, err: insertErr } = await persistirLinha({
      status,
      referencia_fiscal: referencia,
      requisicao_fiscal_id: requisicaoId,
      // Retentativa que agora deu certo: o motivo da falha anterior sai da linha.
      error_message: null,
      status_fiscal_confirmado: resultado.confirmadoPeloFisco === true,
      status_fiscal_confirmado_em: resultado.confirmadoPeloFisco === true
        ? new Date().toISOString()
        : null,
      status_fiscal_fonte: resultado.confirmadoPeloFisco === true
        ? (resultado.evidenciaFiscal?.fonte ?? "consulta_fiscal")
        : null,
      status_fiscal_evidencia: resultado.confirmadoPeloFisco === true
        ? (resultado.evidenciaFiscal ?? null)
        : null,
      // Mantém o comportamento histórico: rascunho que vira emissão carimba a
      // data; emissão standalone só carimba quando o fisco já autorizou.
      ...(emissionId ? { emitida_em: new Date().toISOString() } : {}),
      ...dadosAutorizacao,
    });

    if (insertErr || !emission) {
      // Corrida: outra emissão com a mesma chave entrou em paralelo → devolve a existente.
      const { data: raced } = await supabase
        .from("nfse_emissions")
        .select("*")
        .eq("company_id", companyId)
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();
      if (raced) {
        // A linha pode ser uma TENTATIVA que falhou (rejeitada/falhou), não uma
        // nota emitida — dizer "já emitida" nesse caso seria mentira na tela.
        const racedFalhou = STATUS_DE_TENTATIVA_FALHA.has(
          clean(raced.status).toLowerCase(),
        );
        return jsonResponse(
          {
            emission: raced,
            already_emitted: !racedFalhou,
            message: racedFalhou
              ? "Já existe uma tentativa registrada para este cliente e valor. Confira o motivo na lista de notas."
              : "Nota fiscal já emitida.",
          },
          200,
        );
      }
      console.error(`${TAG} persist error`, {
        company_id: logId(companyId),
        message: insertErr?.message ?? "row not persisted",
      });
      return jsonResponse(
        {
          error: "persist_failed",
          message:
            "A nota foi enviada para emissão, mas houve falha ao registrá-la. Consulte o status antes de tentar de novo.",
          referencia_fiscal: referencia,
        },
        500,
      );
    }

    // ---- Guarda do documento fiscal (best-effort; a nota já foi autorizada,
    // falha aqui só gera log e o XML continua no evento abaixo).
    if (status === NFSE_STATUS.AUTORIZADA) {
      await guardarXmlFiscal(supabase, companyId, emission.id, resultado.xml, TAG);
    }

    // ---- Evento de auditoria.
    await supabase.from("nfse_events").insert({
      nfse_emission_id: emission.id,
      company_id: companyId,
      event_type: "emitida",
      status,
      payload: resultado.raw ?? null,
    });

    return jsonResponse(
      {
        emission,
        already_emitted: false,
        message: "Nota fiscal enviada para emissão. Acompanhe o status.",
        ...(resultado.orientacao ? { orientacao: resultado.orientacao } : {}),
      },
      202,
    );
  } catch (err) {
    // Erro do motor: mensagem amigável PT-BR (friendlyFiscalMessage).
    const providerResp = providerErrorResponse(err, { friendly: true });
    if (providerResp) return providerResp;

    console.error(`${TAG} unexpected error`, {
      message: (err as Error)?.message ?? String(err),
    });
    return jsonResponse(
      {
        error: "internal_error",
        message: "Falha inesperada ao emitir a nota fiscal. Tente novamente.",
      },
      500,
    );
  }
}
