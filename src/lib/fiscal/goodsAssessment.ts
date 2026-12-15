export interface GoodsAssessmentGroup {
  origin: string;
  valid: string | null;
  has_group: string | null;
  purpose: string | null;
  direction: string | null;
  credit_type?: string | null;
  debit_type?: string | null;
  quantity: number;
  ibs: number;
  cbs: number;
  ibs_sn: number;
  cbs_sn: number;
}
export type AssessmentRole =
  | "debito"
  | "reducao_debito"
  | "credito_potencial"
  | "reducao_credito"
  | "conferir";
export const ASSESSMENT_LABELS: Record<AssessmentRole, string> = {
  debito: "Débito declarado",
  reducao_debito: "Redução do débito",
  credito_potencial: "Crédito a apropriar",
  reducao_credito: "Redução do crédito",
  conferir: "A conferir",
};
/** Nota de compra não prova apropriação: nenhum crédito é tratado como disponível. */
export function goodsAssessmentRole(g: GoodsAssessmentGroup): AssessmentRole {
  if (g.valid !== "true" || g.has_group !== "true") return "conferir";
  if (
    [g.ibs, g.cbs, g.ibs_sn, g.cbs_sn].some((v) =>
      v === null || !Number.isFinite(Number(v)) || Number(v) < 0
    )
  ) return "conferir";
  const p = Number(g.purpose);
  if (g.origin === "emitida") {
    if (
      p === 5 && g.direction === "0" &&
      ["03", "04", "06"].includes(g.credit_type || "")
    ) return "reducao_debito";
    if (p === 6 && g.direction === "1" && g.debit_type === "04") {
      return "debito";
    }
    if (p === 6 && g.direction === "1" && g.debit_type === "09") {
      return "reducao_credito";
    }
    if ([1, 2].includes(p) && g.direction === "1") return "debito";
    if (p === 4 && g.direction === "1") return "reducao_credito";
    if (p === 4 && g.direction === "0") return "reducao_debito";
  } else if (g.origin === "recebida") {
    if ([1, 2].includes(p) && g.direction === "1") return "credito_potencial";
    if (
      p === 5 && g.direction === "0" &&
      ["03", "04", "06"].includes(g.credit_type || "")
    ) return "reducao_credito";
    if (p === 4 && g.direction === "1") return "reducao_debito";
  }
  return "conferir";
}
export function summarizeGoodsAssessment(groups: GoodsAssessmentGroup[]) {
  let debito = 0, credito = 0, pendentes = 0;
  const r = (n: number) => Math.round(n * 100) / 100;
  for (const g of groups) {
    const role = goodsAssessmentRole(g);
    const regular = Number(g.ibs) + Number(g.cbs);
    const sn = Number(g.ibs_sn) + Number(g.cbs_sn);
    if (
      !Number.isFinite(regular + sn) || regular < 0 || sn < 0 ||
      role === "conferir"
    ) {
      pendentes += Number(g.quantity) || 0;
      continue;
    }
    if (role === "debito") debito += regular;
    if (role === "reducao_debito") debito -= regular;
    if (role === "credito_potencial") credito += regular + sn;
    if (role === "reducao_credito") credito -= regular + sn;
  }
  return { debito: r(debito), creditoPotencial: r(credito), pendentes };
}

/** Projection shared by the month overview and historical charts. */
export function goodsAssessmentBreakdown(groups: GoodsAssessmentGroup[]) {
  // A missing/invalid tax must remain pending even if the projection zeros it.
  const valid = groups.filter((g) => goodsAssessmentRole(g) !== "conferir");
  const byTax = (tax: "ibs" | "cbs") =>
    summarizeGoodsAssessment(valid.map((g) => ({
      ...g,
      ibs: tax === "ibs" ? g.ibs : 0,
      cbs: tax === "cbs" ? g.cbs : 0,
      ibs_sn: tax === "ibs" ? g.ibs_sn : 0,
      cbs_sn: tax === "cbs" ? g.cbs_sn : 0,
    })));
  return {
    total: summarizeGoodsAssessment(groups),
    ibs: byTax("ibs"),
    cbs: byTax("cbs"),
    hasDas: valid.some((g) => Number(g.ibs_sn) + Number(g.cbs_sn) > 0),
    notes: groups.reduce((sum, g) => sum + Number(g.quantity), 0),
  };
}
export type GoodsAssessmentBreakdown = ReturnType<
  typeof goodsAssessmentBreakdown
>;

/** Visual proportion only. Potential credits never establish a tax payable balance. */
export function goodsAssessmentComparison(debit: number, credit: number) {
  const ratio = debit > 0 && credit >= 0
    ? credit / debit
    : debit === 0 && credit === 0
    ? 0
    : null;
  return {
    ratio,
    fraction: ratio === null ? 0 : Math.min(ratio, 1),
    excess: ratio === null ? 0 : Math.min(Math.max(ratio - 1, 0), 1),
    negative: debit < 0 || credit < 0,
  };
}
