import {
  resolverNotaCreditoDebito,
  validarNotaCreditoDebito,
} from "./nfe-nota-credito-debito.ts";
export interface GoodsAdjustment {
  purpose: 5 | 6;
  type: string;
  sourceId: string;
  origin: "issued" | "received";
  onlyIbsCbs: boolean;
  referenceKey?: string;
}
type Row = Record<string, any>;
export class GoodsAdjustmentError extends Error {}
export const adjustmentMovesInventory = (a: GoodsAdjustment) =>
  a.purpose === 5 && ["03", "06"].includes(a.type) ||
  a.purpose === 6 && a.type === "09";
export const adjustmentInvoice = (draft: Row) => ({
  finalidade: draft.adjustment?.purpose,
  invoice_type: draft.direction,
  tp_nf_credito: draft.adjustment?.purpose === 5 ? draft.adjustment.type : null,
  tp_nf_debito: draft.adjustment?.purpose === 6 ? draft.adjustment.type : null,
  somente_ibs_cbs: draft.adjustment?.onlyIbsCbs === true,
  ref_nfe_key: draft.adjustment?.referenceKey,
});
export const adjustmentRule = (draft: Row) =>
  resolverNotaCreditoDebito(adjustmentInvoice(draft));
export const adjustmentLabel = (purpose: number, type: string) =>
  purpose === 5
    ? ({
      "03": "Recusa total da mercadoria",
      "04": "Redução de preço ou quantidade",
      "06": "Recusa parcial da mercadoria",
    }[type] ?? "Nota de crédito")
    : type === "09"
    ? "Recusei parte da compra"
    : "Multa e juros";

/** A origem é lida no servidor, por empresa; o cliente não escolhe chave, CNPJ ou ambiente. */
export function bindGoodsAdjustment(draft: Row, source: Row): Row {
  if (!draft.adjustment) return draft;
  const a = draft.adjustment as GoodsAdjustment;
  if (
    !source || source.status !== "authorized" ||
    source.official_status !== "autorizada" ||
    !/^\d{44}$/.test(source.access_key || "")
  ) {
    throw new GoodsAdjustmentError(
      "A nota original precisa estar autorizada e disponível nesta empresa.",
    );
  }
  const original = source.draft_payload as Row;
  if (
    !original || !Array.isArray(original.items) || !original.items.length ||
    original.adjustment || original.direction !== "saida" ||
    original.model !== 55
  ) {
    throw new GoodsAdjustmentError(
      "O ajuste precisa partir de uma venda normal autorizada.",
    );
  }
  if (
    a.origin === "received"
      ? !(a.purpose === 6 && a.type === "09")
      : !(a.purpose === 5 && ["03", "04", "06"].includes(a.type) ||
        a.purpose === 6 && a.type === "04")
  ) {
    throw new GoodsAdjustmentError(
      "Tipo de ajuste não disponível para esta origem.",
    );
  }
  if (draft.model !== 55 || draft.sourceType !== "manual" || draft.sourceId) {
    throw new GoodsAdjustmentError(
      "Nota de crédito ou débito deve ser uma NF-e independente da venda ou compra.",
    );
  }
  if (draft.direction !== (a.purpose === 5 ? "entrada" : "saida")) {
    throw new GoodsAdjustmentError(
      "Confira o sentido da nota de crédito ou débito.",
    );
  }
  if (
    String(draft.party?.document || "") !==
      String(original.party?.document || "")
  ) {
    throw new GoodsAdjustmentError(
      "O parceiro do ajuste precisa ser o mesmo da nota original.",
    );
  }
  if (
    draft.environment &&
    (draft.environment === "producao" ? 1 : 2) !== Number(source.environment)
  ) {
    throw new GoodsAdjustmentError(
      "O ajuste deve usar o mesmo ambiente da nota original.",
    );
  }
  if (!draft.items?.length) {
    throw new GoodsAdjustmentError(
      "Selecione ao menos um item da nota original.",
    );
  }
  const seen = new Set<number>();
  for (const item of draft.items || []) {
    const n = Number(item.referenceItem);
    if (
      !Number.isInteger(n) || n < 1 || !original.items?.[n - 1] || seen.has(n)
    ) {
      throw new GoodsAdjustmentError(
        "Cada item do ajuste precisa apontar uma única linha válida da nota original.",
      );
    }
    seen.add(n);
    const oldItem = original.items[n - 1];
    // Retorno de venda nunca pode creditar outro material no estoque.
    item.sourceItemId = null;
    if (a.origin === "issued") {
      item.inventoryId = adjustmentMovesInventory(a)
        ? oldItem.inventoryId || null
        : null;
    }
    if (!adjustmentMovesInventory(a)) item.inventoryId = null;
    if (
      (!(a.purpose === 6 && a.type === "04") &&
        Number(item.quantity) > Number(oldItem.quantity)) ||
      String(item.ncm) !== String(oldItem.ncm) ||
      String(item.unit) !== String(oldItem.unit)
    ) {
      throw new GoodsAdjustmentError(
        "Mantenha o material, NCM, unidade e limite de quantidade da nota original.",
      );
    }
    if (
      !(Number(item.quantity) > 0) || !Number.isFinite(Number(item.quantity))
    ) throw new GoodsAdjustmentError("Informe uma quantidade positiva.");
    if (!(Number(item.total) > 0) || !Number.isFinite(Number(item.total))) {
      throw new GoodsAdjustmentError(
        "Informe um valor positivo para os itens do ajuste.",
      );
    }
    if (!(a.purpose === 6 && a.type === "04")) {
      const old = original.items[n - 1];
      if (
        Number(item.quantity) > Number(old.quantity) ||
        Number(item.total) > Number(old.total) + 0.001
      ) {
        throw new GoodsAdjustmentError(
          "O ajuste não pode superar a quantidade ou o valor do item original.",
        );
      }
    }
  }
  if (
    a.purpose === 5 && a.type === "03" &&
    ((draft.items || []).length !== original.items.length ||
      draft.items.some((item: Row) =>
        Number(item.quantity) !==
          Number(original.items[Number(item.referenceItem) - 1].quantity) ||
        Number(item.total) !==
          Number(original.items[Number(item.referenceItem) - 1].total)
      ))
  ) {
    throw new GoodsAdjustmentError(
      "A recusa total precisa trazer todos os itens e quantidades da nota original. Use recusa parcial para devolver apenas parte.",
    );
  }
  return {
    ...draft,
    ...(a.origin === "issued" && adjustmentMovesInventory(a)
      ? { stockId: original.stockId }
      : {}),
    party: { ...draft.party, id: null },
    environment: Number(source.environment) === 1 ? "producao" : "homologacao",
    adjustment: {
      ...a,
      referenceKey: source.access_key,
      onlyIbsCbs: a.purpose === 6 && a.type === "04" || a.onlyIbsCbs === true,
    },
    payments: [{ method: "90", amount: 0, change: 0, deferred: false }],
  };
}

export function prefillGoodsAdjustment(source: Row, a: GoodsAdjustment): Row {
  const original = source.draft_payload as Row;
  if (
    !original || !Array.isArray(original.items) || !original.items.length ||
    source.status !== "authorized" || source.official_status !== "autorizada" ||
    original.adjustment || original.direction !== "saida"
  ) {
    throw new GoodsAdjustmentError(
      "Escolha uma nota normal autorizada para preparar o ajuste.",
    );
  }
  const multa = a.purpose === 6 && a.type === "04";
  const items = (multa ? original.items.slice(0, 1) : original.items).map((
    item: Row,
    index: number,
  ) => ({
    ...item,
    id: crypto.randomUUID(),
    sourceItemId: null,
    referenceItem: index + 1,
    cfopEntryInternal: ["03", "06"].includes(a.type) ? "1202" : "1949",
    cfopEntryInterstate: ["03", "06"].includes(a.type) ? "2202" : "2949",
    cfopExitInternal: a.type === "09" ? "5202" : "5949",
    cfopExitInterstate: a.type === "09" ? "6202" : "6949",
    ...(!adjustmentMovesInventory(a) ? { inventoryId: null } : {}),
    ...(multa
      ? {
        inventoryId: null,
        description: "MULTA E JUROS",
        quantity: 1,
        unitPrice: 0,
        discount: 0,
        total: 0,
        ipiCst: null,
        ipiRate: 0,
      }
      : {}),
  }));
  return {
    ...original,
    id: null,
    model: 55,
    seriesId: null,
    carrierId: null,
    direction: a.purpose === 5 ? "entrada" : "saida",
    sourceType: "manual",
    sourceId: null,
    fiscalConfigId: source.fiscal_config_id || null,
    nature: `NOTA DE ${a.purpose === 5 ? "CREDITO" : "DEBITO"} - ${
      adjustmentLabel(a.purpose, a.type).toUpperCase()
    }`.slice(0, 60),
    party: { ...original.party, id: null },
    environment: Number(source.environment) === 1 ? "producao" : "homologacao",
    items,
    payments: [{ method: "90", amount: 0, change: 0 }],
    adjustment: { ...a, referenceKey: source.access_key },
    notes:
      "Ajuste fiscal. Confira CFOP, classificação e reflexos com o contador antes de emitir. Não há ajuste automático no financeiro.",
  };
}

export function validateGoodsAdjustment(draft: Row, company: Row): string[] {
  const rule = adjustmentRule(draft);
  if (!draft.adjustment) return [];
  if (!rule) return ["Escolha um tipo de ajuste disponível."];
  if (
    draft.adjustment.origin === "issued" &&
    draft.adjustment.referenceKey?.slice(6, 20) !== company.document
  ) return ["O ajuste precisa referenciar uma nota do próprio emitente."];
  const interstate = draft.party?.state !== company.state;
  return validarNotaCreditoDebito(
    adjustmentInvoice(draft),
    (draft.items || []).map((item: Row) => ({
      material_name: item.description,
      cfop: draft.direction === "entrada"
        ? (interstate ? item.cfopEntryInterstate : item.cfopEntryInternal)
        : (interstate ? item.cfopExitInterstate : item.cfopExitInternal),
      ...(rule?.tipo.referencia === "item"
        ? {
          ref_nfe_key: draft.adjustment.referenceKey,
          ref_item_number: item.referenceItem,
        }
        : {}),
    })),
    { cnpj: company.document, uf: company.state },
  );
}
