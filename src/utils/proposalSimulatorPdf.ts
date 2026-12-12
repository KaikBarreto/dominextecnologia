/** Proposta A4: capa editorial e miolo claro no mesmo padrão da EcoSistema. */
import { jsPDF } from "jspdf";
import type { ProposalDiscount } from "@/lib/publicProposal";
import {
  allocateProposalAmount,
  quoteProposalPeriod,
  proposalPeriodLabels,
  type ProposalBillingPeriod,
} from "@/lib/proposal/period";
import { REVALOR_BENEFIT } from "@/lib/proposal/benefits";
import {
  PROPOSAL_PDF_REVIEWS,
  PROPOSAL_REVIEWS_URL,
  type ProposalReview,
} from "@/lib/proposal/reviews";
import { proposalModuleCopy } from "@/lib/proposal/moduleCopy";
import type { BusinessCore } from "@/lib/businessCore";
import coverImageUrl from "@/assets/proposta-capa.jpg";
import lightLogoUrl from "@/assets/logo-black-horizontal.png";
import {
  Painter,
  drawPhotoCover,
  PAPER,
  PAGE_WIDTH,
  MARGIN,
  CONTENT_WIDTH,
  PT_MM,
  type Kind,
  type RichRun,
  type PanelRow,
  type DisplayFont,
} from "./proposalPdfLayout";
const FRAME_LEFT = MARGIN,
  FRAME_RIGHT = PAGE_WIDTH - MARGIN,
  BODY_TOP = 30,
  BODY_BOTTOM = 277,
  BAR_H = 8,
  RADIUS = 2.5,
  PAD_X = 5.25;
const BODY_TEXT = [62, 73, 67] as const;
const formatCurrencyBR = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(value)
    .replace(/\u00a0/g, " ");
const formatDiscountPercent = (value: number) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const safeClientName = (value: string) => safeText(value, "Cliente");
const latin1 = (value: string) =>
  value
    .replace(/[‐-―−]/g, "-")
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/…/g, "...")
    .replace(/[\t\r\n]+/g, " ")
    .replace(/[^ -~\u00a0-ÿ]/g, "");
const labelsFor = (period: ProposalBillingPeriod = "annual") => ({
  ...proposalPeriodLabels(period),
  short: period === "biennial" ? "bianual" : "anual",
  per: period === "biennial" ? "por 24 meses" : "por ano",
});
const DISPLAY_FONT = "ArchivoBlack";

/** addFileToVFS/addFont são por instância de jsPDF — precisa rodar de novo a cada doc novo. */
async function ensureDisplayFont(doc: jsPDF): Promise<DisplayFont> {
  try {
    const { ARCHIVO_BLACK_TTF_BASE64 } =
      await import("@/assets/fonts/archivoBlackBase64");
    doc.addFileToVFS("ArchivoBlack-Regular.ttf", ARCHIVO_BLACK_TTF_BASE64);
    doc.addFont("ArchivoBlack-Regular.ttf", DISPLAY_FONT, "normal");
    return DISPLAY_FONT;
  } catch {
    return "helvetica";
  }
}

export interface ProposalPdfUnit {
  name: string;
  planName: string;
  modules: string[];
  users: number;
  monthly: number;
  yearlyFull: number;
  yearlyDiscounted: number;
  termFull?: number;
  termTotal?: number;
  termInstallment?: number;
  moduleValues?: ProposalPdfModuleValue[];
}

export interface ProposalPdfModuleValue {
  name: string;
  code?: string;
  monthlyPrice: number;
}

export interface ProposalPdfTotals {
  monthlyFull: number;
  monthly: number;
  monthlyDiscountAmount: number;
  monthlyDiscount: ProposalDiscount;
  yearlyFull: number;
  yearlyNegotiatedBase: number;
  yearlyDiscounted: number;
  annualDiscountAmount: number;
  annualDiscount: ProposalDiscount;
  savings: number;
  pixInstallment: number;
  installments: number;
}

export interface GenerateProposalPdfInput {
  clientName: string;
  billingPeriod?: ProposalBillingPeriod;
  businessCore?: BusinessCore;
  /** Ativos rasterizados compartilhados com a interface; injetável em testes. */
  iconDataUrls?: Record<string, string>;
  units: ProposalPdfUnit[];
  totals: ProposalPdfTotals;
  logoUrl: string;
  coverImageDataUrl?: string;
  lightLogoDataUrl?: string;
  issuedAt?: Date;
  validityDays?: number;
  showModulePrices?: boolean;
  modulePricePeriod?: "monthly" | "annual";
  showMonthlyPrice?: boolean;
  showPixInstallments?: boolean;
}

export interface ProposalPdfMetadata {
  clientName: string;
  code: string;
  filename: string;
  issuedLabel: string;
  validityLabel: string;
  unitSummary: string;
}

function safeText(value: string, fallback: string): string {
  const cleaned = [...value]
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim();
  return cleaned || fallback;
}

function fileSlug(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 80) || "cliente"
  );
}

function dateParts(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return { year, month, day };
}

const MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function longDateLabel(date: Date): string {
  return `${date.getDate()} de ${MONTHS_PT[date.getMonth()]} de ${date.getFullYear()}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function buildProposalPdfMetadata(
  clientName: string,
  unitCount: number,
  issuedAt = new Date(),
  validityDays = 15,
): ProposalPdfMetadata {
  const safeClient = safeText(clientName, "Cliente");
  const { year, month, day } = dateParts(issuedAt);
  const validUntil = new Date(issuedAt);
  validUntil.setDate(validUntil.getDate() + validityDays);

  return {
    clientName: safeClient,
    code: `DOM-${year}${month}${day}-${fileSlug(safeClient).slice(0, 8).toUpperCase()}`,
    filename: `proposta-dominex-${fileSlug(safeClient)}.pdf`,
    issuedLabel: issuedAt.toLocaleDateString("pt-BR"),
    validityLabel: validUntil.toLocaleDateString("pt-BR"),
    unitSummary: `${unitCount} ${unitCount === 1 ? "unidade" : "unidades"}`,
  };
}

function money(value: number): string {
  const formatted = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
  // Intl insere um espaço NÃO-quebrável (U+00A0) depois de "R$". As fontes core do jsPDF
  // (Helvetica) medem esse glyph com o dobro da largura de um espaço comum, o que abre um
  // vão visível sempre que o valor aparece dentro de texto corrido/quebrado manualmente.
  // Como a quebra de linha aqui é sempre manual (nunca depende do navegador), um espaço
  // comum resolve sem efeito colateral.
  return formatted.replace(/\u00a0/g, " ");
}

async function imageAsDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error("Não foi possível carregar o logo da proposta.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error("Não foi possível preparar o logo da proposta."));
    reader.readAsDataURL(blob);
  });
}

interface PdfModule {
  code: string;
  name: string;
  description: string;
  monthlyPrice?: number;
}
interface PreparedUnit {
  name: string;
  planName: string;
  planLabel: string;
  users: number;
  modules: PdfModule[];
  quote: { monthly: number };
  original: ProposalPdfUnit;
  index: number;
}
interface ScopeContext {
  p: Painter;
  input: GenerateProposalPdfInput;
  units: PreparedUnit[];
  billingPeriod: ProposalBillingPeriod;
  termQuote: ReturnType<typeof quoteProposalPeriod> & { monthly: number };
  totalQuote: { monthly: number };
  hideModulePrices: boolean;
  modulePricePeriod: "monthly" | "annual";
  showMonthlyPrice: boolean;
  showPixInstallments: boolean;
  installments: number;
  guaranteeDataUrl: string;
  icons: Record<string, string>;
}
const moduleDisplayName = (_code: string, name: string) => name;
const usersLabel = (n: number) => `${n} ${n === 1 ? "usuário" : "usuários"}`;
function codeForLabel(label: string): string {
  const options: Array<[RegExp, string]> = [
    [/portal|área do técnico/i, "customer_portal"],
    [/contrato|pmoc/i, "contracts"],
    [/funcionário|ponto|\brh\b/i, "rh"],
    [/crm|kanban/i, "crm"],
    [/nota|fisc/i, "nfe"],
    [/cobrança/i, "cobrancas"],
    [/whatsapp/i, "whatsapp"],
    [/white label|marca/i, "white_label"],
    [/pdv|balcão/i, "pdv"],
    [/orçamento|precifica/i, "pricing_advanced"],
    [/checklist|vídeo/i, "video_questions"],
    [/ordens de serviço|agenda/i, "service_operations"],
  ];
  return options.find(([pattern]) => pattern.test(label))?.[1] ?? "basic";
}
function prepareUnits(input: GenerateProposalPdfInput): PreparedUnit[] {
  return input.units.map((unit, index) => {
    const values = unit.moduleValues ?? [];
    const valueNames = new Set(values.map((m) => m.name));
    const included = unit.modules.filter((name) => !valueNames.has(name));
    const modules: PdfModule[] = values.length
      ? values.map((value) => ({
          code: value.code ?? codeForLabel(value.name),
          name: value.name,
          monthlyPrice: value.monthlyPrice,
          description:
            value.code === "basic"
              ? [
                  input.businessCore === "retail"
                    ? "Organize a rotina da sua loja em um só lugar."
                    : "Organize a rotina da sua equipe e os serviços em um só lugar.",
                  included.some((name) => !/^Sem\b/i.test(name))
                    ? `Neste plano: ${included.filter((name) => !/^Sem\b/i.test(name)).join("; ")}.`
                    : "",
                  ...included
                    .filter((name) => /^Sem\b/i.test(name))
                    .map((name) => `${name.replace(/[.;]+$/, "")}.`),
                ]
                  .filter(Boolean)
                  .join(" ")
              : proposalModuleCopy(value.code ?? codeForLabel(value.name))
                  .description,
        }))
      : unit.modules.map((name) => ({
          code: codeForLabel(name),
          name,
          description: proposalModuleCopy(codeForLabel(name)).description,
        }));
    return {
      name: safeText(unit.name, `Unidade ${index + 1}`),
      planName: unit.planName,
      planLabel: unit.planName.replace(/^Plano /i, ""),
      users: unit.users,
      modules,
      quote: { monthly: unit.monthly },
      original: unit,
      index,
    };
  });
}
function modulePrice(s: ScopeContext, module: PdfModule): number {
  const factor =
    s.modulePricePeriod === "annual"
      ? labelsFor(s.billingPeriod).months *
        (s.termQuote.total /
          Math.max(
            1,
            s.input.totals.monthlyFull * labelsFor(s.billingPeriod).months,
          ))
      : 1;
  return Math.round((module.monthlyPrice ?? 0) * factor * 100) / 100;
}
function unitTermAmount(s: ScopeContext, unit: PreparedUnit) {
  return (
    unit.original.termTotal ??
    allocateProposalAmount(
      s.termQuote.total,
      s.units.map((u) => u.quote.monthly),
    )[unit.index]
  );
}
function scopeRow(
  s: ScopeContext,
  module: PdfModule,
  index: number,
  appliesTo?: string,
): PanelRow {
  const { p } = s;
  const showPrice = !s.hideModulePrices && module.monthlyPrice !== undefined;
  const reserve = showPrice ? 40 : 0;
  const width = CONTENT_WIDTH - 2 * PAD_X - 11 - reserve;
  const names = p.wrap(module.name, width, "bold", 10.5);
  const details = p.wrap(
    [module.description, appliesTo].filter(Boolean).join(" "),
    width,
    "normal",
    9,
  );
  const height =
    8 +
    Math.max(names.length * 4.5 + 1 + details.length * 4.4, showPrice ? 13 : 0);
  return {
    height,
    draw: (x, y, panelWidth) => {
      const x0 = x + PAD_X,
        top = y + 4;
      p.doc.setFillColor(...PAPER.strong);
      p.doc.roundedRect(x0, top, 6.5, 6.5, 1.2, 1.2, "F");
      const icon = s.icons[`module:${module.code}`];
      if (icon) p.doc.addImage(icon, "PNG", x0 + 1.2, top + 1.2, 4.1, 4.1);
      else
        p.text(
          String(index).padStart(2, "0"),
          x0 + 3.25,
          p.capBaseline(top + 3.25, 9, "bold"),
          {
            kind: "bold",
            size: 9,
            color: PAPER.onStrong,
            align: "center",
            maxWidth: 6.5,
          },
        );
      names.forEach((line, i) =>
        p.text(
          line,
          x0 + 11,
          p.lineBaseline(top + i * 4.5, 4.5, 10.5, "bold"),
          { kind: "bold", size: 10.5, color: PAPER.white, maxWidth: width },
        ),
      );
      details.forEach((line, i) =>
        p.text(
          line,
          x0 + 11,
          p.lineBaseline(
            top + names.length * 4.5 + 1 + i * 4.4,
            4.4,
            9,
            "normal",
          ),
          { kind: "normal", size: 9, color: PAPER.muted, maxWidth: width },
        ),
      );
      if (showPrice) {
        const price = money(modulePrice(s, module));
        const size = p.shrink(price, "display", 14, reserve - 4);
        p.text(
          price,
          x + panelWidth - PAD_X,
          p.lineBaseline(top, 4.5, size, "display"),
          {
            kind: "display",
            size,
            color: PAPER.white,
            align: "right",
            maxWidth: reserve - 4,
          },
        );
        p.text(
          s.modulePricePeriod === "annual"
            ? labelsFor(s.billingPeriod).per
            : "por mês",
          x + panelWidth - PAD_X,
          p.lineBaseline(top + 6.1, 2.82, 8, "normal"),
          {
            kind: "normal",
            size: 8,
            color: PAPER.muted,
            align: "right",
            maxWidth: reserve - 4,
          },
        );
      }
    },
  };
}
interface TableSpec {
  label: string;
  header: [string, string, string];
  /** "a" = tabela do plano; "g" = consolidado do grupo (colunas mais largas). */
  cols: "a" | "g";
  rows: Array<[string, string, string]>;
  totalLabel?: string;
  totalValue?: string;
}

const TABLE_COLS = {
  a: { qty: 14, value: 24 },
  g: { qty: 20, value: 34 },
} as const;

function tableRows(
  s: ScopeContext,
  spec: TableSpec,
  panelX: number,
  panelWidth: number,
): PanelRow[] {
  const { p } = s;
  const base = TABLE_COLS[spec.cols];
  // Valores longos (ex.: `Incluído no ${labelsFor(s.billingPeriod).short}`) alargam a coluna em vez de serem cortados.
  const widest = Math.max(
    ...spec.rows.map((row) => p.measure(row[2], "normal", 9.5)),
    p.measure(spec.header[2].toUpperCase(), "bold", 8, 0.6),
  );
  const cols = {
    qty: base.qty,
    value: Math.max(base.value, Math.ceil(widest) + 1),
  };
  const x0 = panelX + PAD_X;
  const x1 = panelX + panelWidth - PAD_X;
  const qtyCenter = x1 - cols.value - cols.qty / 2;
  const labelMax = x1 - cols.value - cols.qty - x0 - 2;
  const rows: PanelRow[] = [
    {
      height: 8,
      rule: "none",
      draw: (_x, y) => {
        const baseline = p.capBaseline(y + 4, 8, "bold");
        p.caps(spec.header[0], x0, baseline, {
          color: PAPER.muted,
          maxWidth: labelMax,
        });
        p.caps(spec.header[1], qtyCenter, baseline, {
          color: PAPER.muted,
          align: "center",
          maxWidth: cols.qty,
        });
        p.caps(spec.header[2], x1, baseline, {
          color: PAPER.muted,
          align: "right",
          maxWidth: cols.value,
        });
      },
    },
  ];
  spec.rows.forEach(([label, qty, value]) => {
    rows.push({
      height: 8,
      rule: "inset",
      draw: (_x, y) => {
        const baseline = p.capBaseline(y + 4, 9.5, "normal");
        p.text(label, x0, baseline, {
          kind: "normal",
          size: 9.5,
          color: PAPER.white,
          maxWidth: labelMax,
        });
        p.text(qty, qtyCenter, baseline, {
          kind: "normal",
          size: 9.5,
          color: PAPER.white,
          align: "center",
          maxWidth: cols.qty,
        });
        p.text(value, x1, baseline, {
          kind: "normal",
          size: 9.5,
          color: PAPER.white,
          align: "right",
          maxWidth: cols.value,
        });
      },
    });
  });
  if (spec.totalLabel && spec.totalValue) {
    const totalLabel = spec.totalLabel;
    const totalValue = spec.totalValue;
    rows.push({
      height: 12,
      rule: "green",
      fill: PAPER.cardGreenDark,
      draw: (_x, y) => {
        const valueMax = Math.min(
          x1 - x0 - 30,
          p.measure(totalValue, "display", 15),
        );
        p.text(totalLabel, x0, p.capBaseline(y + 6, 11, "bold"), {
          kind: "bold",
          size: 11,
          color: PAPER.onStrong,
          maxWidth: x1 - x0 - valueMax - 6,
        });
        p.text(totalValue, x1, p.capBaseline(y + 6, 15, "display"), {
          kind: "display",
          size: 15,
          color: PAPER.onStrong,
          align: "right",
          maxWidth: valueMax,
        });
      },
    });
  }
  return rows;
}

/** Sem desconto não há economia a anunciar: rótulo, conta, pílula e frase de economia somem. */
function hasTermDiscount(quote: ScopeContext["termQuote"]): boolean {
  return quote.discountPercent > 0 && quote.savings > 0;
}

/** Quebras de linha do bloco verde lateral do anual (cada trecho ainda é medido ao desenhar). */
function annualNoteLines(s: ScopeContext): string[] {
  const pix = s.showPixInstallments
    ? [`Pagamento em até ${s.installments}× no Pix.`]
    : [];
  if (!hasTermDiscount(s.termQuote)) return pix;
  return [
    `Economia de ${formatCurrencyBR(s.termQuote.savings)}`,
    s.billingPeriod === "biennial" ? "em 24 meses." : "no ano.",
    ...pix,
  ];
}

/** Linhas do bloco verde de largura total (a frase de economia cabe numa linha só). */
function wideNoteLines(s: ScopeContext): string[] {
  const pix = s.showPixInstallments
    ? [`Pagamento em até ${s.installments}× no Pix.`]
    : [];
  if (!hasTermDiscount(s.termQuote)) return pix;
  return [
    `Economia de ${formatCurrencyBR(s.termQuote.savings)} ${s.billingPeriod === "biennial" ? "em 24 meses" : "no ano"}.`,
    ...pix,
  ];
}

/** Segunda linha do rótulo do bloco verde; vazia quando não há desconto. */
function discountLabel(quote: ScopeContext["termQuote"]): string {
  return hasTermDiscount(quote)
    ? `${formatDiscountPercent(quote.discountPercent)}% de desconto`
    : "";
}

/** Bloco verde lateral (62mm) do plano anual; devolve a altura mínima do conteúdo. */
function sideBoxMinHeight(s: ScopeContext, width: number): number {
  const lines = annualNoteLines(s).flatMap((line) =>
    s.p.wrap(line, width - 10.5, "bold", 9.5),
  );
  const kickerHeight = discountLabel(s.termQuote) ? 8.04 : 2.82;
  return (
    6 +
    kickerHeight +
    4 +
    7.06 +
    (lines.length ? 4 + lines.length * 4.8 : 0) +
    6
  );
}

function drawSideBox(
  s: ScopeContext,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const p = s.p;
  const doc = p.doc;
  doc.setFillColor(...PAPER.cardGreenDark);
  doc.roundedRect(x, y, width, height, RADIUS, RADIUS, "F");
  p.block("box", x, y, width, height);
  const x0 = x + 5;
  const inner = width - 10;
  p.caps(
    labelsFor(s.billingPeriod).plan,
    x0,
    p.lineBaseline(y + 6, 2.82, 8, "bold"),
    { color: PAPER.greenInk, maxWidth: inner },
  );
  const label = discountLabel(s.termQuote);
  if (label)
    p.caps(label, x0, p.lineBaseline(y + 6 + 2.82 + 2.4, 2.82, 8, "bold"), {
      color: PAPER.greenInk,
      maxWidth: inner,
    });
  const bigTop = y + 6 + (label ? 8.04 : 2.82) + 4;
  p.bigPrice(
    x0,
    p.lineBaseline(bigTop, 7.06, 20, "display"),
    s.termQuote.total,
    {
      bigSize: 20,
      smallSize: 10,
      bigColor: PAPER.greenInk,
      smallColor: PAPER.greenInk,
      suffix: labelsFor(s.billingPeriod).suffix,
      maxWidth: inner,
    },
  );
  const lines = annualNoteLines(s).flatMap((line) =>
    p.wrap(line, inner, "bold", 9.5),
  );
  const textTop = y + height - 6 - lines.length * 4.8;
  lines.forEach((line, index) => {
    p.text(line, x0, p.lineBaseline(textTop + index * 4.8, 4.8, 9.5, "bold"), {
      kind: "bold",
      size: 9.5,
      color: PAPER.greenInk,
      maxWidth: inner,
    });
  });
}

/** Bloco verde de largura total (organograma e consolidado de grupo grande). */
function drawWideInvestment(s: ScopeContext, pageLabel: string): void {
  const p = s.p;
  const doc = p.doc;
  const height = 30;
  p.ensure(height, pageLabel);
  const x = FRAME_LEFT;
  const y = p.y;
  doc.setFillColor(...PAPER.cardGreenDark);
  doc.roundedRect(x, y, CONTENT_WIDTH, height, RADIUS, RADIUS, "F");
  p.block("box", x, y, CONTENT_WIDTH, height);
  const x0 = x + 5;
  const x1 = x + CONTENT_WIDTH - 5;
  const lines = wideNoteLines(s);
  const lineWidth = lines.length
    ? Math.max(...lines.map((line) => p.measure(line, "bold", 9.5)))
    : 0;
  const leftMax = x1 - x0 - (lines.length ? lineWidth + 6 : 0);
  const wideLabel = discountLabel(s.termQuote);
  p.caps(
    wideLabel
      ? `${labelsFor(s.billingPeriod).plan} · ${wideLabel}`
      : labelsFor(s.billingPeriod).plan,
    x0,
    p.lineBaseline(y + 7, 2.82, 8, "bold"),
    { color: PAPER.greenInk, maxWidth: leftMax },
  );
  p.bigPrice(
    x0,
    p.lineBaseline(y + 7 + 2.82 + 4, 9.17, 26, "display"),
    s.termQuote.total,
    {
      bigSize: 26,
      smallSize: 11,
      bigColor: PAPER.greenInk,
      smallColor: PAPER.greenInk,
      suffix: labelsFor(s.billingPeriod).suffix,
      maxWidth: leftMax,
    },
  );
  const bottom = y + height - 7;
  lines.forEach((line, index) => {
    const top = bottom - (lines.length - index) * 5;
    p.text(line, x1, p.lineBaseline(top, 5, 9.5, "bold"), {
      kind: "bold",
      size: 9.5,
      color: PAPER.greenInk,
      align: "right",
      maxWidth: lineWidth + 0.5,
    });
  });
  p.y = y + height;
}

/** Tabela de valores (plano ou consolidado) + bloco verde do anual. */
function drawTotals(s: ScopeContext, spec: TableSpec, pageLabel: string): void {
  const { p } = s;
  const wide = spec.rows.length > 6;
  const tableWidth = wide ? CONTENT_WIDTH : CONTENT_WIDTH - 62 - 4;
  const rows = tableRows(s, spec, FRAME_LEFT, tableWidth);
  const barLabel = (x: number, y: number, width: number) => {
    p.caps(spec.label, x + PAD_X, p.capBaseline(y + BAR_H / 2, 8, "bold"), {
      color: PAPER.onStrong,
      maxWidth: width - PAD_X * 2,
    });
  };
  const drawBar = (
    x: number,
    y: number,
    width: number,
    continuation: boolean,
  ) => {
    barLabel(x, y, width);
    if (continuation) {
      p.text(
        "(continuação)",
        x + width - PAD_X,
        p.capBaseline(y + BAR_H / 2, 8.5, "normal"),
        {
          kind: "normal",
          size: 8.5,
          color: PAPER.onStrong,
          align: "right",
          maxWidth: 30,
        },
      );
    }
  };

  if (wide) {
    p.panel({
      x: FRAME_LEFT,
      width: tableWidth,
      label: spec.label,
      pageLabel,
      drawBar,
      rows,
    });
    p.y += 8;
    drawWideInvestment(s, pageLabel);
    return;
  }

  const tableHeight = BAR_H + rows.reduce((sum, row) => sum + row.height, 0);
  const sideWidth = 62;
  const sideMin = sideBoxMinHeight(s, sideWidth);
  const height = Math.max(tableHeight, sideMin);
  p.ensure(height, pageLabel);
  const top = p.y;
  const sideX = FRAME_LEFT + tableWidth + 4;
  p.panel({
    x: FRAME_LEFT,
    width: tableWidth,
    label: spec.label,
    pageLabel,
    drawBar,
    rows,
    minHeight: height,
  });
  drawSideBox(s, sideX, top, sideWidth, height);
}

const SCOPE_LABEL = "O que entra no plano";
function drawScopeSection(s: ScopeContext) {
  const { p, units } = s;
  p.newPage(SCOPE_LABEL);
  const names = new Set(units.flatMap((u) => u.modules.map((m) => m.name)));
  p.opening(
    units.length === 1
      ? `Plano ${units[0].planLabel} · ${units[0].name}`
      : `${safeClientName(s.input.clientName)} · ${units.length} unidades`,
    names.size <= 1
      ? ["o essencial para sua operação."]
      : ["seu plano,", "módulo por módulo."],
  );
  const groups = new Map<string, { module: PdfModule; names: string[] }>();
  units.forEach((u) =>
    u.modules.forEach((module) => {
      const key = [module.code, module.name, module.monthlyPrice].join(":");
      const group = groups.get(key);
      if (group) group.names.push(u.name);
      else groups.set(key, { module, names: [u.name] });
    }),
  );
  const rows = [...groups.values()].map(({ module, names }, i) =>
    scopeRow(
      s,
      module,
      i + 1,
      units.length > 1 && names.length < units.length
        ? `Incluído em: ${names.join(", ")}.`
        : undefined,
    ),
  );
  if (rows.length)
    p.panel({
      x: FRAME_LEFT,
      width: CONTENT_WIDTH,
      label: "Módulos do plano",
      pageLabel: SCOPE_LABEL,
      rows,
      drawBar: (x, y, w, continuation) => {
        p.caps(
          continuation
            ? "Módulos do plano (continuação)"
            : units.length === 1
              ? `Módulos do plano · ${units[0].name}`
              : "Módulos selecionados",
          x + PAD_X,
          p.capBaseline(y + BAR_H / 2, 8, "bold"),
          { color: PAPER.onStrong, maxWidth: w - 2 * PAD_X - 34 },
        );
        p.text(
          `${groups.size} ${groups.size === 1 ? "módulo" : "módulos"}`,
          x + w - PAD_X,
          p.capBaseline(y + BAR_H / 2, 8.5, "normal"),
          {
            kind: "normal",
            size: 8.5,
            color: PAPER.onStrong,
            align: "right",
            maxWidth: 30,
          },
        );
      },
    });
  p.y += 8;
  if (units.length === 1) {
    const unit = units[0];
    const rows: Array<[string, string, string]> = [
      ["Acessos contratados", String(unit.users), "No plano"],
    ];
    if (!s.hideModulePrices)
      rows.push([
        `Módulos (${s.modulePricePeriod === "annual" ? labelsFor(s.billingPeriod).short : "mensal"})`,
        String(unit.modules.length),
        "No pacote",
      ]);
    drawTotals(
      s,
      {
        label: "Usuários e valores",
        header: ["Descrição", "Qtde", "Valor"],
        cols: "a",
        rows,
        totalLabel: s.showMonthlyPrice ? "Total mensal" : undefined,
        totalValue: s.showMonthlyPrice
          ? money(s.totalQuote.monthly)
          : undefined,
      },
      SCOPE_LABEL,
    );
  }
  const note =
    "O escopo é independente por unidade. Nos planos prontos, prevalece o valor do pacote; os valores individuais dos módulos são referências proporcionais à condição negociada.";
  const lines = p.wrap(note, CONTENT_WIDTH, "normal", 8);
  p.ensure(lines.length * 3.8 + 8, SCOPE_LABEL);
  p.y += 5;
  lines.forEach((line) => {
    p.text(line, FRAME_LEFT, p.lineBaseline(p.y, 3.8, 8, "normal"), {
      kind: "normal",
      size: 8,
      color: PAPER.muted,
      maxWidth: CONTENT_WIDTH,
    });
    p.y += 3.8;
  });
}
const ORG_LABEL = "Estrutura do grupo";
const ORG_MAX_MODULES = 6;

function drawOrganogramaSection(s: ScopeContext): void {
  const { p, units } = s;
  const doc = p.doc;
  p.newPage(ORG_LABEL);
  p.opening("Visão consolidada", ["uma visão", "do grupo."]);

  const groupWidth = 84;
  const groupX = (PAGE_WIDTH - groupWidth) / 2;
  const groupTop = p.y;
  const totalUsers = units.reduce((sum, unit) => sum + unit.users, 0);
  const groupHeight = 9 + 6 + 4.6 + 3 + 3.2 + 4 + 2.82 + 2 + 4.9 + 6;
  doc.setFillColor(...PAPER.strong);
  doc.roundedRect(
    groupX,
    groupTop,
    groupWidth,
    groupHeight,
    RADIUS,
    RADIUS,
    "F",
  );
  doc.setDrawColor(...PAPER.strong);
  doc.setLineWidth(0.5);
  doc.roundedRect(
    groupX,
    groupTop,
    groupWidth,
    groupHeight,
    RADIUS,
    RADIUS,
    "D",
  );
  p.block("card", groupX, groupTop, groupWidth, groupHeight);
  const cx = PAGE_WIDTH / 2;
  const gi = groupWidth - 10;
  if (s.icons.building)
    doc.addImage(s.icons.building, "PNG", cx - 2.5, groupTop + 5, 5, 5);
  p.text(
    safeClientName(s.input.clientName),
    cx,
    p.lineBaseline(groupTop + 9 + 6, 4.6, 13, "display"),
    {
      kind: "display",
      size: 13,
      color: PAPER.onStrong,
      align: "center",
      maxWidth: gi,
    },
  );
  p.text(
    `${units.length} unidades · ${usersLabel(totalUsers)}`,
    cx,
    p.lineBaseline(groupTop + 9 + 6 + 4.6 + 3, 3.2, 9, "normal"),
    {
      kind: "normal",
      size: 9,
      color: PAPER.onStrong,
      align: "center",
      maxWidth: gi,
    },
  );
  p.caps(
    "Total consolidado",
    cx,
    p.lineBaseline(groupTop + 9 + 6 + 4.6 + 3 + 3.2 + 4, 2.82, 8, "bold"),
    { color: PAPER.onStrong, align: "center", maxWidth: gi },
  );
  const groupValue = s.showMonthlyPrice
    ? `${formatCurrencyBR(s.totalQuote.monthly)}/mês`
    : `${formatCurrencyBR(s.termQuote.total)}${labelsFor(s.billingPeriod).suffix}`;
  const groupValueSize = p.shrink(groupValue, "display", 14, gi);
  p.text(
    groupValue,
    cx,
    p.lineBaseline(
      groupTop + 9 + 6 + 4.6 + 3 + 3.2 + 4 + 2.82 + 2,
      4.9,
      groupValueSize,
      "display",
    ),
    {
      kind: "display",
      size: groupValueSize,
      color: PAPER.accent,
      align: "center",
      maxWidth: gi,
    },
  );

  // Tronco (8mm) + trilho + perninhas (8mm), como no modelo.
  const columns = units.length <= 2 ? units.length : 3;
  const gap = 4;
  const cardWidth = (CONTENT_WIDTH - gap * (columns - 1)) / columns;
  const stemBottom = groupTop + groupHeight;
  const railY = stemBottom + 8;
  const firstRowTop = railY + 8;
  const inner = cardWidth - 10;

  interface OrgCard {
    unit: PreparedUnit;
    items: string[];
    nameLines: string[];
    height: number;
  }
  const cards: OrgCard[] = units.map((unit) => {
    const names = unit.modules.map((module) =>
      moduleDisplayName(module.code, module.name),
    );
    const items =
      names.length > ORG_MAX_MODULES
        ? [
            ...names.slice(0, ORG_MAX_MODULES - 1),
            `+ ${names.length - (ORG_MAX_MODULES - 1)} outros módulos`,
          ]
        : names;
    const nameLines = p.wrap(unit.name, inner - 6, "bold", 12);
    const height =
      5 +
      nameLines.length * 4.2 +
      3 +
      3.2 +
      (items.length ? 4 + 3 + items.length * 4.4 : 0) +
      4 +
      4 +
      3.2 +
      3 +
      4.6 +
      5;
    return { unit, items, nameLines, height };
  });

  const rowStep = 4;
  const rows: OrgCard[][] = [];
  for (let i = 0; i < cards.length; i += columns)
    rows.push(cards.slice(i, i + columns));

  const drawRow = (row: OrgCard[], top: number, height: number) => {
    row.forEach((card, col) => {
      const x = FRAME_LEFT + col * (cardWidth + gap);
      doc.setFillColor(...PAPER.card);
      doc.roundedRect(x, top, cardWidth, height, RADIUS, RADIUS, "F");
      doc.setDrawColor(...PAPER.hairline);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, top, cardWidth, height, RADIUS, RADIUS, "D");
      p.block("card", x, top, cardWidth, height);
      const x0 = x + 5;
      if (s.icons["building-ink"])
        doc.addImage(s.icons["building-ink"], "PNG", x0, top + 5, 4, 4);
      card.nameLines.forEach((line, index) =>
        p.text(
          line,
          x0 + 6,
          p.lineBaseline(top + 5 + index * 4.2, 4.2, 12, "bold"),
          { kind: "bold", size: 12, color: PAPER.white, maxWidth: inner - 6 },
        ),
      );
      p.text(
        `Plano ${card.unit.planLabel}`,
        x0,
        p.lineBaseline(
          top + 5 + card.nameLines.length * 4.2 + 3,
          3.2,
          9,
          "normal",
        ),
        { kind: "normal", size: 9, color: PAPER.muted, maxWidth: inner },
      );
      let cursor = top + 5 + card.nameLines.length * 4.2 + 3 + 3.2;
      if (card.items.length) {
        cursor += 4;
        p.hairline(x0, cursor, x + cardWidth - 5);
        cursor += 3;
        card.items.forEach((item, index) => {
          const baseline = p.lineBaseline(
            cursor + index * 4.4,
            4.4,
            8.5,
            "normal",
          );
          const module = card.unit.modules[index];
          const icon = item.startsWith("+")
            ? s.icons.more
            : s.icons[`module-ink:${module?.code}`];
          if (icon) doc.addImage(icon, "PNG", x0, baseline - 2.6, 3, 3);
          p.text(item, x0 + 4, baseline, {
            kind: "normal",
            size: 8.5,
            color: BODY_TEXT,
            maxWidth: inner - 4,
          });
        });
      }
      // Rodapé do cartão colado na base: usuários + valor da unidade.
      const value = s.showMonthlyPrice
        ? `${formatCurrencyBR(card.unit.quote.monthly)}/mês`
        : `${formatCurrencyBR(unitTermAmount(s, card.unit))}${labelsFor(s.billingPeriod).suffix}`;
      const footTop = top + height - 5 - 4.6 - 3 - 3.2;
      p.hairline(x0, footTop - 4, x + cardWidth - 5);
      p.text(
        usersLabel(card.unit.users),
        x0,
        p.lineBaseline(footTop, 3.2, 9, "normal"),
        { kind: "normal", size: 9, color: PAPER.muted, maxWidth: inner },
      );
      const valueSize = p.shrink(value, "display", 13, inner);
      p.text(
        value,
        x0,
        p.lineBaseline(footTop + 3.2 + 3, 4.6, valueSize, "display"),
        {
          kind: "display",
          size: valueSize,
          color: PAPER.green,
          maxWidth: inner,
        },
      );
    });
  };

  // Só a 1ª linha (filhas diretas do grupo) liga ao trilho; as demais são irmãs:
  // ganham apenas um toco curto, sem fingir subordinação à unidade de cima.
  let top = firstRowTop;
  let onFirstPage = true;
  rows.forEach((row, rowIndex) => {
    const height = Math.max(...row.map((card) => card.height));
    if (rowIndex > 0 && top + height > BODY_BOTTOM) {
      p.newPage(ORG_LABEL);
      top = BODY_TOP;
      onFirstPage = false;
    }
    if (rowIndex === 0) {
      doc.setDrawColor(...PAPER.outline);
      doc.setLineWidth(0.4);
      doc.line(cx, stemBottom, cx, railY);
      const centers = row.map(
        (_, col) => FRAME_LEFT + col * (cardWidth + gap) + cardWidth / 2,
      );
      if (centers.length > 1)
        doc.line(Math.min(...centers), railY, Math.max(...centers), railY);
      centers.forEach((center) => doc.line(center, railY, center, top));
    } else if (onFirstPage) {
      doc.setDrawColor(...PAPER.outline);
      doc.setLineWidth(0.4);
      row.forEach((_, col) => {
        const center = FRAME_LEFT + col * (cardWidth + gap) + cardWidth / 2;
        doc.line(center, top - rowStep, center, top);
      });
    }
    drawRow(row, top, height);
    top += height + 8;
  });
  p.y = top;
  drawWideInvestment(s, ORG_LABEL);
}

/** Estrelas vetoriais preservam o amarelo e a nitidez em qualquer escala do PDF. */
function drawReviewStars(p: Painter, x: number, y: number, size: number): void {
  p.doc.setFillColor(245, 180, 0);
  for (let star = 0; star < 5; star += 1) {
    const points = Array.from({ length: 10 }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      const radius = size * (index % 2 ? 0.23 : 0.5);
      return [
        x + star * (size + 0.8) + size / 2 + Math.cos(angle) * radius,
        y + size / 2 + Math.sin(angle) * radius,
      ];
    });
    p.doc.lines(
      points
        .slice(1)
        .map((point, index) => [
          point[0] - points[index][0],
          point[1] - points[index][1],
        ]),
      points[0][0],
      points[0][1],
      [1, 1],
      "F",
      true,
    );
  }
  p.block("stars", x, y, size * 5 + 3.2, size, "5 estrelas no Google");
}

function reviewRichRuns(review: ProposalReview): RichRun[] {
  const text = `"${latin1(review.text)}"`;
  const ranges = review.highlights
    .map((highlight) => {
      const phrase = latin1(highlight);
      return { start: text.indexOf(phrase), length: phrase.length };
    })
    .filter((range) => range.start >= 0);
  // Mantém as aspas e a pontuação coladas às palavras, inclusive nas bordas do negrito.
  return Array.from(text.matchAll(/\S+/g), (match) => ({
    text: match[0],
    bold: ranges.some(
      (range) =>
        match.index < range.start + range.length &&
        match.index + match[0].length > range.start,
    ),
  }));
}

function drawTrustPage(s: ScopeContext) {
  const { p, icons } = s;
  const doc = p.doc;
  const label = "Clientes e confiança";
  p.newPage(label);
  p.opening("Experiências reais de clientes", [
    "Quem usa a Dominex,",
    "recomenda.",
  ]);
  const top = p.y;
  if (icons.google)
    doc.addImage(icons.google, "PNG", FRAME_LEFT, top, 25, (25 * 24) / 74);
  else
    p.text("Google", FRAME_LEFT, top + 7, {
      kind: "bold",
      size: 19,
      color: PAPER.white,
    });
  drawReviewStars(p, FRAME_LEFT + 31, top + 1.5, 4);
  p.text("Avaliações públicas de clientes", FRAME_LEFT + 60, top + 6, {
    kind: "normal",
    size: 10,
    color: PAPER.muted,
    maxWidth: CONTENT_WIDTH - 60,
  });
  doc.link(FRAME_LEFT, top, CONTENT_WIDTH, 12, { url: PROPOSAL_REVIEWS_URL });
  p.y += 18;
  PROPOSAL_PDF_REVIEWS.forEach((review) => {
    const excerpt = review.text.length > 700;
    const visible = { ...review, text: excerpt ? review.excerpt : review.text };
    const lines = p.layoutRich(reviewRichRuns(visible), CONTENT_WIDTH - 16, 11);
    const height = 20 + lines.length * 5.2 + 6 + (excerpt ? 5 : 0);
    p.ensure(height + 4, label);
    const y = p.y;
    doc.setFillColor(...PAPER.card);
    doc.roundedRect(FRAME_LEFT, y, CONTENT_WIDTH, height, RADIUS, RADIUS, "F");
    const photo = icons[`review:${review.id}`];
    if (photo) {
      doc.saveGraphicsState();
      doc.circle(FRAME_LEFT + 13.5, y + 11.5, 5.5, null);
      doc.clip();
      doc.discardPath();
      doc.addImage(photo, "PNG", FRAME_LEFT + 8, y + 6, 11, 11);
      doc.restoreGraphicsState();
    }
    p.text(review.name, FRAME_LEFT + 24, y + 10, {
      kind: "bold",
      size: 10,
      color: PAPER.white,
      maxWidth: CONTENT_WIDTH - 32,
    });
    drawReviewStars(p, FRAME_LEFT + 24, y + 13, 2.8);
    p.drawRich(lines, FRAME_LEFT + 8, y + 20, {
      size: 11,
      lineHeight: 5.2,
      width: CONTENT_WIDTH - 16,
      normal: BODY_TEXT,
      bold: PAPER.strong,
    });
    if (excerpt)
      p.text("Trecho da avaliação", FRAME_LEFT + 8, y + height - 4, {
        kind: "normal",
        size: 8,
        color: PAPER.muted,
        maxWidth: CONTENT_WIDTH - 16,
      });
    doc.link(FRAME_LEFT, y, CONTENT_WIDTH, height, {
      url: PROPOSAL_REVIEWS_URL,
    });
    p.block("card", FRAME_LEFT, y, CONTENT_WIDTH, height, review.name);
    p.y += height + 4;
  });
  p.ensure(15, label);
  p.y += 3;
  p.text("Leia as avaliações completas no Google", FRAME_LEFT, p.y + 4, {
    kind: "bold",
    size: 9,
    color: PAPER.green,
  });
  doc.link(FRAME_LEFT, p.y, CONTENT_WIDTH, 10, { url: PROPOSAL_REVIEWS_URL });
}
const PAY_LABEL = "Investimento e benefícios";
function drawPaymentPage(s: ScopeContext): void {
  const { p, termQuote: payment } = s;
  const doc = p.doc;
  const discounted = hasTermDiscount(payment);
  p.newPage(PAY_LABEL);
  p.opening(
    "Proposta preparada para",
    p.wrap(safeClientName(s.input.clientName), CONTENT_WIDTH, "display", 22),
  );
  p.y -= 5;

  const top = p.y;
  const half = CONTENT_WIDTH / 2;
  const annualX = discounted ? FRAME_LEFT + half + 6 : FRAME_LEFT;
  const annualWidth = discounted ? half - 6 : CONTENT_WIDTH;
  p.caps(labelsFor(s.billingPeriod).plan, FRAME_LEFT, top + 3, {
    color: PAPER.green,
  });
  if (discounted) {
    const badge = `${formatDiscountPercent(payment.discountPercent)}% de desconto`;
    const width = p.measure(badge, "bold", 9) + 8;
    const x = FRAME_RIGHT - width;
    doc.setFillColor(...PAPER.red);
    doc.roundedRect(x, top - 2, width, 7, 3.5, 3.5, "F");
    p.text(badge, x + width / 2, p.capBaseline(top + 1.5, 9, "bold"), {
      kind: "bold",
      size: 9,
      color: PAPER.onStrong,
      align: "center",
      maxWidth: width,
    });
    p.block("pill", x, top - 2, width, 7, badge);
  }
  const valueTop = top + 12;
  const suffix = labelsFor(s.billingPeriod).suffix;
  let priceSize = discounted ? 26 : 32;
  let suffixSize = 11;
  while (
    discounted &&
    priceSize > 9 &&
    (p.measure(formatCurrencyBR(payment.full), "display", priceSize) +
      p.measure(suffix, "bold", suffixSize) >
      half - 10 ||
      p.measure(formatCurrencyBR(payment.total), "display", priceSize) +
        p.measure(suffix, "bold", suffixSize) >
        annualWidth)
  ) {
    priceSize -= 1;
    suffixSize = Math.max(8, Math.min(suffixSize, priceSize * 0.55));
  }
  if (discounted) {
    p.text("Valor-base", FRAME_LEFT, valueTop, {
      kind: "normal",
      size: 11,
      color: PAPER.muted,
    });
    p.bigPrice(FRAME_LEFT, valueTop + 14, payment.full, {
      bigSize: priceSize,
      smallSize: suffixSize,
      bigColor: PAPER.redInk,
      smallColor: PAPER.muted,
      suffix,
      maxWidth: half - 10,
    });
    const basePrice = p.layout.texts[p.layout.texts.length - 1];
    const amount = basePrice.parts[0];
    doc.setDrawColor(...PAPER.redInk);
    doc.setLineWidth(0.45);
    doc.line(
      FRAME_LEFT,
      valueTop + 14 - basePrice.size * PT_MM * 0.32,
      FRAME_LEFT +
        p.measure(amount.text, "display", amount.size ?? basePrice.size),
      valueTop + 14 - basePrice.size * PT_MM * 0.32,
    );
    doc.setDrawColor(...PAPER.hairline);
    doc.setLineWidth(0.3);
    doc.line(FRAME_LEFT + half, valueTop - 3, FRAME_LEFT + half, valueTop + 20);
    p.text("Com desconto", annualX, valueTop, {
      kind: "bold",
      size: 11,
      color: PAPER.white,
      maxWidth: annualWidth,
    });
  }
  p.bigPrice(annualX, valueTop + 14, payment.total, {
    bigSize: priceSize,
    smallSize: suffixSize,
    bigColor: PAPER.white,
    smallColor: PAPER.muted,
    suffix,
    maxWidth: annualWidth,
  });
  p.y = valueTop + 23;
  if (discounted) {
    p.text(
      `e economiza ${formatCurrencyBR(payment.savings)} ${labelsFor(s.billingPeriod).savings}`,
      annualX,
      p.y + 3,
      {
        kind: "bold",
        size: 10,
        color: PAPER.green,
        maxWidth: annualWidth,
      },
    );
    p.y += 8;
  }
  // Alternativas só entram se foram escolhidas no modal; o anual continua em foco.
  const alternatives = [
    ...(s.showPixInstallments
      ? [
          `Em até ${s.installments}× de ${formatCurrencyBR(payment.pixInstallment)} no Pix`,
        ]
      : []),
    ...(s.showMonthlyPrice
      ? [`Opção mensal: ${formatCurrencyBR(payment.monthly)}/mês`]
      : []),
  ];
  alternatives.forEach((text) => {
    p.text(text, FRAME_LEFT, p.y + 4, {
      kind: "bold",
      size: 12,
      color: PAPER.white,
    });
    p.y += 7;
  });
  p.y += 2;
  p.hairline(FRAME_LEFT, p.y, FRAME_RIGHT);
  p.y += 7;

  p.text("Seu plano também inclui", FRAME_LEFT, p.y + 4, {
    kind: "bold",
    size: 14,
    color: PAPER.white,
  });
  p.y += 10;
  const benefits: Array<{
    icon: string;
    title: string;
    detail?: string;
    secondary?: boolean;
  }> = [
    { icon: "education", title: "Aprenda do zero com tutoriais gravados" },
    {
      icon: "whatsapp",
      title: "Grupo de suporte exclusivo no WhatsApp",
      detail: "Segunda a Sexta: de 08h a 20h. Sábado: de 08h a 13h.",
    },
    {
      icon: "devices",
      title: "Acesso em qualquer dispositivo",
      detail: "Computador, celular e tablet.",
    },
    {
      icon: "ease",
      title: "Fácil de usar",
      detail: "Inclusive para leigos em tecnologia.",
      secondary: true,
    },
    {
      icon: "sector",
      title:
        s.input.businessCore === "retail"
          ? "Desenvolvido para lojas e vendas"
          : "Desenvolvido para serviços e equipes em campo",
      secondary: true,
    },
    {
      icon: "cloud",
      title: "Infraestrutura em nuvem",
      detail: "Atualizações e melhorias constantes.",
      secondary: true,
    },
    {
      icon: "privacy",
      title: "Dados protegidos e criptografados",
      detail:
        "Privacidade assegurada pela LGPD (Lei Geral de Proteção de Dados).",
      secondary: true,
    },
    {
      icon: "payment",
      title: "Pagamento seguro via Asaas com nota fiscal",
      detail: "Emitimos a nota fiscal da assinatura a cada pagamento.",
      secondary: true,
    },
  ];
  const gap = 10;
  const colWidth = (CONTENT_WIDTH - gap) / 2;
  for (let index = 0; index < benefits.length; index += 2) {
    const pair = benefits.slice(index, index + 2).map((benefit) => ({
      ...benefit,
      titleLines: p.wrap(
        benefit.title,
        colWidth - 5,
        benefit.secondary ? "normal" : "bold",
        10,
      ),
      detailLines:
        benefit.icon === "whatsapp"
          ? ["Segunda a Sexta: de 08h a 20h.", "Sábado: de 08h a 13h."]
          : benefit.detail
            ? p.wrap(benefit.detail, colWidth - 5, "normal", 9)
            : [],
    }));
    const height =
      Math.max(
        ...pair.map(
          (item) =>
            item.titleLines.length * 4.5 +
            (item.detailLines.length ? 1.2 + item.detailLines.length * 4 : 0),
        ),
      ) + (index < 4 ? 5 : 4);
    p.ensure(height, PAY_LABEL);
    const rowTop = p.y;
    pair.forEach((item, col) => {
      const x = FRAME_LEFT + col * (colWidth + gap);
      const icon = s.icons[item.icon];
      if (icon) doc.addImage(icon, "PNG", x - 0.3, rowTop + 0.2, 4.2, 4.2);
      let y = rowTop;
      const titleKind: Kind = item.secondary ? "normal" : "bold";
      const titleColor = item.secondary ? PAPER.muted : PAPER.white;
      item.titleLines.forEach((line) => {
        const baseline = p.lineBaseline(y, 4.5, 10, titleKind);
        if (
          item.icon === "payment" &&
          line.includes("Asaas") &&
          s.icons.asaas
        ) {
          const [before, after] = line.split("Asaas");
          const logoX = x + 5 + p.measure(before, titleKind, 10);
          const logoW = p.measure("Asaas", titleKind, 10);
          p.text(before, x + 5, baseline, {
            kind: titleKind,
            size: 10,
            color: titleColor,
            maxWidth: colWidth - 5,
          });
          doc.addImage(
            s.icons.asaas,
            "PNG",
            logoX,
            baseline - logoW / 5.88,
            logoW,
            logoW / 5.88,
          );
          p.text(
            after,
            logoX + logoW + p.measure(" ", titleKind, 10),
            baseline,
            {
              kind: titleKind,
              size: 10,
              color: titleColor,
              maxWidth: colWidth - 5 - (logoX - x - 5) - logoW,
            },
          );
        } else
          p.text(line, x + 5, baseline, {
            kind: titleKind,
            size: 10,
            color: titleColor,
            maxWidth: colWidth - 5,
          });
        y += 4.5;
      });
      y += 1.2;
      item.detailLines.forEach((line) => {
        p.text(line, x + 5, p.lineBaseline(y, 4, 9, "normal"), {
          kind: "normal",
          size: 9,
          color: PAPER.muted,
          maxWidth: colWidth - 5,
        });
        y += 4;
      });
    });
    p.y = rowTop + height;
  }

  // Parceria em faixa única: logo oficial e mesmo benefício comercial da página.
  p.y += 2;
  const partnerTextWidth = CONTENT_WIDTH - 44;
  const partnerTitle = p.wrap(
    REVALOR_BENEFIT.title,
    partnerTextWidth,
    "bold",
    10,
  );
  if (
    partnerTitle.length > 1 &&
    !partnerTitle[partnerTitle.length - 1].includes(" ")
  ) {
    const previous = partnerTitle[partnerTitle.length - 2].split(" ");
    partnerTitle[partnerTitle.length - 1] =
      `${previous.pop()} ${partnerTitle[partnerTitle.length - 1]}`;
    partnerTitle[partnerTitle.length - 2] = previous.join(" ");
  }
  const partnerDetail = p.wrap(
    REVALOR_BENEFIT.description,
    partnerTextWidth,
    "normal",
    9,
  );
  const partnerHeight =
    Math.max(10, partnerTitle.length * 4.5 + 1.2 + partnerDetail.length * 4) +
    10;
  p.ensure(partnerHeight, PAY_LABEL);
  const partnerY = p.y;
  doc.setFillColor(...PAPER.green);
  doc.roundedRect(FRAME_LEFT, partnerY, 24, 5.5, 1, 1, "F");
  if (s.icons.gift)
    doc.addImage(s.icons.gift, "PNG", FRAME_LEFT + 2, partnerY + 1, 3.5, 3.5);
  p.text("BRINDE", FRAME_LEFT + 7, p.capBaseline(partnerY + 2.75, 8, "bold"), {
    kind: "bold",
    size: 8,
    color: PAPER.onStrong,
    maxWidth: 15,
  });
  const availabilityWidth = p.measure(REVALOR_BENEFIT.availability, "bold", 8);
  p.text(
    REVALOR_BENEFIT.availability,
    FRAME_LEFT + 29,
    p.capBaseline(partnerY + 1.7, 8, "bold"),
    {
      kind: "bold",
      size: 8,
      color: [185, 28, 28],
      maxWidth: CONTENT_WIDTH - 29,
    },
  );
  doc.setFillColor(254, 226, 226);
  doc.roundedRect(
    FRAME_LEFT + 29,
    partnerY + 4.3,
    availabilityWidth,
    1.6,
    0.7,
    0.7,
    "F",
  );
  doc.setFillColor(220, 38, 38);
  doc.roundedRect(
    FRAME_LEFT + 29,
    partnerY + 4.3,
    availabilityWidth * 0.9,
    1.6,
    0.7,
    0.7,
    "F",
  );
  if (s.icons.revalor)
    doc.addImage(
      s.icons.revalor,
      "PNG",
      FRAME_LEFT,
      partnerY + 8,
      36,
      (36 * 212) / 816,
    );
  else
    p.text("Revalor®", FRAME_LEFT, partnerY + 14, {
      kind: "bold",
      size: 15,
      color: PAPER.green,
      maxWidth: 36,
    });
  let partnerTextY = partnerY + 8;
  partnerTitle.forEach((line) => {
    p.text(
      line,
      FRAME_LEFT + 44,
      p.lineBaseline(partnerTextY, 4.5, 10, "bold"),
      {
        kind: "bold",
        size: 10,
        color: PAPER.white,
        maxWidth: partnerTextWidth,
      },
    );
    partnerTextY += 4.5;
  });
  partnerTextY += 1.2;
  partnerDetail.forEach((line) => {
    p.text(
      line,
      FRAME_LEFT + 44,
      p.lineBaseline(partnerTextY, 4, 9, "normal"),
      {
        kind: "normal",
        size: 9,
        color: PAPER.muted,
        maxWidth: partnerTextWidth,
      },
    );
    partnerTextY += 4;
  });
  p.block("box", FRAME_LEFT, partnerY, CONTENT_WIDTH, partnerHeight);
  p.y += partnerHeight;

  // Um único bloco de garantia, medido junto às condições para não separar o fechamento.
  const guaranteeTitle = p.wrap(
    "14 dias de garantia de reembolso integral: sua satisfação ou seu dinheiro de volta.",
    CONTENT_WIDTH - 42,
    "bold",
    11,
  );
  const guaranteeText = p.layoutRich(
    [
      {
        text: "O prazo previsto no Código de Defesa do Consumidor para contratações online é de 7 dias;",
      },
      { text: "nós dobramos esta aposta e te damos 14", bold: true },
      { text: "pois confiamos em nosso produto." },
    ],
    CONTENT_WIDTH - 42,
    9,
  );
  const guaranteeHeight =
    Math.max(30, guaranteeTitle.length * 4.7 + 2 + guaranteeText.length * 4) +
    10;
  const conditions = p.wrap(
    `Sem fidelidade, multa, carência ou custo de implantação. Proposta válida por ${s.input.validityDays ?? 15} dias.`,
    CONTENT_WIDTH - 6,
    "normal",
    9,
  );
  p.y += 2;
  p.ensure(guaranteeHeight + 2 + conditions.length * 4 + 1, PAY_LABEL);
  const gy = p.y;
  p.hairline(FRAME_LEFT, gy, FRAME_RIGHT);
  let textTop = gy + 6;
  guaranteeTitle.forEach((line) => {
    p.text(line, FRAME_LEFT, p.lineBaseline(textTop, 4.7, 11, "bold"), {
      kind: "bold",
      size: 11,
      color: PAPER.white,
      maxWidth: CONTENT_WIDTH - 42,
    });
    textTop += 4.7;
  });
  p.drawRich(guaranteeText, FRAME_LEFT, textTop + 2, {
    size: 9,
    lineHeight: 4,
    width: CONTENT_WIDTH - 42,
    normal: PAPER.muted,
    bold: PAPER.white,
  });
  if (s.guaranteeDataUrl) {
    doc.addImage(
      s.guaranteeDataUrl,
      "PNG",
      FRAME_RIGHT - 30,
      gy + (guaranteeHeight - 30) / 2,
      30,
      30,
    );
  } else {
    p.text("14 DIAS", FRAME_RIGHT - 15, gy + guaranteeHeight / 2, {
      kind: "bold",
      size: 15,
      color: PAPER.green,
      align: "center",
      maxWidth: 30,
    });
  }
  p.y = gy + guaranteeHeight + 2;
  if (s.icons.conditions)
    doc.addImage(s.icons.conditions, "PNG", FRAME_LEFT, p.y + 0.2, 4, 4);
  conditions.forEach((line) => {
    p.text(line, FRAME_LEFT + 6, p.lineBaseline(p.y, 4, 9, "normal"), {
      kind: "normal",
      size: 9,
      color: PAPER.muted,
      maxWidth: CONTENT_WIDTH - 6,
    });
    p.y += 4;
  });
}

export async function buildProposalSimulatorPdfDoc(
  input: GenerateProposalPdfInput,
) {
  if (!input.units.length)
    throw new Error("Adicione pelo menos uma unidade à proposta.");
  const issuedAt = input.issuedAt ?? new Date();
  const metadata = buildProposalPdfMetadata(
    input.clientName,
    input.units.length,
    issuedAt,
    input.validityDays ?? 15,
  );
  const safeImage = (url: string) => imageAsDataUrl(url).catch(() => "");
  const [logo, lightLogo, cover, assets] = await Promise.all([
    safeImage(input.logoUrl),
    input.lightLogoDataUrl ?? safeImage(lightLogoUrl),
    input.coverImageDataUrl ?? safeImage(coverImageUrl),
    input.iconDataUrls ??
      import("./proposalPdfIcons").then((module) =>
        module.loadProposalPdfAssets(),
      ),
  ]);
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const displayFont = await ensureDisplayFont(doc);
  const units = prepareUnits(input);
  const billingPeriod = input.billingPeriod ?? "annual";
  const termQuote = {
    ...quoteProposalPeriod(input.totals, billingPeriod),
    monthly: input.totals.monthly,
  };
  drawPhotoCover(doc, {
    label: `Proposta comercial · ${metadata.code}`,
    title:
      input.businessCore === "retail"
        ? "Proposta de sistema de gestão para lojas"
        : "Proposta de sistema de gestão para serviços",
    subtitle: [
      { text: "A operação inteira num lugar só: " },
      {
        text:
          input.businessCore === "retail"
            ? "vendas, caixa, estoque e financeiro"
            : "ordens de serviço, agenda, orçamentos e financeiro",
        bold: true,
      },
      { text: ", sem planilha, sem retrabalho, sem papel." },
    ],
    moduleItems: [
      units.length === 1 ? units[0].planName : `${units.length} unidades`,
      ...new Set(
        units.flatMap((u) =>
          u.modules.filter((m) => m.code !== "basic").map((m) => m.name),
        ),
      ),
      usersLabel(units.reduce((n, u) => n + u.users, 0)),
    ],
    clientName: metadata.clientName,
    unitLabel: units.length === 1 ? units[0].name : metadata.unitSummary,
    dateLabel: "Data da proposta",
    dateValue: metadata.issuedLabel,
    rightLabel: "Validade",
    rightValue: `${input.validityDays ?? 15} dias`,
    logoDataUrl: logo,
    coverImageDataUrl: cover,
    displayFont,
  });
  const p = new Painter(
    doc,
    displayFont,
    metadata.code,
    metadata.clientName,
    lightLogo,
  );
  const s: ScopeContext = {
    p,
    input,
    units,
    billingPeriod,
    termQuote,
    totalQuote: { monthly: input.totals.monthly },
    hideModulePrices: input.showModulePrices !== true,
    modulePricePeriod: input.modulePricePeriod ?? "monthly",
    showMonthlyPrice: input.showMonthlyPrice !== false,
    showPixInstallments: input.showPixInstallments !== false,
    installments: input.totals.installments,
    guaranteeDataUrl: assets.guarantee ?? "",
    icons: assets,
  };
  drawScopeSection(s);
  if (units.length > 1) drawOrganogramaSection(s);
  drawTrustPage(s);
  drawPaymentPage(s);
  p.drawCounters();
  doc.setProperties({
    title: `Proposta Dominex - ${metadata.clientName}`,
    author: "Dominex",
    subject: labelsFor(billingPeriod).plan,
    creator: "Dominex",
  });
  return { doc, metadata, layout: p.layout };
}
export async function generateProposalSimulatorPdf(
  input: GenerateProposalPdfInput,
): Promise<void> {
  const { doc, metadata } = await buildProposalSimulatorPdfDoc(input);
  doc.save(metadata.filename);
}
