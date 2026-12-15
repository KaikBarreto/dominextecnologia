/**
 * Tipos compartilhados do stepper de Nova Nota.
 * Espelha o contrato canônico da emissão compartilhada entre Dominex e
 * EcoSistema. Valores tributários são sempre absolutos em R$, salvo campos
 * explicitamente nomeados como alíquota/percentual.
 */

import type { Customer } from '@/types/database';

/** Como o tomador/intermediário chegou nesta nota (etapa Pessoas). */
export type NfsePartyEntryMode = 'cadastro' | 'manual';

/**
 * Subconjunto de Customer necessário como tomador/intermediário da NFS-e.
 *
 * `partyEntryMode` ausente ou `'cadastro'` = veio de um `Customer` real
 * (selecionado ou criado via quick-create). `'manual'` = dados avulsos
 * digitados nesta nota (id `''`), que NÃO viram cadastro em `customers`.
 *
 * Batizado de `partyEntryMode` (não `origin`) de propósito: `Customer.origin`
 * já existe e significa outra coisa (canal de captação do lead — "Site",
 * "Indicação" etc.); reusar o nome quebraria a atribuição direta de um
 * `Customer` pra este tipo (o TS reclamaria de `string` vs. o literal union).
 *
 * `partyEntryMode: 'manual'` é enviado pra edge como `tomadorAvulso`/
 * `intermediarioAvulso` (migration 20260906210000 — `nfse-save-draft`/
 * `nfse-emit` aceitam `customerId` XOR o avulso, nunca os dois). Endereço do
 * avulso é TUDO OU NADA (validado no client em `NovaNotaModal.pessoasErrors`
 * — `enderecoAvulsoIncompleto` — espelhando `common.ts` da edge).
 *
 * Intermediário (`'cadastro'` OU `'manual'`) usa o mesmo bloco de pessoa do
 * tomador e é enviado ao motor fiscal quando informado.
 */
export type NfseCustomer = Pick<
  Customer,
  | 'id'
  | 'name'
  | 'company_name'
  | 'nome_fantasia'
  | 'document'
  | 'email'
  | 'address'
  | 'address_number'
  | 'complement'
  | 'neighborhood'
  | 'city'
  | 'state'
  | 'zip_code'
  | 'ibge_municipality_code'
  | 'inscricao_municipal'
> & {
  partyEntryMode?: NfsePartyEntryMode;
};

/**
 * Situação do ISSQN (layout nacional da NFS-e).
 * '1' = Operação tributada normalmente
 * '2' = Exportação de serviço
 * '3' = Imunidade
 * '4' = Não incidência
 */
export type TribIssqn = '1' | '2' | '3' | '4';

/**
 * Tipo de retenção do ISSQN (tabela do layout nacional da NFS-e).
 * '1' = NÃO retido (caso mais comum — o prestador recolhe o ISS)
 * '2' = retido pelo tomador
 * '3' = retido pelo intermediário
 */
export type TpRetIssqn = '1' | '2' | '3';

/** Estado da etapa Serviço. */
export interface NfseServicoState {
  /**
   * Tipo de serviço escolhido no seletor do topo da etapa (id de `service_types`).
   * Serve só de atalho de preenchimento e memória visual do que foi puxado —
   * a emissão continua usando os códigos abaixo, que seguem editáveis.
   * Vazio = nenhum serviço puxado (preenchimento manual).
   */
  serviceTypeId: string;
  /** Código de tributação / serviço (cTribNac — 6 dígitos). */
  codigoServico: string;
  /**
   * Código de tributação municipal (cTribMun — 3 dígitos).
   * Complementa o cTribNac: a prefeitura registra o serviço como
   * cTribNac + cTribMun (ex.: "14.01.01.001"). Vazio = herda do tipo de
   * serviço no momento da emissão. Sem ele a prefeitura pode recusar a nota.
   */
  codigoTributacaoMunicipal: string;
  /** Código NBS (Nomenclatura Brasileira de Serviços). */
  codigoNbs: string;
  /** Código IBGE do município de incidência. */
  municipioIncidenciaIbge: string;
  /** Nome do município de incidência (UX only). */
  municipioIncidenciaNome: string;
  /** Situação do ISSQN. */
  tribIssqn: TribIssqn;
  /** Discriminação do serviço (aparece na nota — obrigatória). */
  discriminacao: string;
  documentoResponsabilidadeTecnica: string;
  documentoReferencia: string;
  pedidoB2b: string;
}

/** Estado da etapa Valores. Valores monetários são absolutos em R$. */
export interface NfseValoresState {
  /** Valor bruto do serviço (> 0 pra emitir). */
  valorServico: number;
  /** Alíquota de ISS em % (ex.: 3 = 3%). */
  aliquotaIssqn: number;
  /** Tipo de retenção do ISS. */
  tpRetIssqn: TpRetIssqn;
  /** PIS retido em R$ (valor absoluto, não %). */
  valorPis: number;
  /** COFINS retido em R$ (valor absoluto, não %). */
  valorCofins: number;
  /** CSLL retido em R$ (valor absoluto, não %). */
  valorCsll: number;
  valorInss: number;
  valorIrrf: number;
  deducoes: number;
  descontoCondicionado: number;
  descontoIncondicionado: number;
  /**
   * Percentual total de tributos do Simples Nacional (%).
   * Opcional — só informado quando a empresa está no Simples.
   */
  percentualTribSn: number;
}

export interface NfseIbsCbsState {
  ativo: boolean;
  codigoIndicadorOperacao: string;
  cst: string;
  classificacaoTributaria: string;
  consumidorFinal: '0' | '1';
  destinatarioDiferente: '0' | '1';
}

/** Resultado do cálculo de impostos da nota. */
export interface NfseTaxResult {
  /** valorServico − deduções − desconto incondicionado. */
  baseCalculo: number;
  /** baseCalculo × aliquotaIssqn/100 (2 casas). */
  issValor: number;
  /** PIS + COFINS + CSLL + INSS + IRRF (R$). */
  totalRetencoesFederais: number;
  /**
   * valorServico − desconto incondicionado − retenções − ISS quando retido.
   */
  valorLiquido: number;
}

/** Props de rascunho inicial (Onda 3 — reabrir rascunho existente). */
export interface NfseInitialDraft {
  id: string;
  /** Emitente gravado no rascunho (múltiplas configurações fiscais). */
  fiscalConfigId?: string | null;
  customerId?: string | null;
  intermediarioCustomerId?: string | null;
  dataCompetencia?: string | null;
  regimeApuracao?: string | null;
  servico?: Partial<NfseServicoState>;
  valores?: Partial<NfseValoresState>;
  ibsCbs?: Partial<NfseIbsCbsState>;
}

export { nfseIbsCbsCompleto, nfseIbsCbsPelaMetade } from '../../../../supabase/functions/_shared/nfse-ibscbs-classificacao';
