import { inboundAdjustmentSource } from '../_shared/goods-inbound-adjustment.ts';
import { goodsReadinessIssues } from '../_shared/fiscal-goods-readiness.ts';
import { goodsNumberCollision, goodsOutcome, goodsRejectionMessage, goodsTransmissionNeverArrived, sourceFinancialsMatch } from "../_shared/fiscal-goods-policy.ts";
import {
  isGoodsFinalConsumerCompatible,
  resolveGoodsFinalConsumer,
} from "../_shared/fiscal-goods-final-consumer.ts";
import {
  authorizeFiscalGoodsIssuer,
  corsHeaders,
  jsonResponse,
} from "../_shared/fiscal-goods-auth.ts";
import type { NfseProviderCtx } from "../_shared/nfse-provider.ts";
import {
  NfeMotorError,
  authorizeNfe,
  consultNfe,
  nfeServiceStatus,
  prepareNfe,
  prepareNfeCancellation,
  renderNfeDanfe,
  transmitNfeCancellation,
} from "../_shared/nfe-client.ts";
import { danfeAppearanceOf, danfeFileName, ensureDanfeVariant, type DanfeAppearance } from "../_shared/danfe-appearance.ts";
import {
  NfceMotorError,
  authorizeNfce,
  consultNfce,
  prepareNfce,
  prepareNfceCancellation,
  transmitNfceCancellation,
} from "../_shared/nfce-client.ts";
import {
  additionalIssuerIdentity,
  FiscalConfigError,
  fiscalConfigRpcParam,
  incompleteIssuerMessage,
  isDefaultFiscalConfig,
  loadFiscalConfig,
  loadFiscalConfigForDocument,
  parseFiscalConfigId,
} from "../_shared/fiscal-config.ts";
import {
  caminhoIbsCbsDaMercadoria,
  cstPisCofinsNaVigencia,
  ibsCbsDoItemDaMercadoria,
  problemaDoCstIbsCbsDoItem,
  simplesComOpcaoNaMercadoria,
  totaisIbsCbsDaMercadoria,
  TP_REGIME_IBSCBS_SIMPLES_REGIME_REGULAR,
  type TotaisIbsCbsDoItem,
} from "../_shared/goods-ibscbs.ts";

import { GoodsAdjustmentError, adjustmentInvoice, adjustmentRule, bindGoodsAdjustment, prefillGoodsAdjustment, validateGoodsAdjustment, type GoodsAdjustment } from '../_shared/goods-adjustments.ts';
import { aplicarNotaCreditoDebitoNoPayload } from '../_shared/nfe-nota-credito-debito.ts';
import { dataDeVigenciaDaNota } from '../_shared/ibscbs-aliquotas.ts';
type JsonObject = Record<string, unknown>;
const object = (value: unknown): JsonObject =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
const text = (value: unknown, max = 500) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const digits = (value: unknown) => text(value).replace(/\D/g, "");
const number = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const money = (value: number) => Math.round(value * 100) / 100;
const SAFE_FISCAL_MESSAGE_CODES = new Set([
  "dados_invalidos",
  "certificado_invalido",
  "documento_rejeitado",
]);
function safeFiscalMessage(error: NfeMotorError | NfceMotorError): string | null {
  const message = text(error.message, 1500);
  if (!SAFE_FISCAL_MESSAGE_CODES.has(error.code) || !message) return null;
  if (/SQLSTATE|constraint|public\.|rpc|supabase|token|certificate_ref|235\d\d|42\w{3}/i.test(message)) {
    return null;
  }
  return message;
}
const uuid = (value: unknown) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    text(value),
  )
    ? text(value)
    : null;
const asRows = (value: unknown): JsonObject[] =>
  Array.isArray(value) ? value.map(object) : [];

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value as JsonObject)
      .sort()
      .map(
        (key) => `${JSON.stringify(key)}:${stable((value as JsonObject)[key])}`,
      )
      .join(",")}}`;
  return JSON.stringify(value);
}
async function sha256(value: unknown): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(stable(value)),
  );
  return Array.from(new Uint8Array(bytes))
    .map((entry) => entry.toString(16).padStart(2, "0"))
    .join("");
}

function persistableJson<T>(value: T): T {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new Error("Valor fiscal não serializável.");
  return JSON.parse(serialized) as T;
}

class GoodsDocumentError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 422,
    public diagnostic: JsonObject = {},
  ) {
    super(message);
    this.name = "GoodsDocumentError";
  }
}

interface NormalizedDraft {
  id: string | null;
  adjustment?: GoodsAdjustment;
  model: 55 | 65;
  direction: "entrada" | "saida";
  stockId: string | null;
  seriesId: string | null;
  carrierId: string | null;
  environment: "homologacao" | "producao" | null;
  sourceType: "manual" | "pdv_sale" | "pdv_purchase" | "inventory_purchase";
  sourceId: string | null;
  nature: string;
  finalConsumer: boolean;
  party: JsonObject | null;
  items: JsonObject[];
  payments: JsonObject[];
  freightMode: number;
  notes: string;
}

export function normalizeDraft(raw: unknown): NormalizedDraft {
  const draft = object(raw);
  const model = Number(draft.model);
  const direction = draft.direction === "entrada" ? "entrada" : "saida";
  const sourceType = [
    "manual",
    "pdv_sale",
    "pdv_purchase",
    "inventory_purchase",
  ].includes(text(draft.sourceType))
    ? (text(draft.sourceType) as NormalizedDraft["sourceType"])
    : "manual";
  if (model !== 55 && model !== 65) throw new Error("Modelo fiscal inválido.");
  if (model === 65 && direction !== "saida")
    throw new Error("NFC-e aceita somente operação de saída.");
  if (direction === "saida" && !["manual", "pdv_sale"].includes(sourceType))
    throw new Error("A origem escolhida não pertence a uma operação de saída.");
  if (
    direction === "entrada" &&
    !["manual", "pdv_purchase", "inventory_purchase"].includes(sourceType)
  )
    throw new Error(
      "A origem escolhida não pertence a uma operação de entrada.",
    );
  const partySource = object(draft.party);
  const party = Object.keys(partySource).length
    ? {
        id: uuid(partySource.id),
        name: text(partySource.name, 120),
        document: digits(partySource.document),
        stateRegistration: digits(partySource.stateRegistration),
        email: text(partySource.email, 160),
        address: text(partySource.address, 120),
        addressNumber: text(partySource.addressNumber, 20),
        complement: text(partySource.complement, 60),
        neighborhood: text(partySource.neighborhood, 60),
        city: text(partySource.city, 60),
        state: text(partySource.state, 2).toUpperCase(),
        zipCode: digits(partySource.zipCode),
        municipalityCode: digits(partySource.municipalityCode),
      }
    : null;
  const finalConsumer = resolveGoodsFinalConsumer({
    model,
    direction,
    stateRegistration: party?.stateRegistration,
    requested: draft.finalConsumer,
  });
  if (asRows(draft.items).length > 990 || asRows(draft.payments).length > 100)
    throw new GoodsDocumentError('invalid_draft', 'Revise a quantidade de itens e formas de pagamento da nota.');
  const items = asRows(draft.items)
    .map((item, index) => {
      const quantity = number(item.quantity);
      const unitPrice = number(item.unitPrice);
      const discount = number(item.discount);
      return {
        id: uuid(item.id) ?? crypto.randomUUID(),
        sourceItemId: uuid(item.sourceItemId),
        inventoryId: uuid(item.inventoryId),
        ...(draft.adjustment ? {referenceItem:Number(item.referenceItem)} : {}),
        description: text(item.description, 120) || `Item ${index + 1}`,
        quantity,
        unitPrice,
        discount,
        total: money(quantity * unitPrice - discount),
        unit: text(item.unit, 6).toUpperCase(),
        ncm: digits(item.ncm),
        cest: digits(item.cest),
        gtin: digits(item.gtin),
        origin: digits(item.origin),
        cfopEntryInternal: digits(item.cfopEntryInternal),
        cfopEntryInterstate: digits(item.cfopEntryInterstate),
        cfopExitInternal: digits(item.cfopExitInternal),
        cfopExitInterstate: digits(item.cfopExitInterstate),
        icmsCode: digits(item.icmsCode),
        icmsRate: number(item.icmsRate),
        icmsReductionRate: number(item.icmsReductionRate),
        pisCst: digits(item.pisCst),
        pisRate: number(item.pisRate),
        cofinsCst: digits(item.cofinsCst),
        cofinsRate: number(item.cofinsRate),
        ipiCst: digits(item.ipiCst),
        ipiRate: number(item.ipiRate),
        taxUnit: text(item.taxUnit, 6).toUpperCase(),
        ibsCbsCst: text(item.ibsCbsCst, 6),
      };
    });
  const payments = asRows(draft.payments)
    .map((entry) => ({
      method: digits(entry.method).slice(0, 2),
      amount: money(number(entry.amount)),
      change: money(number(entry.change)),
      deferred: entry.deferred === true,
    }));
  return {
    ...(draft.adjustment ? {adjustment: { purpose:Number(object(draft.adjustment).purpose) as 5|6,type:text(object(draft.adjustment).type,2),sourceId:uuid(object(draft.adjustment).sourceId) || "", origin:object(draft.adjustment).origin==='received'?'received' as const:'issued' as const,onlyIbsCbs:object(draft.adjustment).onlyIbsCbs===true,referenceKey:digits(object(draft.adjustment).referenceKey)} } : {}),
    id: uuid(draft.id),
    model,
    direction,
    stockId: uuid(draft.stockId),
    seriesId: model === 55 ? uuid(draft.seriesId) : null,
    carrierId: model === 55 ? uuid(draft.carrierId) : null,
    environment:
      draft.environment === "producao"
        ? "producao"
        : draft.environment === "homologacao"
          ? "homologacao"
          : null,
    sourceType,
    sourceId: sourceType === "manual" ? null : uuid(draft.sourceId),
    nature: text(draft.nature, 60),
    finalConsumer,
    party,
    items,
    payments,
    freightMode: Number.isInteger(Number(draft.freightMode))
      ? Number(draft.freightMode)
      : 9,
    notes: text(draft.notes, 2000),
  };
}

function validation(
  draft: NormalizedDraft,
  companyState: string,
  taxRegime: string,
): string[] {
  const errors: string[] = [];
  if (!draft.stockId) errors.push("Selecione o local de estoque da operação.");
  if (!draft.nature) errors.push("Informe a natureza da operação.");
  if (!isGoodsFinalConsumerCompatible({
    model: draft.model,
    direction: draft.direction,
    stateRegistration: draft.party?.stateRegistration,
    requested: draft.finalConsumer,
  })) errors.push("Destinatário sem inscrição estadual precisa ser consumidor final.");
  if (!draft.items.length) errors.push("Adicione ao menos um item.");
  if (
    draft.model === 55 &&
    (!draft.party || ![11, 14].includes(digits(draft.party.document).length))
  )
    errors.push("Informe o CPF/CNPJ do parceiro.");
  if (draft.model === 65 && draft.party && ![11,14].includes(digits(draft.party.document).length))
    errors.push('Informe um CPF/CNPJ válido ou remova a identificação do consumidor.');
  if (
    draft.model === 55 && draft.party &&
    (!text(draft.party.name) || !text(draft.party.address) ||
      !text(draft.party.neighborhood) ||
      !text(draft.party.city) ||
      !/^[A-Z]{2}$/.test(text(draft.party.state)) ||
      digits(draft.party.municipalityCode).length !== 7)
  )
    errors.push(
      'Complete o endereço fiscal do parceiro, inclusive município IBGE.',
    );
  for (const [index, item] of draft.items.entries()) {
    const prefix = `Item ${index + 1}`;
    const gross = money(number(item.quantity) * number(item.unitPrice));
    if (number(item.quantity) <= 0)
      errors.push(`${prefix}: quantidade inválida.`);
    if (number(item.unitPrice) < 0)
      errors.push(`${prefix}: valor unitário inválido.`);
    if (number(item.discount) < 0 || number(item.discount) > gross)
      errors.push(
        `${prefix}: desconto não pode ser negativo nem superar o valor bruto.`,
      );
    if (digits(item.ncm).length !== 8)
      errors.push(`${prefix}: NCM precisa ter 8 dígitos.`);
    if (!/^[0-8]$/.test(digits(item.origin)))
      errors.push(`${prefix}: origem da mercadoria inválida.`);
    const interstate =
      draft.model === 55 && !!draft.party && !!text(draft.party.state) && text(draft.party.state) !== companyState;
    const cfop =
      draft.direction === "entrada"
        ? text(interstate ? item.cfopEntryInterstate : item.cfopEntryInternal)
        : text(interstate ? item.cfopExitInterstate : item.cfopExitInternal);
    if (!/^\d{4}$/.test(cfop))
      errors.push(
        `${prefix}: CFOP ${interstate ? "interestadual" : "interno"} ausente.`,
      );
    const icmsCode = digits(item.icmsCode);
    const simple = taxRegime === "simples_nacional";
    const supportedIcms = simple
      ? ["102", "103", "300", "400"]
      : ["00", "40", "41", "50", "90"];
    if (!adjustmentRule(draft)?.somenteIbsCbs && !supportedIcms.includes(icmsCode)) {
      errors.push(
        `${prefix}: ${simple ? "CSOSN" : "CST"} ${icmsCode || "vazio"} ainda exige configuração tributária adicional.`,
      );
    }
    if (
      !/^\d{2}$/.test(digits(item.pisCst)) ||
      !/^\d{2}$/.test(digits(item.cofinsCst))
    )
      errors.push(`${prefix}: CST de PIS/COFINS inválido.`);
    if (digits(item.pisCst) === "03" || digits(item.cofinsCst) === "03")
      errors.push(
        `${prefix}: CST 03 de PIS/COFINS exige alíquota por quantidade, ainda não informada neste cadastro.`,
      );
    if (!text(item.taxUnit) && !text(item.unit))
      errors.push(`${prefix}: unidade tributável ausente.`);
  }
  const total = money(
    draft.items.reduce((sum, item) => sum + number(item.total), 0),
  );
  const paid = money(
    draft.payments.reduce(
      (sum, entry) => sum + number(entry.amount) - number(entry.change),
      0,
    ),
  );
  if (!draft.payments.length)
    errors.push("Informe ao menos um meio de pagamento.");
  if (
    draft.payments.some(
      (entry) =>
        !/^\d{2}$/.test(text(entry.method)) ||
        number(entry.amount) < 0 ||
        number(entry.change) < 0,
    )
  )
    errors.push("Há um meio de pagamento ou valor inválido.");
  if (draft.model === 65 && Math.abs(total - paid) > 0.009)
    errors.push(
      "Pagamentos menos troco precisam fechar exatamente com o total da NFC-e.",
    );
  return errors;
}

function tax(
  cst: string,
  rate: number,
  reduction: number,
  baseValue: number,
  kind: "icms" | "pis" | "cofins",
) {
  const exempt =
    kind === "icms"
      ? ["40", "41", "50", "102", "103", "300", "400"]
      : ["04", "05", "06", "07", "08", "09", "49"];
  if (exempt.includes(cst))
    return kind === "icms" ? { origem: "0", cst } : { cst };
  const base = money(baseValue * (1 - Math.max(0, reduction) / 100));
  if (!(rate > 0))
    throw new Error(
      `A alíquota de ${kind.toUpperCase()} é obrigatória para o código ${cst}.`,
    );
  return kind === "icms"
    ? {
        origem: "0",
        cst,
        baseCalculo: {
          modalidadeDeterminacao: 3,
          percentualReducao: reduction || 0,
          valor: base,
        },
        aliquota: rate,
        valor: money((base * rate) / 100),
      }
    : {
        cst,
        baseCalculo: { valor: base },
        aliquota: rate,
        valor: money((base * rate) / 100),
      };
}

export function buildMotorDocument(
  draft: NormalizedDraft,
  company: JsonObject,
  fiscal: JsonObject,
  series: number,
  numberValue: number,
  issueDateOverride?: string,
) {
  const companyState = text(company.state, 2).toUpperCase();
  const totalProducts = money(
    draft.items.reduce(
      (sum, item) => sum + number(item.quantity) * number(item.unitPrice),
      0,
    ),
  );
  const totalDiscount = money(
    draft.items.reduce((sum, item) => sum + number(item.discount), 0),
  );
  let totalIcms = 0;
  let baseIcms = 0;
  let totalPis = 0;
  let totalCofins = 0;
  let totalIpi = 0;
  // REFORMA TRIBUTÁRIA: quem leva o grupo de IBS/CBS e o CST de PIS/Cofins dependem do
  // regime e da DATA DE EMISSÃO (regras em `_shared/goods-ibscbs.ts`). Para nota datada
  // de 2026 nada muda, e o documento sai byte a byte como antes: a recuperação de
  // rascunhos antigos reconstrói este objeto e compara o hash.
  const issueDate = text(issueDateOverride) || new Date().toISOString();
  const regraAjuste = adjustmentRule(draft);
  const vigenciaDaNota = dataDeVigenciaDaNota({dataEmissao:issueDate,finalidade:draft.adjustment?.purpose,tipoNotaCredito:draft.adjustment?.purpose===5?draft.adjustment.type:null,tipoNotaDebito:draft.adjustment?.purpose===6?draft.adjustment.type:null,chavesReferenciadas:draft.adjustment?.referenceKey?[draft.adjustment.referenceKey]:[]});
  const contextoIbsCbs = {
    regime: text(fiscal.regime_tributario),
    direction: draft.adjustment ? "saida" : draft.direction,
    adjustment: !!draft.adjustment,
    issueDate:vigenciaDaNota,
    fiscal,
  };
  const caminhoIbsCbs = caminhoIbsCbsDaMercadoria(contextoIbsCbs);
  const totaisIbsCbsDosItens: TotaisIbsCbsDoItem[] = [];
  let temGrupoDoSimples = false;
  const errosAjuste = validateGoodsAdjustment(draft,company);
  if(errosAjuste.length) throw new GoodsAdjustmentError(errosAjuste.join(" "));
  if(draft.adjustment && caminhoIbsCbs === "simples_das") throw new GoodsAdjustmentError("Ajustes com o grupo próprio do Simples ainda dependem de validação fiscal. Consulte o contador.");
  const items = draft.items.map((item, index) => {
    const grossValue = money(number(item.quantity) * number(item.unitPrice));
    const netValue = money(grossValue - number(item.discount));
    const interstate =
      draft.model === 55 && !!draft.party && !!text(draft.party.state) && text(draft.party.state) !== companyState;
    const cfop =
      draft.direction === "entrada"
        ? text(interstate ? item.cfopEntryInterstate : item.cfopEntryInternal)
        : text(interstate ? item.cfopExitInterstate : item.cfopExitInternal);
    const icms: JsonObject = regraAjuste?.somenteIbsCbs ? {} : tax(
      digits(item.icmsCode),
      number(item.icmsRate),
      number(item.icmsReductionRate),
      netValue,
      "icms",
    );
    const pis: JsonObject = regraAjuste?.somenteIbsCbs ? {} : tax(
      cstPisCofinsNaVigencia(digits(item.pisCst), contextoIbsCbs),
      number(item.pisRate),
      0,
      netValue,
      "pis",
    );
    const cofins: JsonObject = regraAjuste?.somenteIbsCbs ? {} : tax(
      cstPisCofinsNaVigencia(digits(item.cofinsCst), contextoIbsCbs),
      number(item.cofinsRate),
      0,
      netValue,
      "cofins",
    );
    if (caminhoIbsCbs !== "sem_grupo") {
      const problema = problemaDoCstIbsCbsDoItem(item.ibsCbsCst, `Item ${index + 1}`);
      if (problema) throw new Error(problema);
    }
    const ibsCbs = ibsCbsDoItemDaMercadoria(contextoIbsCbs, caminhoIbsCbs, netValue);
    if (ibsCbs) {
      totaisIbsCbsDosItens.push(ibsCbs.totais);
      if ("simplesNacional" in ibsCbs.ibscbs) temGrupoDoSimples = true;
    }
    totalIcms += number(icms.valor);
    baseIcms += number(object(icms.baseCalculo).valor);
    totalPis += number(pis.valor);
    totalCofins += number(cofins.valor);
    const ipiCst = digits(item.ipiCst);
    const ipi = ipiCst
      ? {
          cst: ipiCst,
          baseCalculo: netValue,
          aliquota: number(item.ipiRate),
          valor: money((netValue * number(item.ipiRate)) / 100),
        }
      : null;
    totalIpi += number(ipi?.valor);
    return {
      codigo: text(item.inventoryId) || String(index + 1),
      descricao: text(item.description),
      ncm: digits(item.ncm),
      cfop,
      unidade: {
        comercial: text(item.unit) || text(item.taxUnit),
        tributavel: text(item.taxUnit) || text(item.unit),
      },
      quantidade: {
        comercial: number(item.quantity),
        tributavel: number(item.quantity),
      },
      valorUnitario: {
        comercial: number(item.unitPrice),
        tributavel: number(item.unitPrice),
      },
      valor: grossValue,
      valorDesconto: number(item.discount) || undefined,
      ...(ibsCbs?.codigoAtividadeSimples ? { codigoAtividadeSimples: ibsCbs.codigoAtividadeSimples } : {}),
      ...(regraAjuste?.tipo.referencia === "item" ? {dfeReferenciado:{chaveAcesso:draft.adjustment!.referenceKey,numero:Number(item.referenceItem)}} : {}),
      tributos: {
        icms: { ...icms, origem: digits(item.origin) },
        pis,
        cofins,
        ...(ipi ? { ipi } : {}),
        ...(ibsCbs ? { ibscbs: ibsCbs.ibscbs } : {}),
      },
    };
  });
  const party = draft.party;
  const destination = party
    ? {
        cpfCnpj: digits(party.document),
        razaoSocial: text(party.name),
        indicadorInscricaoEstadual: digits(party.stateRegistration) ? 1 : 9,
        inscricaoEstadual: digits(party.stateRegistration) || undefined,
        ...((draft.model === 55 || (text(party.address) && text(party.neighborhood) && text(party.city) && text(party.state) && digits(party.municipalityCode).length === 7)) ? { endereco: {
          logradouro: text(party.address),
          numero: text(party.addressNumber) || "S/N",
          complemento: text(party.complement) || undefined,
          bairro: text(party.neighborhood),
          codigoCidade: digits(party.municipalityCode),
          descricaoCidade: text(party.city),
          estado: text(party.state),
          cep: digits(party.zipCode),
        }} : {}),
      }
    : undefined;
  const document = {
    invoice: {
      environment: text(fiscal.fiscal_ambiente) || "homologacao",
      issue_date: issueDate,
      invoice_type: draft.direction,
      status: "emitida",
    },
    fiscal_config: {
      cnpj: digits(company.document),
      inscricao_estadual: digits(fiscal.inscricao_estadual),
      razao_social: text(company.name),
      nome_fantasia: text(company.trade_name) || text(company.name),
      regime_tributario: text(fiscal.regime_tributario),
      is_simples_nacional:
        text(fiscal.regime_tributario) === "simples_nacional",
      uf: companyState,
      logradouro: text(company.address),
      numero: text(company.address_number) || "S/N",
      complemento: text(company.complement),
      bairro: text(company.neighborhood),
      cidade: text(company.city),
      cep: digits(company.zip_code),
      codigo_ibge: digits(fiscal.municipio_ibge),
    },
    payload: {
      numero: numberValue,
      serie: series,
      presencial: draft.model === 65 ? 1 : 0,
      consumidorFinal: draft.finalConsumer,
      natureza: draft.nature,
      saida: draft.direction === "saida",
      finalidade: 1,
      // Simples que optou por pagar IBS/CBS por fora do DAS (NT 2026.005, tpRegimeIBSCBS).
      ...(caminhoIbsCbs === "integral" && simplesComOpcaoNaMercadoria(contextoIbsCbs)
        ? { tipoRegimeIbsCbs: TP_REGIME_IBSCBS_SIMPLES_REGIME_REGULAR }
        : {}),
      emitente: {
        cpfCnpj: digits(company.document),
        inscricaoEstadual: digits(fiscal.inscricao_estadual),
      },
      ...(destination ? { destinatario: destination } : {}),
      itens: items,
      total: {
        baseCalculoIcms: money(baseIcms),
        valorIcms: money(totalIcms),
        valorProdutosServicos: totalProducts,
        valorDesconto: totalDiscount,
        valorPis: money(totalPis),
        valorCofins: money(totalCofins),
        valorIpi: money(totalIpi),
        valorNfe: money(totalProducts - totalDiscount + totalIpi),
        valorAproximadoTributos: 0,
        ...(totaisIbsCbsDosItens.length
          ? totaisIbsCbsDaMercadoria(totaisIbsCbsDosItens, temGrupoDoSimples)
          : {}),
      },
      pagamentos: draft.payments.map((entry) => ({
        aVista: entry.deferred !== true,
        meio: text(entry.method),
        valor: number(entry.amount),
        ...(text(entry.method) === '99' ? { descricaoMeio: 'Outros' } : {}),
      })),
      ...(draft.model === 65
        ? {
            troco: money(
              draft.payments.reduce(
                (sum, entry) => sum + number(entry.change),
                0,
              ),
            ),
          }
        : {}),
      transporte: { modalidadeFrete: draft.freightMode },
      informacoesAdicionais: draft.notes || undefined,
    },
  };
  if(regraAjuste) {
    if(regraAjuste.tipo.referencia === 'cabecalho') (document.payload as JsonObject).notaReferenciada={nfe:[{chave:draft.adjustment!.referenceKey}]};
    const erros=aplicarNotaCreditoDebitoNoPayload(document.payload,regraAjuste);
    if(erros.length)throw new GoodsAdjustmentError(erros.join(' '));
    document.payload.pagamentos=[{aVista:true,meio:'90',valor:0}];
  }
  return document;
}

type GoodsAuth = Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true };

/**
 * Emitente da operação. Converte erro de emitente no erro do módulo.
 * `requireActive`: emissão e rascunho novo. Documento existente usa
 * `loadDocumentFiscal` (o emitente gravado, mesmo inativo).
 */
async function loadGoodsFiscal(auth: GoodsAuth, fiscalConfigId: string | null, requireActive: boolean): Promise<JsonObject | null> {
  try {
    return await loadFiscalConfig(auth.supabase, auth.companyId, fiscalConfigId, { requireActive });
  } catch (error) {
    if (error instanceof FiscalConfigError) throw new GoodsDocumentError(error.code, error.message, error.status);
    throw error;
  }
}
async function loadDocumentFiscal(auth: GoodsAuth, row: JsonObject): Promise<JsonObject | null> {
  try {
    return await loadFiscalConfigForDocument(auth.supabase, auth.companyId, row);
  } catch (error) {
    if (error instanceof FiscalConfigError) throw new GoodsDocumentError(error.code, error.message, error.status);
    throw error;
  }
}
/** `fiscal_config_id` pedido pelo cliente (corpo ou rascunho). Inválido = 400. */
function requestedFiscalConfig(body: JsonObject): { explicit: boolean; id: string | null } {
  const draft = object(body.draft);
  const raw = 'fiscal_config_id' in body ? body.fiscal_config_id
    : 'fiscal_config_id' in draft ? draft.fiscal_config_id
    : 'fiscalConfigId' in draft ? draft.fiscalConfigId
    : undefined;
  try {
    return { explicit: raw !== undefined, id: parseFiscalConfigId(raw) };
  } catch (error) {
    if (error instanceof FiscalConfigError) throw new GoodsDocumentError(error.code, error.message, error.status);
    throw error;
  }
}
/** Filtro da linha de company_nfe_settings/company_nfce_settings DO emitente. */
type IssuerFilterable = { eq: (column: string, value: string) => unknown; is: (column: string, value: null) => unknown };
/** Filtra a linha de configuração de NF-e/NFC-e do emitente (sem emitente = empresa sem configuração fiscal). */
function forIssuer<Q>(query: Q, fiscal: JsonObject | null): Q {
  const id = text(fiscal?.id);
  const filterable = query as unknown as IssuerFilterable;
  return (id ? filterable.eq('fiscal_config_id', id) : filterable.is('fiscal_config_id', null)) as Q;
}
function loadIssuerSettings(auth: GoodsAuth, model: 55 | 65, fiscal: JsonObject | null) {
  return forIssuer(auth.supabase.from(model === 55 ? 'company_nfe_settings' : 'company_nfce_settings').select('*').eq('company_id', auth.companyId), fiscal).maybeSingle();
}
/** Adicional sem identidade completa vira a primeira pendência, com mensagem clara. */
function issuerIdentityIssues(fiscal: JsonObject | null, company: JsonObject) {
  if (!fiscal || isDefaultFiscalConfig(fiscal)) return [];
  const complete = digits(company.document).length === 14 && !!text(company.name) && !!text(company.address) &&
    !!text(company.neighborhood) && !!text(company.city) && /^[A-Z]{2}$/.test(text(company.state)) && digits(company.zip_code).length === 8;
  return complete ? [] : [{ code: 'issuer_incomplete', message: incompleteIssuerMessage(fiscal), section: 'empresa' as const }];
}

/**
 * Identidade do emitente. Principal: `companies` + `company_settings`, como
 * sempre. Adicional: colunas próprias da config fiscal.
 */
async function loadGoodsIssuer(auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true }, fiscal: JsonObject | null = null): Promise<JsonObject> {
  if (fiscal && !isDefaultFiscalConfig(fiscal)) return additionalIssuerIdentity(fiscal);
  const [canonicalResult, settingsResult] = await Promise.all([
    auth.supabase.from('companies').select('cnpj,name,address,address_number,street_number,complement,neighborhood,city,state,zip_code').eq('id', auth.companyId).maybeSingle(),
    auth.supabase.from('company_settings').select('name,address,address_number,complement,neighborhood,city,state,zip_code').eq('company_id', auth.companyId).maybeSingle(),
  ]);
  if (canonicalResult.error || !canonicalResult.data || settingsResult.error) throw new Error('Não foi possível identificar o emitente desta empresa.');
  const canonical = object(canonicalResult.data); const settings = object(settingsResult.data);
  const issuer: JsonObject = { document: digits(canonical.cnpj) };
  for (const key of ['name','address','address_number','complement','neighborhood','city','state','zip_code']) issuer[key] = text(settings[key]) || text(canonical[key]);
  issuer.address_number = text(issuer.address_number) || text(canonical.street_number);
  return issuer;
}

const ISSUER_LOGO_MAX_BYTES = 512_000;
/**
 * Logomarca do emitente para o DANFE, em base64. Lê só o arquivo da própria empresa
 * no bucket público de logos (nunca busca URL arbitrária) e só aceita PNG ou JPEG
 * dentro do limite do motor. Qualquer falha vira "sem logo": o DANFE não depende dela.
 */
async function issuerLogoBase64(auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true }): Promise<string | null> {
  try {
    const settings = await auth.supabase.from('company_settings').select('logo_url').eq('company_id', auth.companyId).maybeSingle();
    const url = text(object(settings.data).logo_url, 1000);
    const prefix = `${(Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '')}/storage/v1/object/public/company-logos/`;
    if (settings.error || !url.startsWith(prefix)) return null;
    const path = decodeURIComponent(url.slice(prefix.length).split(/[?#]/)[0]);
    if (!path || path.split('/').includes('..')) return null;
    const file = await auth.supabase.storage.from('company-logos').download(path);
    if (file.error || !file.data || file.data.size > ISSUER_LOGO_MAX_BYTES) return null;
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (!png && !jpeg) return null;
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    return btoa(binary);
  } catch {
    return null;
  }
}

/**
 * Aparência do DANFE escolhida pela empresa (só NF-e 55). Estética apenas: qualquer
 * falha de leitura (inclusive coluna ainda ausente) vira `padrao`, nunca erro.
 */
async function issuerDanfeAppearance(auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true }, fiscal: JsonObject | null): Promise<DanfeAppearance> {
  try {
    const result = await forIssuer(auth.supabase.from('company_nfe_settings').select('danfe_appearance').eq('company_id', auth.companyId), fiscal).maybeSingle();
    return result.error ? 'padrao' : danfeAppearanceOf(object(result.data).danfe_appearance);
  } catch {
    return 'padrao';
  }
}

interface GoodsDocumentFence { operationId:string; status:string; updatedAt:string }
interface ActiveGoodsDocument { id:string; table:'nfe_documents'|'nfce_documents'; events:'nfe_events'|'nfce_events'; fence:GoodsDocumentFence }
function goodsDocumentFence(row:JsonObject):GoodsDocumentFence {
  const operationId=text(row.operation_id);const status=text(row.status);const updatedAt=text(row.updated_at);
  if(!operationId || !status || !updatedAt)throw new GoodsDocumentError('document_changed','A situação fiscal mudou. Consulte esta mesma nota para atualizar os dados antes de continuar.',409);
  return {operationId,status,updatedAt};
}
async function storeGoodsDocument(auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true }, table: string, id: string, patch: JsonObject, fence:GoodsDocumentFence):Promise<GoodsDocumentFence> {
  const stored = await auth.supabase.from(table).update(patch).eq('id',id).eq('company_id',auth.companyId)
    .eq('operation_id',fence.operationId).eq('status',fence.status).eq('updated_at',fence.updatedAt)
    .select('id,operation_id,status,updated_at').maybeSingle();
  if(stored.error)throw new GoodsDocumentError('persistence_failed','Não foi possível registrar a operação fiscal com segurança. Consulte esta mesma nota antes de tentar novamente.',503);
  if(!stored.data)throw new GoodsDocumentError('document_changed','A situação fiscal mudou. Consulte esta mesma nota para atualizar os dados antes de continuar.',409);
  return goodsDocumentFence(object(stored.data));
}
async function storeGoodsEvent(auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true }, table: string, event: JsonObject) {
  const stored = await auth.supabase.from(table).insert(event);
  if (stored.error) throw new GoodsDocumentError('persistence_failed','Não foi possível registrar toda a evidência fiscal. Consulte esta mesma nota para atualizar os dados.',503);
}

async function officialArtifacts(auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true }, model: 55 | 65, documentId: string, official: JsonObject, danfeAppearance: DanfeAppearance = 'padrao') {
  const patch: JsonObject = {};
  const xml = typeof official.xmlProcessado === 'string' ? official.xmlProcessado : '';
  const pdf = official[model === 65 ? 'danfceBase64' : 'danfeBase64'];
  // Conteúdo endereçado por hash: resposta antiga não substitui arquivo já vinculado por outra revisão.
  const artifactVersion=await sha256({xml,pdf:typeof pdf==='string'?pdf:''});
  const artifactBase=`${auth.companyId}/${model}/${documentId}/artifacts/${artifactVersion}`;
  if (xml) {
    const path = `${artifactBase}/processado.xml`;
    const saved = await auth.supabase.storage.from('fiscal-artifacts').upload(path, new Blob([xml], {type:'application/xml'}), {upsert:true,contentType:'application/xml'});
    if (saved.error) throw new Error('Não foi possível guardar o XML fiscal confirmado. Consulte esta nota novamente.');
    patch.processed_xml_path = path;
    const facts=await auth.supabase.rpc('fiscal_goods_rtc_xml',{p_xml:xml});
    if(facts.error)throw new Error('Não foi possível registrar os totais oficiais. Consulte esta nota novamente.');
    patch.ibscbs_facts=facts.data;
  }
  if (typeof pdf === 'string' && pdf) {
    // A aparência fica no nome: `danfe.pdf` (padrão) ou `danfe.clara.pdf`. NFC-e não tem opção.
    const path = `${artifactBase}/${model === 65 ? 'danfce.pdf' : danfeFileName(danfeAppearance)}`;
    const saved = await auth.supabase.storage.from('fiscal-artifacts').upload(path, Uint8Array.from(atob(pdf), c => c.charCodeAt(0)), {upsert:true,contentType:'application/pdf'});
    if (saved.error) throw new Error('Não foi possível guardar o documento auxiliar. Consulte esta nota novamente.');
    patch[model === 65 ? 'danfce_pdf_path' : 'danfe_pdf_path'] = path;
  }
  const proof = object(official.prova);
  if (/^[0-9]{15}$/.test(text(proof.protocol))) patch.protocol = text(proof.protocol);
  return patch;
}

async function receivedAdjustmentSource(auth:GoodsAuth,a:GoodsAdjustment):Promise<JsonObject> {
  const {data,error}=await auth.supabase.from('inbound_nfe').select('*').eq('id',a.sourceId).eq('company_id',auth.companyId).maybeSingle();
  if(error || !data)throw new GoodsDocumentError('adjustment_source_missing','Nota original não encontrada nesta empresa.',404);
  const fiscal=await loadGoodsFiscal(auth,uuid(data.fiscal_config_id),true);
  const issuer=await loadGoodsIssuer(auth,fiscal);
  return inboundAdjustmentSource({...data,fiscal_config_id:fiscal?.id},digits(issuer.document));
}

async function adjustmentSource(auth: GoodsAuth, a:GoodsAdjustment):Promise<JsonObject> {
  if(!uuid(a.sourceId)) throw new GoodsDocumentError('invalid_adjustment','Escolha a nota original do ajuste.');
  if(a.origin==='received') return await receivedAdjustmentSource(auth,a);
  const {data,error}=await auth.supabase.from('nfe_documents').select('*').eq('id',a.sourceId).eq('company_id',auth.companyId).maybeSingle();
  if(error || !data)throw new GoodsDocumentError('adjustment_source_missing','Nota original não encontrada nesta empresa.',404);
  return object(data);
}

async function saveDraft(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  draft: NormalizedDraft,
  requested: { explicit: boolean; id: string | null } = { explicit: false, id: null },
) {
  const table = draft.model === 55 ? "nfe_documents" : "nfce_documents";
  const common: JsonObject = {
    company_id: auth.companyId,
    stock_id: draft.stockId,
    source_type: draft.sourceType,
    source_id: draft.sourceId,
    draft_payload: draft,
    created_by: auth.userId,
    status: "draft",
    customer_id: draft.direction === "saida" ? uuid(draft.party?.id) : null,
  };
  if (draft.environment) {
    common.environment = draft.environment === "producao" ? 1 : 2;
  }
  if (draft.model === 55) {
    common.direction = draft.direction;
    common.supplier_id =
      draft.direction === "entrada" ? uuid(draft.party?.id) : null;
  } else {
    common.order_id = draft.sourceType === "pdv_sale" ? draft.sourceId : null;
  }
  if (!draft.id && draft.sourceId) {
    const existing = await auth.supabase.from(table).select('*')
      .eq('company_id', auth.companyId).eq('source_type', draft.sourceType).eq('source_id', draft.sourceId)
      .not('status', 'in', '(cancelled,rejected)').maybeSingle();
    if (existing.error) throw new Error('Não foi possível consultar a nota vinculada à venda.');
    if (existing.data) draft.id = text(existing.data.id);
  }
  let current: JsonObject | null = null;
  if (draft.id) {
    const existing = await auth.supabase.from(table).select('*').eq('id', draft.id).eq('company_id', auth.companyId).maybeSingle();
    if (existing.error || !existing.data) throw new Error('Nota não encontrada nesta empresa.');
    if (existing.data.source_type !== draft.sourceType || existing.data.source_id !== draft.sourceId) throw new Error('A origem de uma nota já salva não pode ser alterada.');
    if (existing.data.status !== 'draft') return object(existing.data);
    current = object(existing.data);
  }
  // Emitente do rascunho: pedido explícito → o já gravado no rascunho → principal.
  // Sempre por id + company_id do token; emitente inativo não recebe rascunho.
  const fiscal = await loadGoodsFiscal(
    auth,
    requested.explicit ? requested.id : uuid(current?.fiscal_config_id),
    true,
  );
  // Número já reservado pertence à sequência do CNPJ que o reservou: trocar de
  // emitente depois disso emitiria com o número de outro CNPJ.
  if (current && number(current.number) > 0 && uuid(current.fiscal_config_id) && text(fiscal?.id) &&
    uuid(current.fiscal_config_id) !== text(fiscal?.id)) {
    throw new GoodsDocumentError('issuer_locked', 'Esta nota já tem numeração reservada para outro emitente. Cancele-a e crie uma nova nota para emitir por outro CNPJ.', 409);
  }
  if(draft.adjustment) { const source=await adjustmentSource(auth,draft.adjustment); if(text(source.fiscal_config_id)!==text(fiscal?.id)) throw new GoodsDocumentError("issuer_mismatch","O ajuste precisa usar o emitente da nota original."); }
  if (text(fiscal?.id)) common.fiscal_config_id = text(fiscal?.id);
  if (draft.model === 65) {
    // UF e série DO EMITENTE serão resolvidas no servidor antes da preparação.
    const config = await forIssuer(auth.supabase.from("company_nfce_settings").select("uf,series").eq("company_id", auth.companyId), fiscal).maybeSingle();
    if (!config.data?.uf) throw new Error("Configure a UF de emissão nas Configurações Fiscais.");
    common.uf = config.data.uf;
    common.series = config.data.series;
  }
  if (draft.id) {
    const { data, error } = await auth.supabase
      .from(table)
      .update(common)
      .eq("id", draft.id)
      .eq("company_id", auth.companyId)
      .eq("status", "draft")
      .select("*")
      .maybeSingle();
    if (error || !data)
      throw new Error("O rascunho não foi encontrado ou já saiu da edição.");
    return data as JsonObject;
  }
  const { data, error } = await auth.supabase
    .from(table)
    .insert(common)
    .select("*")
    .single();
  if (error?.code === '23505' && draft.sourceId) {
    const existing = await auth.supabase.from(table).select('*').eq('company_id', auth.companyId).eq('source_type', draft.sourceType).eq('source_id', draft.sourceId)
      .not('status', 'in', '(cancelled,rejected)').maybeSingle();
    if (!existing.error && existing.data) return object(existing.data);
  }
  if (error || !data)
    throw new Error(
      error?.code === "23505"
        ? "Esta venda ou compra já está vinculada a outra nota ativa."
        : "Não foi possível salvar o rascunho.",
    );
  return data as JsonObject;
}

async function assertFiscalStock(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  draft: NormalizedDraft,
) {
  if (!draft.stockId) {
    throw new GoodsDocumentError('stock_required', 'Selecione o local de estoque da operação.');
  }
  const [stock, access] = await Promise.all([
    auth.supabase.from('stocks').select('id').eq('id', draft.stockId)
      .eq('company_id', auth.companyId).is('customer_id', null).maybeSingle(),
    auth.supabase.rpc('can_access_stock', {
      _user_id: auth.userId,
      _stock_id: draft.stockId,
    }),
  ]);
  if (stock.error || !stock.data || access.error || access.data !== true) {
    throw new GoodsDocumentError('stock_forbidden', 'O local de estoque não está disponível para seu acesso.', 403);
  }
  if (draft.sourceType === 'manual') return;
  if (!draft.sourceId) {
    throw new GoodsDocumentError('source_invalid', 'Selecione uma venda ou compra válida para importar.');
  }

  let inheritedStockId: string | null = null;
  if (draft.sourceType === 'pdv_sale') {
    const source = await auth.supabase.from('pdv_orders').select('stock_id')
      .eq('id', draft.sourceId).eq('company_id', auth.companyId).maybeSingle();
    if (source.error) throw new Error('Não foi possível validar o local da venda importada.');
    inheritedStockId = uuid(source.data?.stock_id);
  } else {
    const source = await auth.supabase.from('compra_ordens')
      .select('compras!inner(stock_id)').eq('id', draft.sourceId)
      .eq('company_id', auth.companyId).maybeSingle();
    if (source.error) throw new Error('Não foi possível validar o local da compra importada.');
    inheritedStockId = uuid(object(source.data?.compras).stock_id);
  }
  if (!inheritedStockId || inheritedStockId !== draft.stockId) {
    throw new GoodsDocumentError(
      'stock_source_mismatch',
      'O local de estoque da nota precisa ser o mesmo da venda ou compra importada.',
      409,
    );
  }
}

async function assertSourceBelongsToCompany(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  draft: NormalizedDraft,
) {
  const permission = await auth.supabase.rpc('fiscal_goods_user_can_access_source', {
    p_user_id: auth.userId, p_company_id: auth.companyId, p_source_type: draft.sourceType, p_source_id: draft.sourceId,
  });
  if (permission.error || permission.data !== true) throw new GoodsDocumentError('source_forbidden', 'Esta venda ou compra não está disponível para seu acesso fiscal.', 403);
  if (draft.party?.id) {
    const partner = await auth.supabase.from(draft.direction === 'entrada' ? 'suppliers' : 'customers').select('id').eq('id', draft.party.id).eq('company_id', auth.companyId).maybeSingle();
    if (partner.error || !partner.data) throw new Error('Parceiro não encontrado nesta empresa.');
  }
  const inventoryIds = [...new Set(draft.items.map(i => i.inventoryId).filter(Boolean))];
  if (inventoryIds.length) {
    const inventory = await auth.supabase.from('inventory').select('id').eq('company_id', auth.companyId).in('id', inventoryIds);
    if (inventory.error || inventory.data?.length !== inventoryIds.length) throw new Error('Um material não está disponível nesta empresa.');
  }
  if (draft.sourceType === "manual") return;
  if (!draft.sourceId)
    throw new Error("Selecione uma venda ou compra válida para importar.");

  if (draft.sourceType === "pdv_sale") {
    const readiness = await auth.supabase.rpc('fiscal_goods_sale_ready', { p_company: auth.companyId, p_order: draft.sourceId });
    if (readiness.error || readiness.data !== true) throw new GoodsDocumentError('source_not_ready', 'A venda precisa estar confirmada nesta empresa antes da emissão.', 403);
    const { data } = await auth.supabase
      .from("pdv_orders")
      .select("id,total")
      .eq("id", draft.sourceId)
      .eq("company_id", auth.companyId)
      .neq("status", "cancelado")
      .maybeSingle();
    if (!data)
      throw new Error(
        "A venda importada não foi encontrada nesta empresa ou foi cancelada.",
      );
    const [items, payments] = await Promise.all([
      auth.supabase.from('pdv_order_items').select('id,inventory_id,quantity,unit_price,total,discount_amount').eq('company_id', auth.companyId).eq('order_id', draft.sourceId).order('sort_order',{ascending:true}).order('id',{ascending:true}),
      auth.supabase.from('pdv_order_payments').select('method,amount,change_amount,contract_version,coverage_status').eq('company_id', auth.companyId).eq('order_id', draft.sourceId),
    ]);
    const covered = asRows(payments.data).filter(p => p.contract_version !== 2 || p.coverage_status === 'authorized');
    if (items.error || payments.error || !sourceFinancialsMatch(draft, number(data.total), asRows(items.data), covered))
      throw new GoodsDocumentError('source_mismatch', 'Os itens, descontos e pagamentos precisam corresponder à venda concluída. Importe novamente.');
    return;
  }

  const { data } = await auth.supabase
    .from("compra_ordens")
    .select("id, compra_id, compras!inner(cash_session_id)")
    .eq("id", draft.sourceId)
    .eq("company_id", auth.companyId)
    .neq("status", "cancelada")
    .maybeSingle();
  const purchase = object(data);
  const compras = object(purchase.compras);
  const fromPdv = !!compras.cash_session_id;
  if (!data || (draft.sourceType === "pdv_purchase") !== fromPdv) {
    throw new Error(
      "A compra importada não foi encontrada na origem escolhida para esta empresa.",
    );
  }
}

async function assertFiscalCatalogsBelongToCompany(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  draft: NormalizedDraft,
  fiscal?: JsonObject | null,
) {
  if (draft.model !== 55) return;
  if (draft.seriesId) {
    // Série é numeração POR CNPJ: com o emitente conhecido, ela tem de ser dele.
    let seriesQuery = auth.supabase.from('nfe_series').select('id,direction,active')
      .eq('id', draft.seriesId).eq('company_id', auth.companyId);
    if (fiscal !== undefined) seriesQuery = forIssuer(seriesQuery, fiscal);
    const series = await seriesQuery.maybeSingle();
    const allowedDirections = draft.direction === 'entrada' ? ['entrada', 'ambos'] : ['saida', 'ambos'];
    if (series.error || !series.data || series.data.active !== true || !allowedDirections.includes(text(series.data.direction))) {
      throw new GoodsDocumentError('series_forbidden', fiscal !== undefined ? 'A série escolhida não está ativa para esta operação ou não pertence a este emitente.' : 'A série escolhida não está ativa para esta operação ou não pertence à empresa.', 403);
    }
  }
  if (draft.carrierId) {
    const carrier = await auth.supabase.from('fiscal_goods_carriers').select('id,active')
      .eq('id', draft.carrierId).eq('company_id', auth.companyId).maybeSingle();
    if (carrier.error || !carrier.data || carrier.data.active !== true) {
      throw new GoodsDocumentError('carrier_forbidden', 'A transportadora escolhida não está ativa ou não pertence à empresa.', 403);
    }
  }
}

const outcomeStatus = goodsOutcome;

const documentTable = (model: 55 | 65) =>
  model === 55 ? "nfe_documents" : "nfce_documents";
const eventTable = (model: 55 | 65) =>
  model === 55 ? "nfe_events" : "nfce_events";

async function fiscalContext(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  audit: string,
  row: JsonObject,
) {
  // Emitente GRAVADO no documento (certificado e CNPJ de quem emitiu).
  const data = await loadDocumentFiscal(auth, row);
  if (!data)
    throw new Error(
      "As configurações fiscais da empresa não foram encontradas.",
    );
  const fiscal = object(data);
  return {
    fiscal,
    ctx: {
      supabase: auth.supabase,
      companyId: auth.companyId,
      fiscal,
      contextoAuditoria: audit,
    } as NfseProviderCtx,
  };
}

async function storedSignedXml(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  path: unknown,
) {
  const normalizedPath = text(path, 1000);
  if (!normalizedPath || !normalizedPath.startsWith(`${auth.companyId}/`) || normalizedPath.split('/').includes('..')) return null;
  const { data, error } = await auth.supabase.storage
    .from("fiscal-artifacts")
    .download(normalizedPath);
  if (error || !data) return null;
  return await data.text();
}

async function transmitSavedGoods(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & {ok:true}, model:55|65,
  row:JsonObject, ctx:NfseProviderCtx, signedXml:string,
  setActive:(document:ActiveGoodsDocument|null,started?:boolean)=>void,
  options:{freshKey?:boolean}={},
) {
  const table=documentTable(model);const events=eventTable(model);const id=text(row.id);const operationId=text(row.operation_id);
  // Chave gerada nesta mesma chamada e nunca enviada: não há o que consultar na SEFAZ antes.
  // Em SP, consultar chave inexistente a cada emissão devolve 656 (Consumo Indevido) e a
  // recusa deixava a nota "incerta" sem nada ter sido transmitido. Aqui só o status do
  // serviço é conferido; fora de 107 a nota continua assinada e nada é enviado. A retomada
  // (reenvio da MESMA chave) não passa por aqui e mantém a consulta prévia do motor.
  const preChecked=model===55 && options.freshKey===true;
  if(preChecked){
    const service=await nfeServiceStatus(ctx,{uf:text(row.uf).toUpperCase()}).catch(()=>null);
    const serviceCstat=text(object(service).cstat);
    if(serviceCstat!=='107')throw new GoodsDocumentError('sefaz_indisponivel','A SEFAZ não está recebendo NF-e agora. A nota não foi enviada; use "Continuar emissão" em alguns minutos.',503,{stage:'service_status',cstat:serviceCstat||null});
  }
  const claim=await auth.supabase.from(table).update({status:'transmitting'}).eq('id',id).eq('company_id',auth.companyId).eq('operation_id',operationId).eq('status','signed').eq('updated_at',text(row.updated_at)).select('id,operation_id,status,updated_at').maybeSingle();
  if(claim.error)throw new GoodsDocumentError('persistence_failed','Não foi possível iniciar a emissão com segurança. Consulte esta mesma nota.',503);
  if(!claim.data)throw new GoodsDocumentError('document_changed','A situação fiscal mudou. Consulte esta mesma nota para atualizar os dados antes de continuar.',409);
  const transmissionFence=goodsDocumentFence(object(claim.data));
  setActive({id,table,events,fence:transmissionFence},true);
  const input={operationId,snapshotHash:text(row.snapshot_hash),uf:text(row.uf).toUpperCase(),key:digits(row.access_key),batchId:String(row.number).slice(-15),signedXml};
  const logoBase64=model===55?await issuerLogoBase64(auth):null;
  const danfeAppearance=model===55?await issuerDanfeAppearance(auth,object(ctx.fiscal)):'padrao';
  const official=model===55?await authorizeNfe(ctx,{...input,logoBase64,danfeAppearance,preChecked}):await authorizeNfce(ctx,input);
  let normalized:{status:string;official:string|null}=outcomeStatus(official as JsonObject);
  const officialCstat=text(object(official.resposta).cstat);
  if(normalized.status==='uncertain' && officialCstat==='539'){
    // O número já pertence a outra nota. Confirma que ESTA chave não existe antes de
    // concluir a rejeição; se a consulta falhar, a nota segue incerta e será reconsultada.
    const lookup={uf:input.uf,key:input.key,signedXml};
    const check=await (model===55?consultNfe(ctx,{...lookup,logoBase64}):consultNfce(ctx,lookup)).catch(()=>null);
    if(check && goodsNumberCollision(officialCstat,outcomeStatus(check as JsonObject).official))normalized={status:'rejected',official:null};
  }
  const artifacts=await officialArtifacts(auth,model,id,official as JsonObject,danfeAppearance);
  await storeGoodsDocument(auth,table,id,{
    status:normalized.status,official_status:normalized.official,...artifacts,
    official_checked_at:new Date().toISOString(),authorized_at:normalized.status==='authorized'?new Date().toISOString():null,
    last_error_code:normalized.status==='rejected'?`sefaz_${officialCstat}`:null,
    last_error_message:normalized.status==='rejected'?goodsRejectionMessage(officialCstat):null,
    next_action:normalized.status==='uncertain'?'consultar_sefaz':null,
  },transmissionFence);
  setActive(null);
  await storeGoodsEvent(auth,events,{company_id:auth.companyId,document_id:id,event_type:'authorization_result',status:normalized.status,official_status:normalized.official,cstat:text(object(official.resposta).cstat)||null,message:normalized.status==='authorized'?'Documento autorizado pela SEFAZ.':'Resultado fiscal registrado.',payload:{outcome:official.outcome,recovered:official.recovered,orientacao:official.orientacao}});
  const rejectionCode = normalized.status === 'rejected'
    ? `sefaz_${text(object(official.resposta).cstat)}`
    : null;
  return jsonResponse({
    ok:true,
    id,
    status:normalized.status,
    officialStatus:normalized.official,
    accessKey:input.key,
    ...(rejectionCode ? { rejectionCode } : {}),
  },normalized.status==='authorized'?201:202);
}

async function handleDocumentAction(
  auth: Awaited<ReturnType<typeof authorizeFiscalGoodsIssuer>> & { ok: true },
  body: JsonObject,
  setActive: (
    document: ActiveGoodsDocument | null,
    started?: boolean,
  ) => void,
) {
  const action = text(body.action);
  const model = Number(body.model);
  const documentId = uuid(body.documentId);
  if ((model !== 55 && model !== 65) || !documentId)
    return jsonResponse(
      { error: "invalid_document", message: "Documento fiscal inválido." },
      400,
    );
  const table = documentTable(model);
  const events = eventTable(model);
  const { data, error } = await auth.supabase
    .from(table)
    .select("*")
    .eq("id", documentId)
    .eq("company_id", auth.companyId)
    .maybeSingle();
  if (error || !data)
    return jsonResponse(
      {
        error: "not_found",
        message: "Documento fiscal não encontrado nesta empresa.",
      },
      404,
    );
  const row = object(data);
  const custody = await auth.supabase.rpc('fiscal_goods_user_can_access_source', {
    p_user_id: auth.userId, p_company_id: auth.companyId, p_source_type: row.source_type, p_source_id: row.source_id,
  });
  if (custody.error || custody.data !== true) return jsonResponse({ error: 'forbidden', message: 'Esta nota não está disponível para seu acesso.' }, 403);

  if (action === "artifact") {
    const kind = text(body.kind);
    // XML do evento de cancelamento homologado (exportação contábil). Fica em `events/`
    // e é apontado pelo evento `cancellation_result`; passa pela mesma custódia acima e
    // pela mesma trava de prefixo da empresa e do documento usada no XML da nota.
    if (kind === 'cancel_xml') {
      const cancellation = await auth.supabase.from(events).select('payload')
        .eq('document_id', documentId).eq('company_id', auth.companyId).eq('event_type', 'cancellation_result')
        .order('created_at', { ascending: false }).limit(5);
      const cancelPath = (Array.isArray(cancellation.data) ? cancellation.data : [])
        .map((entry) => text(object(object(entry).payload).processedPath, 1000))
        .find((candidate) => candidate.startsWith(`${auth.companyId}/${model}/${documentId}/events/`) && !candidate.split('/').includes('..'));
      if (row.status !== 'cancelled' || !cancelPath)
        return jsonResponse({ error: 'artifact_not_found', message: 'XML do cancelamento ainda não está disponível para esta nota.' }, 404);
      const signedCancel = await auth.supabase.storage.from('fiscal-artifacts').createSignedUrl(cancelPath, 300);
      if (signedCancel.error || !signedCancel.data?.signedUrl) throw new Error('Não foi possível liberar o arquivo fiscal agora.');
      return jsonResponse({ ok: true, url: signedCancel.data.signedUrl, expiresIn: 300 }, 200);
    }
    const documentFiscal = await loadDocumentFiscal(auth, row);
    if (!['xml','pdf'].includes(kind)) return jsonResponse({error:'invalid_action',message:'Escolha XML ou PDF para abrir o arquivo fiscal.'},400);
    const field =
      kind === "xml"
        ? "processed_xml_path"
        : model === 55
          ? "danfe_pdf_path"
          : "danfce_pdf_path";
    const path = text(row[field], 1000);
    if (!path || !path.startsWith(`${auth.companyId}/${model}/${documentId}/`) || path.split('/').includes('..'))
      return jsonResponse(
        {
          error: "artifact_not_found",
          message: `${kind === "xml" ? "XML" : "PDF"} ainda não está disponível para esta nota.`,
        },
        404,
      );
    // NF-e já autorizada: entrega o DANFE na aparência escolhida hoje, quando difere da
    // do arquivo gravado. Falha em qualquer ponto = segue com o arquivo gravado.
    let servedPath = path;
    if (kind === 'pdf' && model === 55 && row.status === 'authorized') {
      const variant = await ensureDanfeVariant({
        storedPath: path,
        desired: await issuerDanfeAppearance(auth, documentFiscal),
        chave: digits(row.access_key),
        // CNPJ do EMITENTE desta nota (não o da empresa, se for um adicional).
        loadCnpj: async () => digits((await loadGoodsIssuer(auth, documentFiscal)).document),
        tenantId: auth.companyId,
        exists: async (candidate) => {
          const slash = candidate.lastIndexOf('/');
          const name = candidate.slice(slash + 1);
          const listed = await auth.supabase.storage.from('fiscal-artifacts').list(candidate.slice(0, slash), { search: name, limit: 5 });
          return !listed.error && (listed.data ?? []).some((entry) => entry.name === name);
        },
        upload: async (candidate, bytes) => !(await auth.supabase.storage.from('fiscal-artifacts').upload(candidate, bytes, { contentType: 'application/pdf', upsert: true })).error,
        loadXml: () => storedSignedXml(auth, row.processed_xml_path),
        loadLogo: () => issuerLogoBase64(auth),
        render: renderNfeDanfe,
      });
      if (variant && variant.startsWith(`${auth.companyId}/${model}/${documentId}/`) && !variant.split('/').includes('..')) servedPath = variant;
    }
    const { data: signed, error: signedError } = await auth.supabase.storage
      .from("fiscal-artifacts")
      .createSignedUrl(servedPath, 300);
    if (signedError || !signed?.signedUrl)
      throw new Error("Não foi possível liberar o arquivo fiscal agora.");
    return jsonResponse(
      { ok: true, url: signed.signedUrl, expiresIn: 300 },
      200,
    );
  }

  if (action === 'revise') {
    const age=Date.now()-new Date(text(row.updated_at)).getTime();
    const eligible=!row.access_key && (row.status==='rejected' || (row.status==='preparing' && Number.isFinite(age) && age>=300_000));
    if(!eligible)return jsonResponse({error:'revision_blocked',message:'Esta nota ainda exige consulta ou está em processamento. Aguarde antes de revisar.'},409);
    await storeGoodsEvent(auth,events,{company_id:auth.companyId,document_id:documentId,event_type:'draft_revision_requested',status:text(row.status),message:'Revisão solicitada antes de qualquer transmissão.',payload:{operationId:row.operation_id,snapshotHash:row.snapshot_hash}});
    let update=auth.supabase.from(table).update({status:'draft',operation_id:crypto.randomUUID(),snapshot:null,snapshot_hash:null,signed_xml_path:null,last_error_code:null,last_error_message:null,next_action:null})
      .eq('id',documentId).eq('company_id',auth.companyId).eq('status',text(row.status)).eq('operation_id',text(row.operation_id)).is('access_key',null);
    if(row.updated_at)update=update.eq('updated_at',text(row.updated_at));
    const revised=await update.select('id').maybeSingle();
    if(revised.error)throw new GoodsDocumentError('persistence_failed','Não foi possível reabrir este rascunho com segurança. Consulte a nota.',503);
    if(!revised.data)throw new GoodsDocumentError('draft_changed','A nota mudou em outro atendimento. Consulte a situação atual antes de continuar.',409);
    return jsonResponse({ok:true,id:documentId,status:'draft'},200);
  }
  if (action === 'resume') {
    if(row.status!=='signed')return jsonResponse({error:'resume_blocked',message:'Consulte a situação desta nota antes de continuar. Nenhum novo envio foi iniciado.'},409);
    const {fiscal}=await fiscalContext(auth,`retomar_${model}:${documentId}`,row);
    const [company,configResult]=await Promise.all([loadGoodsIssuer(auth,fiscal),loadIssuerSettings(auth,model,fiscal)]);
    if(configResult.error)throw new GoodsDocumentError('readiness_unavailable','Não foi possível conferir a configuração fiscal. Tente novamente.',503);
    const storedDraft = normalizeDraft(row.draft_payload);
    const resumedEnvironment = storedDraft.environment ?? (Number(row.environment) === 1 ? 'producao' : 'homologacao');
    const effectiveFiscal: JsonObject = {
      ...fiscal,
      fiscal_ambiente: resumedEnvironment,
    };
    const issues=[...issuerIdentityIssues(fiscal,company),...goodsReadinessIssues(model,company,effectiveFiscal,object(configResult.data),Deno.env.get('FISCAL_NFCE_PRODUCAO_HABILITADA')==='1')];
    if(issues.length)return jsonResponse({error:issues[0].code,message:issues[0].message},422);
    if(Number(row.environment)!==(resumedEnvironment==='producao'?1:2) || text(row.uf).toUpperCase()!==text(company.state).toUpperCase())throw new GoodsDocumentError('fiscal_context_changed','O ambiente ou a UF mudou desde a preparação. Consulte o suporte antes de continuar.',409);
    const storedSnapshotHash=text(row.snapshot_hash);
    if(!/^[0-9a-f]{64}$/.test(storedSnapshotHash) || digits(row.access_key).length!==44)throw new GoodsDocumentError('snapshot_unavailable','Não foi possível recuperar os dados fiscais preparados. Nenhum novo envio foi iniciado.',409);
    let resumableRow=row;
    const normalizedSnapshotHash=await sha256(row.snapshot);
    if(normalizedSnapshotHash!==storedSnapshotHash){
      // Snapshots anteriores à normalização JSONB foram assinados ainda com campos
      // `undefined`. O PostgREST removeu esses campos ao persistir o JSON, por isso o
      // hash antigo não pode ser validado diretamente após a leitura. A recuperação só
      // é aceita quando duas provas independentes coincidem: o objeto legado reconstruído
      // produz o hash original E sua forma JSON é exatamente o snapshot armazenado.
      const issueDate = text(object(object(row.snapshot).invoice).issue_date);
      const legacyDocument=buildMotorDocument(
        storedDraft,
        company,
        effectiveFiscal,
        number(row.series),
        number(row.number),
        issueDate,
      );
      const persistedLegacy=persistableJson(legacyDocument);
      if(await sha256(legacyDocument)!==storedSnapshotHash || stable(persistedLegacy)!==stable(row.snapshot)){
        throw new GoodsDocumentError('snapshot_unavailable','Não foi possível recuperar os dados fiscais preparados. Nenhum novo envio foi iniciado.',409);
      }
      const fence=goodsDocumentFence(row);
      const normalized=await auth.supabase.from(table).update({snapshot_hash:normalizedSnapshotHash})
        .eq('id',documentId).eq('company_id',auth.companyId).eq('status','signed')
        .eq('operation_id',fence.operationId).eq('updated_at',fence.updatedAt)
        .eq('snapshot_hash',storedSnapshotHash)
        .select('id,operation_id,status,updated_at').maybeSingle();
      if(normalized.error)throw new GoodsDocumentError('persistence_failed','Não foi possível atualizar a prova fiscal com segurança. Consulte esta mesma nota antes de tentar novamente.',503);
      if(!normalized.data)throw new GoodsDocumentError('document_changed','A situação fiscal mudou. Consulte esta mesma nota para atualizar os dados antes de continuar.',409);
      const normalizedFence=goodsDocumentFence(object(normalized.data));
      await storeGoodsEvent(auth,events,{
        company_id:auth.companyId,document_id:documentId,event_type:'legacy_snapshot_hash_normalized',status:'signed',
        message:'Prova de integridade de snapshot legado normalizada antes da retomada.',
        payload:{operationId:fence.operationId,previousSnapshotHash:storedSnapshotHash,snapshotHash:normalizedSnapshotHash},
      });
      resumableRow={...row,snapshot_hash:normalizedSnapshotHash,updated_at:normalizedFence.updatedAt};
    }
    await assertSourceBelongsToCompany(auth, storedDraft);
    await assertFiscalCatalogsBelongToCompany(auth, storedDraft, fiscal);
    const xml=await storedSignedXml(auth,resumableRow.signed_xml_path);
    if(!xml)throw new GoodsDocumentError('snapshot_unavailable','O XML assinado ainda não está disponível. Nenhum novo envio foi iniciado.',409);
    const ctx:NfseProviderCtx={supabase:auth.supabase,companyId:auth.companyId,fiscal:effectiveFiscal,contextoAuditoria:`retomar_${model}:${documentId}`};
    return await transmitSavedGoods(auth,model,resumableRow,ctx,xml,setActive);
  }

  if(action==='cancel' && row.status==='cancelled')return jsonResponse({ok:true,status:'cancelled',existing:true},200);
  if(action==='cancel' && row.status==='cancellation_pending')return jsonResponse({ok:true,status:'cancellation_pending',existing:true,refreshRequired:true},202);
  if(action==='cancel' && row.status!=='authorized')throw new GoodsDocumentError('not_authorized','Consulte a situação desta mesma nota antes de solicitar cancelamento.',409);
  if(action==='consult' && row.status==='cancelled')return jsonResponse({ok:true,status:'cancelled',existing:true},200);
  // Assinada ainda não foi transmitida; uma consulta prematura não pode convertê-la em incerta.
  if(action==='consult' && row.status==='signed')return jsonResponse({ok:true,id:documentId,status:'signed',notTransmitted:true},200);
  const key = digits(row.access_key);
  const uf = text(row.uf, 2).toUpperCase();
  if (key.length !== 44 || !/^[A-Z]{2}$/.test(uf))
    return jsonResponse(
      {
        error: "document_not_transmitted",
        message: "Esta nota ainda não possui chave de acesso para consulta.",
      },
      409,
    );
  const { fiscal, ctx } = await fiscalContext(
    auth,
    `${action}_${model}:${documentId}`,
    row,
  );
  const signedXml = await storedSignedXml(auth, row.signed_xml_path);

  if (action === "consult") {
    const danfeAppearance = model === 55 ? await issuerDanfeAppearance(auth, fiscal) : 'padrao';
    const official =
      model === 55
        ? await consultNfe(ctx, { uf, key, signedXml, logoBase64: await issuerLogoBase64(auth), danfeAppearance })
        : await consultNfce(ctx, { uf, key, signedXml });
    let normalized: { status: string; official: string | null } = outcomeStatus(official as JsonObject);
    let consultedCstat = text(object(official.resposta).cstat);
    if (row.status === 'uncertain' && normalized.status === 'uncertain' && normalized.official === 'nao_localizada') {
      // A SEFAZ não conhece esta chave. O último envio registrado decide o desfecho.
      const prior = await auth.supabase.from(events).select('cstat,created_at')
        .eq('document_id', documentId).eq('company_id', auth.companyId).in('event_type', ['authorization_result', 'authorization_uncertain'])
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      const lastAttempt = prior.error ? {} : object(prior.data);
      const priorCstat = text(lastAttempt.cstat);
      if (goodsNumberCollision(priorCstat, normalized.official)) {
        // Recusado por número já usado (539): não há o que aguardar, a nota foi rejeitada.
        normalized = { status: 'rejected', official: null };
        consultedCstat = priorCstat;
      } else if (signedXml && goodsTransmissionNeverArrived(lastAttempt.created_at, Date.now())) {
        // O envio não chegou. A nota volta a "assinada" para que o MESMO XML possa ser
        // retransmitido pela retomada; nenhum número novo é reservado e nada é reenviado aqui.
        await storeGoodsDocument(auth, table, documentId, {
          status: 'signed', official_status: 'nao_localizada', official_checked_at: new Date().toISOString(),
          last_error_code: null, last_error_message: null, next_action: 'retomar_emissao',
        }, goodsDocumentFence(row));
        await storeGoodsEvent(auth, events, {
          company_id: auth.companyId, document_id: documentId, event_type: 'transmission_not_received',
          status: 'signed', official_status: 'nao_localizada', cstat: consultedCstat || null,
          message: 'A SEFAZ não recebeu esta nota. O mesmo documento pode ser reenviado.',
          payload: { lastAttemptAt: lastAttempt.created_at },
        });
        return jsonResponse({ ok: true, id: documentId, status: 'signed', notTransmitted: true, resendAvailable: true }, 200);
      }
    }
    // Consulta inconclusiva não desfaz estados fiscais já conclusivos nem libera cancelamento em andamento.
    if(row.status==='cancellation_pending' && normalized.status!=='cancelled')return jsonResponse({ok:true,status:'cancellation_pending',existing:true,refreshRequired:true,checkInconclusive:true},202);
    if(row.status==='authorized' && !['authorized','cancelled'].includes(normalized.status))return jsonResponse({ok:true,status:'authorized',existing:true,refreshRequired:true,checkInconclusive:true},202);
    if(row.status==='rejected' && normalized.status==='uncertain')return jsonResponse({ok:true,status:'rejected',existing:true,refreshRequired:true,checkInconclusive:true},202);
    const recoveredArtifacts = await officialArtifacts(auth, model, documentId, official as JsonObject, danfeAppearance);
    const now = new Date().toISOString();
    await storeGoodsDocument(auth, table, documentId, {
        ...recoveredArtifacts,
        status: normalized.status,
        official_status: normalized.official,
        official_checked_at: now,
        authorized_at:
          normalized.status === "authorized"
            ? text(row.authorized_at) || now
            : row.authorized_at,
        cancelled_at:
          normalized.status === "cancelled"
            ? text(row.cancelled_at) || now
            : row.cancelled_at,
        last_error_code: normalized.status === 'rejected' ? `sefaz_${consultedCstat}` : null,
        last_error_message: normalized.status === 'rejected' ? goodsRejectionMessage(consultedCstat) : null,
        next_action:
          normalized.status === "uncertain" ? "consultar_sefaz" : null,
      },goodsDocumentFence(row));
    await storeGoodsEvent(auth, events, {
        company_id: auth.companyId,
        document_id: documentId,
        event_type: "official_consultation",
        status: normalized.status,
        official_status: normalized.official,
        cstat: text(object(official.resposta).cstat) || null,
        message: "Situação consultada diretamente na SEFAZ.",
        payload: { outcome: official.outcome, recovered: official.recovered },
      });
    return jsonResponse(
      {
        ok: true,
        status: normalized.status,
        officialStatus: normalized.official,
      },
      200,
    );
  }

  const reason = text(body.reason, 255);
  if (action !== "cancel" || reason.length < 15)
    return jsonResponse(
      {
        error: "invalid_action",
        message:
          "Informe uma justificativa de cancelamento com pelo menos 15 caracteres.",
      },
      400,
    );
  const before =
    model === 55
      ? await consultNfe(ctx, { uf, key, signedXml })
      : await consultNfce(ctx, { uf, key, signedXml });
  const beforeStatus = outcomeStatus(before as JsonObject);
  if (beforeStatus.status === "cancelled") {
    await storeGoodsDocument(auth, table, documentId, {
        status: "cancelled",
        official_status: "cancelada",
        cancelled_at: new Date().toISOString(),
        official_checked_at: new Date().toISOString(),
      },goodsDocumentFence(row));
    return jsonResponse(
      {
        ok: true,
        status: "cancelled",
        officialStatus: "cancelada",
        recovered: true,
      },
      200,
    );
  }
  if (
    beforeStatus.status !== "authorized" ||
    digits(row.protocol).length !== 15
  ) {
    return jsonResponse(
      {
        error: "not_authorized",
        message:
          "A SEFAZ não confirmou uma nota autorizada com protocolo válido para cancelar.",
      },
      409,
    );
  }
  const cancellationClaim = await auth.supabase.from(table).update({status:'cancellation_pending',next_action:'consultar_sefaz'})
    .eq('id',documentId).eq('company_id',auth.companyId).eq('operation_id',text(row.operation_id)).eq('status','authorized').eq('updated_at',text(row.updated_at)).select('id,operation_id,status,updated_at').maybeSingle();
  if (cancellationClaim.error) throw new Error('Não foi possível iniciar o cancelamento.');
  if (!cancellationClaim.data) throw new GoodsDocumentError('document_changed','A situação fiscal mudou. Consulte esta mesma nota antes de solicitar cancelamento novamente.',409);
  let cancellationFence=goodsDocumentFence(object(cancellationClaim.data));
  setActive({ id: documentId, table, events, fence:cancellationFence }, true);
  const operationId = crypto.randomUUID();
  const snapshotHash = await sha256({
    action: "cancel",
    documentId,
    key,
    reason,
    protocol: row.protocol,
  });
  const input = {
    operationId,
    snapshotHash,
    uf,
    key,
    cnpj: digits(object(fiscal).cnpj || object(fiscal).cpf_cnpj),
    protocol: digits(row.protocol),
    reason,
    occurredAt: new Date().toISOString(),
  };
  // Principal: config sem CNPJ próprio → cadastro da empresa. Adicional: o CNPJ
  // da própria config (o emitente gravado na nota).
  if (input.cnpj.length !== 14) input.cnpj = digits((await loadGoodsIssuer(auth, fiscal)).document);
  if (input.cnpj.length !== 14)
    return jsonResponse(
      {
        error: "issuer_document_required",
        message: "Complete o CNPJ do emitente nas configurações da empresa.",
      },
      422,
    );
  const prepared =
    model === 55
      ? await prepareNfeCancellation(ctx, input)
      : await prepareNfceCancellation(ctx, input);
  const eventPath = `${auth.companyId}/${model}/${documentId}/events/${operationId}/cancelamento-assinado.xml`;
  const signedCancellation = await auth.supabase.storage
    .from("fiscal-artifacts")
    .upload(
      eventPath,
      new Blob([prepared.xmlAssinado], { type: "application/xml" }),
      { upsert: true, contentType: "application/xml" },
    );
  if (signedCancellation.error) throw new GoodsDocumentError('persistence_failed','Não foi possível guardar o cancelamento assinado. Consulte esta mesma nota.',503);
  cancellationFence=await storeGoodsDocument(auth, table, documentId, {
      status: "cancellation_pending",
      next_action: "aguardar_cancelamento",
    },cancellationFence);
  setActive({ id: documentId, table, events, fence:cancellationFence }, true);
  const batchId = String(row.number || 1).slice(-15);
  const result =
    model === 55
      ? await transmitNfeCancellation(ctx, {
          operationId,
          snapshotHash,
          uf,
          batchId,
          signedXml: prepared.xmlAssinado,
        })
      : await transmitNfceCancellation(ctx, {
          operationId,
          snapshotHash,
          uf,
          batchId,
          signedXml: prepared.xmlAssinado,
        });
  const cancellationOutcome = outcomeStatus(result as JsonObject);
  const normalized=cancellationOutcome.status==='cancelled'?cancellationOutcome:{status:'cancellation_pending',official:'aguardando_confirmacao'};
  const now = new Date().toISOString();
  const processedPath = (typeof result.xmlProcessado === "string" ? result.xmlProcessado : "")
    ? `${auth.companyId}/${model}/${documentId}/events/${operationId}/${await sha256(result.xmlProcessado)}/cancelamento-processado.xml`
    : null;
  if (processedPath) {
    const cancellationResult = await auth.supabase.storage
      .from("fiscal-artifacts")
      .upload(
        processedPath,
        new Blob([(typeof result.xmlProcessado === "string" ? result.xmlProcessado : "")], { type: "application/xml" }),
        { upsert: true, contentType: "application/xml" },
      );
    if (cancellationResult.error) throw new GoodsDocumentError('persistence_failed','Não foi possível guardar a confirmação do cancelamento. Consulte esta mesma nota.',503);
  }
  await storeGoodsDocument(auth, table, documentId, {
      status: normalized.status,
      official_status: normalized.official,
      cancelled_at: normalized.status === "cancelled" ? now : null,
      official_checked_at: now,
      next_action: normalized.status === "cancellation_pending" ? "consultar_sefaz" : null,
    },cancellationFence);
  setActive(null);
  await storeGoodsEvent(auth, events, {
      company_id: auth.companyId,
      document_id: documentId,
      event_type: "cancellation_result",
      status: normalized.status,
      official_status: normalized.official,
      cstat: text(object(result.resposta).cstat) || null,
      message:
        normalized.status === "cancelled"
          ? "Cancelamento confirmado pela SEFAZ."
          : "Cancelamento enviado; situação registrada.",
      payload: { outcome: result.outcome, processedPath, signedPath:eventPath, operationId },
    });
  return jsonResponse(
    {
      ok: true,
      status: normalized.status,
      officialStatus: normalized.official,
    },
    normalized.status === "cancelled" ? 200 : 202,
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST")
    return jsonResponse(
      { error: "method_not_allowed", message: "Método não permitido." },
      405,
    );
  const auth = await authorizeFiscalGoodsIssuer(req);
  if (!auth.ok) return auth.response;
  let activeDocument: ActiveGoodsDocument | null = null;
  let transmissionStarted = false;
  try {
    const body = object(await req.json());
    const action = text(body.action);
    if (["consult", "artifact", "cancel", "revise", "resume"].includes(action)) {
      return await handleDocumentAction(
        auth,
        body,
        (document, started = false) => {
          activeDocument = document;
          if (started) transmissionStarted = true;
        },
      );
    }
    if(action === 'create_adjustment') {
      const a=object(body.adjustment) as unknown as GoodsAdjustment;
      const source=await adjustmentSource(auth,a);
      const prefill=prefillGoodsAdjustment(source,a);
      // Pré-preenchimento não grava nem reserva número. A validação completa roda ao salvar/emitir.
      if (!(a.purpose === 5 && ["03","04","06"].includes(a.type) && a.origin === "issued" || a.purpose === 6 && (a.type === "04" && a.origin === "issued" || a.type === "09" && a.origin === "received"))) throw new GoodsAdjustmentError("Escolha um tipo de ajuste disponível.");
      return jsonResponse({draft:prefill},200);
    }
    if (action === 'readiness') {
      const model = Number(body.model);
      if (model !== 55 && model !== 65) throw new GoodsDocumentError('invalid_draft','Escolha NF-e ou NFC-e para conferir a configuração.',400);
      // Corpo: { action:'readiness', model, fiscal_config_id? } — ausente = principal.
      const issuerFiscal = await loadGoodsFiscal(auth, requestedFiscalConfig(body).id, true);
      const [company, configResult] = await Promise.all([
        loadGoodsIssuer(auth, issuerFiscal),
        loadIssuerSettings(auth, model, issuerFiscal),
      ]);
      if (configResult.error) throw new GoodsDocumentError('readiness_unavailable','Não foi possível conferir a configuração fiscal. Tente novamente.',503);
      const fiscal = object(issuerFiscal);
      const issues = [...issuerIdentityIssues(issuerFiscal, company), ...goodsReadinessIssues(model,company,fiscal,object(configResult.data),Deno.env.get('FISCAL_NFCE_PRODUCAO_HABILITADA') === '1')];
      return jsonResponse({ok:true,model,ready:issues.length === 0,environment:fiscal.fiscal_ambiente === 'producao' ? 'producao' : 'homologacao',fiscalConfigId:text(fiscal.id) || null,issues},200);
    }
    let draft: NormalizedDraft;
    try { draft = normalizeDraft(body.draft); }
    catch { throw new GoodsDocumentError('invalid_draft', 'Revise o modelo, a direção e a origem do documento fiscal.'); }
    if (!["save_draft", "emit"].includes(action))
      return jsonResponse(
        { error: "invalid_action", message: "Ação fiscal inválida." },
        400,
      );
    if(draft.adjustment) { const source=await adjustmentSource(auth,draft.adjustment); draft=bindGoodsAdjustment(draft,source) as unknown as NormalizedDraft; }
    await assertSourceBelongsToCompany(auth, draft);
    await assertFiscalStock(auth, draft);
    await assertFiscalCatalogsBelongToCompany(auth, draft);
    // Corpo: { action, draft, fiscal_config_id? } — emitente do rascunho.
    const row = await saveDraft(auth, draft, requestedFiscalConfig(body));
    if (action === "save_draft" || row.status !== 'draft')
      return jsonResponse({ ok: true, id: row.id, status: row.status, existing: row.status !== 'draft', fiscalConfigId: uuid(row.fiscal_config_id) }, 200);

    // Emitente GRAVADO no rascunho; inativo não emite.
    const issuerFiscal = await loadGoodsFiscal(auth, uuid(row.fiscal_config_id), true);
    await assertFiscalCatalogsBelongToCompany(auth, draft, issuerFiscal);
    const [companyResult, configResult] = await Promise.all([
      loadGoodsIssuer(auth, issuerFiscal),
      loadIssuerSettings(auth, draft.model, issuerFiscal),
    ]);
    const fiscal = object(issuerFiscal);
    const company = object(companyResult);
    const config = object(configResult.data);
    if (configResult.error) throw new GoodsDocumentError('readiness_unavailable','Não foi possível conferir a configuração fiscal. Tente novamente.',503);
    const selectedEnvironment = draft.environment ?? (fiscal.fiscal_ambiente === 'producao' ? 'producao' : 'homologacao');
    const effectiveDraft:NormalizedDraft={...draft,environment:selectedEnvironment};
    const effectiveFiscal: JsonObject = {
      ...fiscal,
      fiscal_ambiente: selectedEnvironment,
    };
    const readiness = [...issuerIdentityIssues(issuerFiscal, company), ...goodsReadinessIssues(draft.model, company, effectiveFiscal, config, Deno.env.get('FISCAL_NFCE_PRODUCAO_HABILITADA') === '1')];
    if (readiness.length) return jsonResponse({error:readiness[0].code,message:readiness[0].message},422);
    buildMotorDocument(effectiveDraft,company,effectiveFiscal,1,1); // Validação integral antes de reservar numeração.
    const environment = selectedEnvironment === 'producao' ? 1 : 2;
    const errors = validation(
      effectiveDraft,
      text(company.state).toUpperCase(),
      text(effectiveFiscal.regime_tributario),
    );
    if (errors.length)
      return jsonResponse(
        { error: "validation_failed", message: errors.slice(0, 6).join(" ") },
        422,
      );
    const table = draft.model === 55 ? 'nfe_documents' : 'nfce_documents';
    const claim = await auth.supabase.from(table).update({ status: 'preparing' })
      .eq('id', row.id).eq('company_id', auth.companyId).eq('status', 'draft')
      .eq('draft_payload', JSON.stringify(row.draft_payload ?? draft)).eq('operation_id',text(row.operation_id)).eq('updated_at',text(row.updated_at)).select('id,operation_id,status,updated_at').maybeSingle();
    if (claim.error) throw new Error('Não foi possível iniciar a preparação da nota.');
    if (!claim.data) throw new GoodsDocumentError('draft_changed','A nota foi alterada em outro atendimento. Abra o rascunho novamente antes de emitir.',409);
    let preparationFence=goodsDocumentFence(object(claim.data));
    activeDocument = { id: text(row.id), table, events: draft.model === 55 ? 'nfe_events' : 'nfce_events', fence:preparationFence };
    let series = number(row.series);
    let documentNumber = number(row.number);
    if (!documentNumber) {
      const reserved = await auth.supabase.rpc("reserve_goods_fiscal_number", {
        p_company_id: auth.companyId,
        p_model: draft.model,
        p_series_id: draft.seriesId,
        p_direction: draft.direction,
        // Numeração POR EMITENTE (série/contador do CNPJ que emite). A
        // principal vai sem o parâmetro (NULL = principal na RPC): payload
        // idêntico ao de sempre com 1 configuração.
        ...fiscalConfigRpcParam(issuerFiscal),
      });
      const reservation = Array.isArray(reserved.data)
        ? object(reserved.data[0])
        : object(reserved.data);
      if (reserved.error || !reservation.number)
        throw new GoodsDocumentError(
          "number_reservation_failed",
          "Não foi possível reservar a numeração fiscal. Nenhum número foi consumido.",
          503,
          {
            stage: "reserve_number",
            databaseCode: text(reserved.error?.code, 32) || null,
          },
        );
      series = number(reservation.series);
      documentNumber = number(reservation.number);
    }
    // O hash deve representar exatamente o JSON que será persistido no JSONB.
    // JSON.stringify remove propriedades `undefined`; normalizar antes evita que
    // uma retomada segura rejeite o próprio snapshot depois do round-trip.
    const document = persistableJson(
      buildMotorDocument(
        effectiveDraft,
        company,
        effectiveFiscal,
        series,
        documentNumber,
      ),
    );
    const snapshotHash = await sha256(document);
    const operationId = text(row.operation_id);
    preparationFence=await storeGoodsDocument(auth, table, text(row.id), {
        status: "preparing",
        draft_payload: effectiveDraft,
        environment,
        uf: text(company.state).toUpperCase(),
        series,
        number: documentNumber,
        snapshot_hash: snapshotHash,
        snapshot: document,
        last_error_code: null,
        last_error_message: null,
      },preparationFence);
    activeDocument.fence=preparationFence;
    const ctx: NfseProviderCtx = {
      supabase: auth.supabase,
      companyId: auth.companyId,
      fiscal: effectiveFiscal,
      contextoAuditoria: `emitir_${draft.model === 55 ? "nfe" : "nfce"}:${row.id}`,
    };
    const prepared =
      draft.model === 55
        ? await prepareNfe(ctx, { operationId, snapshotHash, document })
        : await prepareNfce(ctx, {
            operationId,
            snapshotHash,
            document,
            qrBaseUrl: text(
              config[
                environment === 1
                  ? "qr_base_url_production"
                  : "qr_base_url_homologation"
              ],
            ),
            accessUrl: text(
              config[
                environment === 1
                  ? "access_url_production"
                  : "access_url_homologation"
              ],
            ),
          });
    if (prepared.tenantId !== auth.companyId || prepared.operationId !== operationId || prepared.snapshotHash !== snapshotHash || prepared.status !== 'preparada' || !/^\d{44}$/.test(prepared.chave) || prepared.chave.slice(20,22) !== String(draft.model) || prepared.chave.slice(6,20) !== digits(company.document) || !text(prepared.xmlAssinado,2_000_000))
      throw new GoodsDocumentError('motor_response_mismatch','Não foi possível confirmar a preparação fiscal desta empresa. Nenhuma transmissão foi iniciada.',502);
    const signedXmlPath = `${auth.companyId}/${draft.model}/${row.id}/${operationId}/assinado.xml`;
    const signedUpload = await auth.supabase.storage
      .from("fiscal-artifacts")
      .upload(
        signedXmlPath,
        new Blob([prepared.xmlAssinado], { type: "application/xml" }),
        { upsert: true, contentType: "application/xml" },
      );
    if (signedUpload.error)
      throw new Error(
        "Não foi possível guardar o XML assinado antes do envio. Nenhuma transmissão foi iniciada.",
      );
    preparationFence=await storeGoodsDocument(auth, table, text(row.id), {
        status: "signed",
        access_key: prepared.chave,
        signed_xml_path: signedXmlPath,
      },preparationFence);
    activeDocument.fence=preparationFence;
    activeDocument = null;
    // A linha saiu de rascunho sem chave (a revisão só reabre nota sem chave) e a chave acabou
    // de ser gravada; UNIQUE(company_id, access_key) impede reaproveitar a de outra nota.
    const freshKey = !digits(row.access_key);
    return await transmitSavedGoods(auth,draft.model,{...row,operation_id:preparationFence.operationId,status:preparationFence.status,updated_at:preparationFence.updatedAt,number:documentNumber,uf:text(company.state).toUpperCase(),snapshot_hash:snapshotHash,access_key:prepared.chave},ctx,prepared.xmlAssinado,(document,started=false)=>{activeDocument=document;if(started)transmissionStarted=true;},{freshKey});
  } catch (error) {
    const fiscal =
      error instanceof NfeMotorError || error instanceof NfceMotorError;
    const code = error instanceof GoodsAdjustmentError ? 'validation_failed' : fiscal ? (error as NfeMotorError).code : error instanceof GoodsDocumentError ? error.code : 'internal_error';
    const message = transmissionStarted || code === 'resultado_incerto'
      ? 'A confirmação não voltou. Consulte esta mesma nota antes de tentar novamente.'
      : fiscal && safeFiscalMessage(error as NfeMotorError)
      ? safeFiscalMessage(error as NfeMotorError)!
      : 'Não foi possível concluir a operação fiscal. Confira o cadastro fiscal e tente novamente.';
    if (activeDocument) {
      const status = activeDocument.fence.status==='cancellation_pending' ? 'cancellation_pending' :
        transmissionStarted || code === "resultado_incerto" ? "uncertain" : "rejected";
      const officialStatus =
        ['uncertain','cancellation_pending'].includes(status) ? "aguardando_confirmacao" : null;
      let recovery = auth.supabase
        .from(activeDocument.table)
        .update({
          status,
          official_status: officialStatus,
          last_error_code: code,
          last_error_message: message,
          next_action:
            ['uncertain','cancellation_pending'].includes(status) ? "consultar_sefaz" : "corrigir_e_reemitir",
          official_checked_at:
            ['uncertain','cancellation_pending'].includes(status) ? new Date().toISOString() : null,
        })
        .eq("id", activeDocument.id)
        .eq("company_id", auth.companyId);
      recovery = recovery.eq('operation_id',activeDocument.fence.operationId).eq('status',activeDocument.fence.status).eq('updated_at',activeDocument.fence.updatedAt);
      const recoveryResult=await recovery.select('id').maybeSingle();
      await auth.supabase.from(activeDocument.events).insert({
        company_id: auth.companyId,
        document_id: activeDocument.id,
        event_type: !recoveryResult.data ? 'stale_operation_response' : status==='cancellation_pending' ? 'cancellation_uncertain' : status==='uncertain' ? 'authorization_uncertain' : 'authorization_failed',
        status:recoveryResult.data?status:null,
        official_status: officialStatus,
        message,
        payload: { code, transmissionStarted, operationId: activeDocument.fence.operationId, stateApplied:!!recoveryResult.data },
      });
    }
    console.error('[fiscal-goods-document]', {
      code,
      transmissionStarted,
      ...(error instanceof GoodsDocumentError ? error.diagnostic : {
        errorType: error instanceof Error ? error.name : typeof error,
      }),
    });
    return jsonResponse(
      { error: code, message: error instanceof GoodsDocumentError || error instanceof GoodsAdjustmentError ? error.message : message },
      error instanceof GoodsDocumentError ? error.status : error instanceof GoodsAdjustmentError ? 422 : fiscal ? (error as NfeMotorError).status : 500,
    );
  }
});
