import { jsPDF } from "jspdf";
import type { ProposalDiscount } from "@/lib/publicProposal";
import {
  allocateProposalAmount,
  proposalPeriodLabels,
  quoteProposalPeriod,
  type ProposalBillingPeriod,
} from "@/lib/proposal/period";
import {
  PROPOSAL_BENEFITS,
  PROPOSAL_MORE_BENEFITS,
  PROPOSAL_GUARANTEE,
  REVALOR_BENEFIT,
} from "@/lib/proposal/benefits";
import { PROPOSAL_REVIEWS, PROPOSAL_REVIEWS_URL } from "@/lib/proposal/reviews";
import type { BusinessCore } from "@/lib/businessCore";

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 16;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const DARK: [number, number, number] = [7, 12, 11];
const CARD: [number, number, number] = [18, 25, 23];
const HAIRLINE: [number, number, number] = [42, 49, 47];
const MUTED: [number, number, number] = [150, 158, 155];
const WHITE: [number, number, number] = [247, 249, 248];
const GREEN: [number, number, number] = [20, 215, 137];
const GREEN_DARK_BG: [number, number, number] = [11, 35, 27];
const PILL_OUTLINE: [number, number, number] = [70, 78, 75];

const DISPLAY_FONT = "ArchivoBlack";

/** addFileToVFS/addFont são por instância de jsPDF — precisa rodar de novo a cada doc novo. */
async function ensureDisplayFont(doc: jsPDF): Promise<string> {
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

function annualPriceFactor(input: GenerateProposalPdfInput): number {
  if (input.totals.monthlyFull <= 0) return 12;
  return input.totals.yearlyDiscounted / input.totals.monthlyFull;
}

function moduleDisplayValue(
  input: GenerateProposalPdfInput,
  monthlyPrice: number,
): number {
  const value =
    input.modulePricePeriod === "annual"
      ? monthlyPrice * annualPriceFactor(input)
      : monthlyPrice;
  return Math.round(value * 100) / 100;
}

function proposalDiscountLabel(
  discount: ProposalDiscount,
  amount: number,
): string {
  if (amount <= 0) return "SEM DESCONTO";
  if (discount.mode === "percent") {
    return `${discount.value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% DE DESCONTO`;
  }
  return `${money(amount)} DE DESCONTO`;
}

function compactDiscountLabel(
  discount: ProposalDiscount,
  amount: number,
): string {
  if (amount <= 0) return "SEM DESCONTO";
  return discount.mode === "percent"
    ? `${discount.value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% OFF`
    : `${money(amount)} OFF`;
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

/** Separa um valor monetário em parte inteira ("R$ 1.234") e parte decimal (",56"). */
function moneyParts(value: number): { intPart: string; centsPart: string } {
  const full = money(value);
  const commaIndex = full.lastIndexOf(",");
  if (commaIndex === -1) return { intPart: full, centsPart: "" };
  return {
    intPart: full.slice(0, commaIndex),
    centsPart: full.slice(commaIndex),
  };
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

function setTextColor(doc: jsPDF, color: [number, number, number]) {
  doc.setTextColor(color[0], color[1], color[2]);
}

function setDrawColor(doc: jsPDF, color: [number, number, number]) {
  doc.setDrawColor(color[0], color[1], color[2]);
}

function setFillColor(doc: jsPDF, color: [number, number, number]) {
  doc.setFillColor(color[0], color[1], color[2]);
}

function addDarkPage(doc: jsPDF) {
  setFillColor(doc, DARK);
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, "F");
}

/**
 * Quebra texto em linhas considerando `charSpace` (letter-spacing) — `splitTextToSize` do jsPDF
 * ignora esse parâmetro na medição, então com letter-spacing ativo ele mede a largura menor do
 * que a realmente desenhada e deixa o texto estourar a margem em vez de quebrar linha.
 */
function splitWithCharSpace(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  charSpace: number,
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    const width = doc.getTextWidth(candidate) + candidate.length * charSpace;
    if (width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  });
  if (current) lines.push(current);
  return lines;
}

/** Trunca com reticências pra caber em uma única linha — usa a fonte/tamanho já ativos no doc. */
function ellipsizeToWidth(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  const ellipsis = "…";
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${text.slice(0, mid).trimEnd()}${ellipsis}`;
    if (doc.getTextWidth(candidate) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return `${text.slice(0, lo).trimEnd()}${ellipsis}`;
}

/**
 * jsPDF mede `align: 'right'`/`'center'` com `doc.getStringUnitWidth` puro — ignora `charSpace`
 * (letter-spacing), então um texto com letter-spacing alinhado à direita estoura a margem (a
 * extensão real desenhada é maior do que a largura usada pro cálculo do alinhamento). Medimos
 * manualmente somando o espaçamento extra entre caracteres e posicionamos à esquerda.
 */
function charSpaceWidth(doc: jsPDF, text: string, charSpace: number): number {
  return doc.getTextWidth(text) + Math.max(0, text.length - 1) * charSpace;
}

function drawRightAligned(
  doc: jsPDF,
  text: string,
  rightX: number,
  y: number,
  charSpace = 0,
) {
  const width = charSpaceWidth(doc, text, charSpace);
  doc.text(text, rightX - width, y, charSpace ? { charSpace } : undefined);
}

function roundedRectOutline(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: [number, number, number],
) {
  setDrawColor(doc, color);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, r, r, "S");
}

/** Desenha um valor grande em 2 runs: parte inteira grande + ",centavos"/sufixo pequeno, alinhado à esquerda. */
function drawBigMoney(
  doc: jsPDF,
  displayFont: string,
  value: number,
  x: number,
  y: number,
  bigSize: number,
  smallSize: number,
  color: [number, number, number],
  suffix = "",
): number {
  const { intPart, centsPart } = moneyParts(value);
  setTextColor(doc, color);
  doc.setFont(displayFont, "normal");
  doc.setFontSize(bigSize);
  doc.text(intPart, x, y);
  const intWidth = doc.getTextWidth(intPart);
  doc.setFontSize(smallSize);
  doc.text(`${centsPart}${suffix}`, x + intWidth, y);
  return x + intWidth + doc.getTextWidth(`${centsPart}${suffix}`);
}

/** Desenha um parágrafo com trechos em bold branco dentro de texto muted, quebrando linha automaticamente. */
function drawRichParagraph(
  doc: jsPDF,
  runs: { text: string; bold: boolean }[],
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
): number {
  doc.setFontSize(fontSize);
  type Word = { text: string; bold: boolean };
  // Tokeniza o texto já concatenado (não por run isolada): um espaço pode cair exatamente na
  // fronteira entre dois runs (ex. run bold terminando em "mês" seguido de run normal começando
  // com " e pode..."), e dividir run a run derruba esse espaço de fronteira (vira "mêse").
  const fullText = runs.map((run) => run.text).join("");
  const boldAtIndex: boolean[] = [];
  runs.forEach((run) => {
    for (let i = 0; i < run.text.length; i += 1) boldAtIndex.push(run.bold);
  });
  const words: Word[] = [];
  let cursor = 0;
  while (cursor < fullText.length) {
    let end = cursor;
    while (end < fullText.length && fullText[end] !== " ") end += 1;
    if (end > cursor) {
      const hasTrailingSpace = fullText[end] === " ";
      words.push({
        text: fullText.slice(cursor, end) + (hasTrailingSpace ? " " : ""),
        bold: boldAtIndex[cursor],
      });
    }
    cursor = end + 1;
  }

  let lineWords: Word[] = [];
  let lineWidth = 0;
  let cursorY = y;
  const flushLine = () => {
    let cursorX = x;
    lineWords.forEach((word) => {
      doc.setFont("helvetica", word.bold ? "bold" : "normal");
      setTextColor(doc, word.bold ? WHITE : MUTED);
      doc.text(word.text, cursorX, cursorY);
      cursorX += doc.getTextWidth(word.text);
    });
    cursorY += lineHeight;
    lineWords = [];
    lineWidth = 0;
  };

  words.forEach((word) => {
    doc.setFont("helvetica", word.bold ? "bold" : "normal");
    const wordWidth = doc.getTextWidth(word.text);
    if (lineWidth + wordWidth > maxWidth && lineWords.length > 0) {
      flushLine();
    }
    lineWords.push(word);
    lineWidth += wordWidth;
  });
  if (lineWords.length > 0) flushLine();

  return cursorY;
}

function addSectionHeader(
  doc: jsPDF,
  displayFont: string,
  eyebrow: string,
  titleLines: string[],
  pageLabel: string,
): number {
  setTextColor(doc, GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(eyebrow.toUpperCase(), MARGIN, 19, { charSpace: 1.4 });
  setTextColor(doc, MUTED);
  drawRightAligned(doc, pageLabel, PAGE_WIDTH - MARGIN, 19, 1.2);

  setTextColor(doc, WHITE);
  doc.setFont(displayFont, "normal");
  doc.setFontSize(26);
  let y = 35;
  titleLines.forEach((line) => {
    doc.text(line, MARGIN, y);
    y += 9.5;
  });
  return y + 6;
}

function addFooter(doc: jsPDF, code: string, page: number, total: number) {
  setDrawColor(doc, HAIRLINE);
  doc.line(MARGIN, PAGE_HEIGHT - 14, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 14);
  setTextColor(doc, MUTED);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(`DOMINEX · ${code}`, MARGIN, PAGE_HEIGHT - 8);
  doc.text(`${page} / ${total}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 8, {
    align: "right",
  });
}

// ---------- Capa ----------

function drawCoverPage(
  doc: jsPDF,
  displayFont: string,
  input: GenerateProposalPdfInput,
  metadata: ProposalPdfMetadata,
  logoDataUrl: string,
  issuedAt: Date,
) {
  addDarkPage(doc);

  setTextColor(doc, MUTED);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.text("DOMINEX", MARGIN, 19, { charSpace: 1.4 });
  drawRightAligned(
    doc,
    `PROPOSTA ${metadata.code}`,
    PAGE_WIDTH - MARGIN,
    19,
    1,
  );

  // Logo — mantém proporção 58×11.6mm. Desce pra ~25% da altura da página (referência).
  try {
    doc.addImage(logoDataUrl, "PNG", MARGIN, 70, 58, 11.6, undefined, "FAST");
  } catch {
    // Se o logo não puder ser decodificado, segue sem travar a geração.
  }

  const titleX = MARGIN;
  let titleY = 117;
  setTextColor(doc, WHITE);
  doc.setFont(displayFont, "normal");
  doc.setFontSize(34);
  doc.text("Proposta", titleX, titleY);
  titleY += 11.5;

  doc.setFontSize(metadata.clientName.length > 70 ? 24 : 30);
  const clientLines: string[] = doc.splitTextToSize(metadata.clientName, 160);
  clientLines.forEach((line, index) => {
    doc.text(line, titleX, titleY + index * 10.8);
  });
  titleY += clientLines.length * 10.8 + 9;

  // Bloco de baixo (subtítulo + intro + pills) é ancorado numa região fixa perto do rodapé,
  // não flui direto depois do título — senão com nome de cliente curto (1 linha) sobra um vazio
  // enorme no meio da página. `titleY` (fim do título, no máx. ~170mm com cliente em 2 linhas,
  // já que o bloco título agora começa em ~117mm) serve só de piso de segurança pra nunca
  // sobrepor o título em cenários extremos — nesses casos o bloco de baixo desce, nunca sobe
  // (não reabre o vazio no pé da página).
  let blockY = Math.max(184, titleY + 20);

  setTextColor(doc, WHITE);
  doc.setFont(displayFont, "normal");
  doc.setFontSize(13.5);
  const subtitle =
    input.units.length === 1
      ? safeText(input.units[0].name, "Unidade principal")
      : `${metadata.unitSummary} · planos independentes`;
  const subtitleLines = doc.splitTextToSize(subtitle, 165) as string[];
  doc.text(subtitleLines, titleX, blockY);
  blockY += Math.max(12, subtitleLines.length * 6.5 + 4);

  const totalModules = new Set(input.units.flatMap((unit) => unit.modules))
    .size;
  const totalUsers = input.units.reduce((sum, unit) => sum + unit.users, 0);

  const introRuns = [
    { text: "A operação inteira num lugar só: ", bold: false },
    {
      text:
        input.businessCore === "retail"
          ? "vendas, caixa, estoque e financeiro"
          : "ordens de serviço, agenda, orçamentos e financeiro",
      bold: true,
    },
    { text: ", sem planilha, sem retrabalho, sem papel.", bold: false },
  ];
  const introEndY = drawRichParagraph(
    doc,
    introRuns,
    titleX,
    blockY,
    150,
    10.5,
    5.6,
  );

  const pillY = introEndY + 10;
  const pillHeight = 9;
  let pillX = titleX;
  const firstPlanLabel =
    input.units.length === 1
      ? safeText(input.units[0].planName, "Personalizado")
      : metadata.unitSummary;
  const pillLabels: { text: string; filled: boolean }[] = [
    { text: firstPlanLabel, filled: true },
    {
      text: `${totalModules} ${totalModules === 1 ? "módulo" : "módulos"}`,
      filled: false,
    },
    {
      text: `${totalUsers} ${totalUsers === 1 ? "usuário" : "usuários"}`,
      filled: false,
    },
  ];

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  pillLabels.forEach((pill) => {
    const textWidth = doc.getTextWidth(pill.text);
    const pillWidth = Math.min(textWidth + 12, PAGE_WIDTH - MARGIN - pillX);
    if (pillWidth < 16 || pillX + pillWidth > PAGE_WIDTH - MARGIN) return;
    if (pill.filled) {
      setFillColor(doc, GREEN);
      doc.roundedRect(
        pillX,
        pillY,
        pillWidth,
        pillHeight,
        pillHeight / 2,
        pillHeight / 2,
        "F",
      );
      setTextColor(doc, DARK);
    } else {
      roundedRectOutline(
        doc,
        pillX,
        pillY,
        pillWidth,
        pillHeight,
        pillHeight / 2,
        PILL_OUTLINE,
      );
      setTextColor(doc, WHITE);
    }
    doc.text(pill.text, pillX + pillWidth / 2, pillY + pillHeight / 2 + 1.2, {
      align: "center",
    });
    pillX += pillWidth + 3;
  });

  // Rodapé da capa.
  setDrawColor(doc, HAIRLINE);
  doc.line(MARGIN, 258, PAGE_WIDTH - MARGIN, 258);

  const planNames = [
    ...new Set(
      input.units.map((unit) => safeText(unit.planName, "Personalizado")),
    ),
  ];
  const planEyebrow =
    planNames.length === 1
      ? `PLANO ${planNames[0].toUpperCase()}`
      : "PLANO PERSONALIZADO";
  setTextColor(doc, GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(planEyebrow, MARGIN, 266, { charSpace: 1.2 });

  setTextColor(doc, WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  const summaryLine =
    input.units.length === 1
      ? `${planNames[0]} · ${totalUsers} ${totalUsers === 1 ? "usuário" : "usuários"}`
      : input.showMonthlyPrice === false
        ? `${metadata.unitSummary} · ${money(quoteProposalPeriod(input.totals, input.billingPeriod).total)}${proposalPeriodLabels(input.billingPeriod).suffix}`
        : `${metadata.unitSummary} · ${money(input.totals.monthly)}/mês`;
  doc.text(summaryLine, MARGIN, 273);

  setTextColor(doc, MUTED);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(`Emitida em ${longDateLabel(issuedAt)}`, PAGE_WIDTH - MARGIN, 265, {
    align: "right",
  });
  doc.text(
    `Validade: ${input.validityDays ?? 15} dias`,
    PAGE_WIDTH - MARGIN,
    270.5,
    { align: "right" },
  );
}

// Interiores claros, medidos antes de desenhar: a prévia usa este mesmo build.
const INK: [number, number, number] = [27, 31, 30];
const GRAY: [number, number, number] = [100, 108, 105];
const LINE: [number, number, number] = [220, 227, 223];
const BRAND: [number, number, number] = [0, 134, 107];
const RED: [number, number, number] = [190, 29, 45];
class Paper {
  y = 44;
  constructor(
    readonly doc: jsPDF,
    readonly input: GenerateProposalPdfInput,
    readonly metadata: ProposalPdfMetadata,
    readonly assets: Record<string, string>,
  ) {}
  page(title: string, caption: string) {
    this.doc.addPage();
    this.doc.setFillColor(255, 255, 255);
    this.doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, "F");
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(8);
    setTextColor(this.doc, BRAND);
    this.doc.text("DOMINEX", MARGIN, 17);
    setTextColor(this.doc, GRAY);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(7);
    this.doc.text(this.metadata.code, PAGE_WIDTH - MARGIN, 17, {
      align: "right",
    });
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(21);
    setTextColor(this.doc, INK);
    this.doc.text(title, MARGIN, 31);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8.5);
    setTextColor(this.doc, GRAY);
    this.doc.text(caption, MARGIN, 38);
    this.y = 47;
  }
  need(height: number) {
    if (this.y + height > 274)
      this.page(
        "Seu plano, em detalhes.",
        "Continuação da proposta preparada para sua empresa.",
      );
  }
  text(
    text: string,
    size = 9,
    bold = false,
    color = INK,
    x = MARGIN,
    width = CONTENT_WIDTH,
    leading = size * 0.3528 * 1.4,
  ) {
    this.doc.setFont("helvetica", bold ? "bold" : "normal");
    this.doc.setFontSize(size);
    const lines = this.doc.splitTextToSize(text, width) as string[];
    this.need(lines.length * leading + 2);
    setTextColor(this.doc, color);
    this.doc.text(lines, x, this.y, { lineHeightFactor: 1.4 });
    this.y += lines.length * leading;
  }
  divider() {
    this.y += 4;
    setDrawColor(this.doc, LINE);
    this.doc.setLineWidth(0.25);
    this.doc.line(MARGIN, this.y, PAGE_WIDTH - MARGIN, this.y);
    this.y += 9;
  }
  image(key: string, x: number, y: number, width: number, height: number) {
    if (!this.assets[key]) return false;
    try {
      this.doc.addImage(
        this.assets[key],
        "PNG",
        x,
        y,
        width,
        height,
        undefined,
        "FAST",
      );
      return true;
    } catch {
      return false;
    }
  }
  benefit(key: string, title: string, description?: string, strong = false) {
    const width = CONTENT_WIDTH - 12;
    this.doc.setFont("helvetica", strong ? "bold" : "normal");
    this.doc.setFontSize(9.5);
    const titleLines = this.doc.splitTextToSize(title, width) as string[];
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8);
    const descriptionLines = description
      ? (this.doc.splitTextToSize(description, width) as string[])
      : [];
    const height = titleLines.length * 4.6 + descriptionLines.length * 3.9 + 6;
    this.need(height);
    const top = this.y;
    this.image(key, MARGIN, top - 3.4, 5, 5);
    this.text(title, 9.5, strong, strong ? INK : GRAY, MARGIN + 10, width, 4.6);
    if (description) {
      this.y += 1;
      this.text(description, 8, false, GRAY, MARGIN + 10, width, 3.9);
    }
    this.y += 5;
  }
}

function renderScope(p: Paper) {
  const { input, doc } = p;
  const period = proposalPeriodLabels(input.billingPeriod);
  p.page(
    "Um plano com a sua cara.",
    `Proposta preparada para ${p.metadata.clientName.length > 70 ? "sua empresa" : p.metadata.clientName}.`,
  );
  input.units.forEach((unit, index) => {
    p.need(34);
    if (index) p.divider();
    p.text(unit.name, 15, true);
    p.y += 1;
    p.text(`Plano ${unit.planName} · ${unit.users} usuários`, 9, false, GRAY);
    p.y += 7;
    unit.modules.forEach((label) => {
      const moduleValue = unit.moduleValues?.find(
        (item) => item.name === label,
      );
      const showPrice = input.showModulePrices && moduleValue;
      const width = CONTENT_WIDTH - (showPrice ? 53 : 10);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(label, width) as string[];
      const height = Math.max(10, lines.length * 4.5 + 5);
      p.need(height);
      setFillColor(doc, BRAND);
      doc.roundedRect(MARGIN, p.y - 3.5, 5, 5, 1, 1, "F");
      p.image(
        `module:${moduleValue?.code ?? "basic"}`,
        MARGIN + 0.7,
        p.y - 2.8,
        3.6,
        3.6,
      );
      const y = p.y;
      p.text(label, 9, false, INK, MARGIN + 8, width - 2, 4.5);
      if (showPrice) {
        const value =
          input.modulePricePeriod === "annual"
            ? moduleValue.monthlyPrice *
              period.months *
              (quoteProposalPeriod(input.totals, input.billingPeriod).total /
                Math.max(1, input.totals.monthlyFull * period.months))
            : moduleValue.monthlyPrice;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        setTextColor(doc, BRAND);
        doc.text(
          `${money(value)}${input.modulePricePeriod === "annual" ? period.suffix : "/mês"}`,
          PAGE_WIDTH - MARGIN,
          y,
          { align: "right" },
        );
      }
      p.y = y + height;
    });
    // Presets são pacotes: não apresentar catálogo avulso como soma do plano.
    const listed = new Set(unit.modules);
    if (input.showModulePrices)
      unit.moduleValues
        ?.filter((item) => !listed.has(item.name))
        .forEach((item) => {
          p.need(12);
          const y = p.y;
          p.text(item.name, 8, false, GRAY, MARGIN + 6, CONTENT_WIDTH - 53);
          const factor =
            input.modulePricePeriod === "annual"
              ? period.months *
                (quoteProposalPeriod(input.totals, input.billingPeriod).total /
                  Math.max(1, input.totals.monthlyFull * period.months))
              : 1;
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          setTextColor(doc, BRAND);
          doc.text(
            `${money(item.monthlyPrice * factor)}${input.modulePricePeriod === "annual" ? period.suffix : "/mês"}`,
            PAGE_WIDTH - MARGIN,
            y,
            { align: "right" },
          );
          p.y += 4;
        });
    p.y += 4;
  });
  p.divider();
  p.text(
    "O escopo é independente por unidade. Os benefícios da contratação acompanham todo o seu plano.",
    8,
    false,
    GRAY,
  );
  if (input.showModulePrices) {
    p.y += 4;
    p.text(
      "Valores por módulo são referências proporcionais à condição negociada; nos planos prontos, prevalece o valor do pacote.",
      7.5,
      false,
      GRAY,
    );
  }
  p.divider();
  p.need(38);
  const revalorY = p.y;
  setFillColor(doc, BRAND);
  doc.roundedRect(MARGIN, revalorY - 3, 23, 7, 1, 1, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  setTextColor(doc, [255, 255, 255]);
  p.image("gift", MARGIN + 1.5, revalorY - 1.5, 4, 4);
  doc.text("BRINDE", MARGIN + 13.5, revalorY + 1.5, { align: "center" });
  doc.setFontSize(7);
  setTextColor(doc, [185, 28, 28]);
  doc.text(REVALOR_BENEFIT.availability, MARGIN + 28, revalorY - 0.8);
  const availabilityWidth = doc.getTextWidth(REVALOR_BENEFIT.availability);
  setFillColor(doc, [254, 226, 226]);
  doc.roundedRect(MARGIN + 28, revalorY + 1.5, availabilityWidth, 1.7, .8, .8, "F");
  setFillColor(doc, [220, 38, 38]);
  doc.roundedRect(MARGIN + 28, revalorY + 1.5, availabilityWidth * .9, 1.7, .8, .8, "F");
  p.image("revalor", PAGE_WIDTH - MARGIN - 35, revalorY - 4, 35, 9);
  p.y += 13;
  p.text(REVALOR_BENEFIT.title, 11, true);
  p.y += 3;
  p.text(REVALOR_BENEFIT.description, 8.5, false, GRAY);
  p.y += 7;
}

function renderOrganization(p: Paper) {
  const { input, doc } = p;
  if (input.units.length < 2) return;
  const labels = proposalPeriodLabels(input.billingPeriod);
  const term = quoteProposalPeriod(input.totals, input.billingPeriod);
  const amounts = allocateProposalAmount(
    term.total,
    input.units.map((unit) => unit.monthly),
  );
  const pixAmounts = allocateProposalAmount(
    term.pixInstallment,
    input.units.map((unit) => unit.monthly),
  );
  p.page(
    "Cada unidade, no seu lugar.",
    "Organograma da sua operação com os planos e acessos de cada unidade.",
  );
  p.text(p.metadata.clientName, 16, true);
  p.y += 11;
  input.units.forEach((unit, index) => {
    p.need(37);
    const y = p.y;
    setDrawColor(doc, LINE);
    doc.setLineWidth(0.4);
    doc.line(MARGIN + 3, y - 3, MARGIN + 3, y + 23);
    doc.line(MARGIN + 3, y + 3, MARGIN + 10, y + 3);
    p.text(unit.name, 12, true, INK, MARGIN + 15, CONTENT_WIDTH - 17);
    p.y += 2;
    p.text(
      `${unit.planName} · ${unit.users} usuários`,
      8.5,
      false,
      GRAY,
      MARGIN + 15,
      CONTENT_WIDTH - 17,
    );
    p.y += 3;
    p.text(
      `${money(unit.termTotal ?? amounts[index])}${labels.suffix}`,
      12,
      true,
      BRAND,
      MARGIN + 15,
      CONTENT_WIDTH - 17,
    );
    if (input.showPixInstallments !== false)
      p.text(
        `Em até ${input.totals.installments}x de ${money(unit.termInstallment ?? pixAmounts[index])} no Pix`,
        8.5,
        false,
        GRAY,
        MARGIN + 15,
        CONTENT_WIDTH - 17,
      );
    if (input.showMonthlyPrice !== false)
      p.text(
        `${money(unit.monthly)}/mês`,
        8.5,
        false,
        GRAY,
        MARGIN + 15,
        CONTENT_WIDTH - 17,
      );
    p.y += 12;
  });
}

function renderPayment(p: Paper) {
  const { input, doc } = p;
  const labels = proposalPeriodLabels(input.billingPeriod);
  const quote = quoteProposalPeriod(input.totals, input.billingPeriod);
  p.page(
    "Seu próximo passo.",
    "Tudo o que você escolheu, em uma única proposta.",
  );
  p.text(labels.plan, 13, true);
  p.y += 3;
  if (quote.discount > 0) {
    setFillColor(doc, RED);
    doc.roundedRect(PAGE_WIDTH - MARGIN - 42, 43, 42, 7, 2, 2, "F");
    setTextColor(doc, [255, 255, 255]);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text(
      `${quote.discountPercent}% de desconto`,
      PAGE_WIDTH - MARGIN - 21,
      47.7,
      { align: "center" },
    );
  }
  const top = p.y + 4;
  const offerX = quote.discount > 0 ? MARGIN + CONTENT_WIDTH * 0.53 : MARGIN;
  if (quote.discount > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    setTextColor(doc, GRAY);
    doc.text("Valor-base", MARGIN, top);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(23);
    setTextColor(doc, RED);
    const full = money(quote.full);
    doc.text(full, MARGIN, top + 13);
    doc.setLineWidth(0.35);
    setDrawColor(doc, RED);
    doc.line(MARGIN, top + 10.4, MARGIN + doc.getTextWidth(full), top + 10.4);
    setDrawColor(doc, LINE);
    doc.line(offerX - 7, top - 2, offerX - 7, top + 22);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  setTextColor(doc, INK);
  doc.text(quote.discount > 0 ? "Com desconto" : "Investimento", offerX, top);
  doc.setFontSize(23);
  doc.text(money(quote.total), offerX, top + 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  setTextColor(doc, GRAY);
  doc.text(labels.suffix, offerX, top + 20);
  p.y = top + 27;
  if (quote.savings > 0) {
    p.text(
      `e economiza ${money(quote.savings)} ${labels.savings}`,
      10,
      true,
      [24, 115, 67],
      offerX,
      PAGE_WIDTH - MARGIN - offerX,
    );
    p.y += 6;
  }
  const alternatives: Array<{ title: string; value: string }> = [];
  if (input.showPixInstallments !== false)
    alternatives.push({
      title: "Parcelamento no Pix",
      value: `Em até ${input.totals.installments}x de ${money(quote.pixInstallment)} no Pix`,
    });
  if (input.showMonthlyPrice !== false)
    alternatives.push({
      title: "Opção mensal",
      value: `${money(input.totals.monthly)}/mês`,
    });
  if (alternatives.length) {
    const y = p.y;
    alternatives.forEach((option, index) => {
      const x = MARGIN + index * (CONTENT_WIDTH / 2 + 5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      setTextColor(doc, GRAY);
      doc.text(option.title, x, y);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      setTextColor(doc, INK);
      doc.text(option.value, x, y + 7);
    });
    p.y += 17;
  }
  if (input.totals.monthlyDiscountAmount > 0) {
    p.text(
      "A base considera a condição mensal negociada. O desconto do período é aplicado uma única vez sobre essa base.",
      8,
      false,
      GRAY,
    );
    p.y += 4;
  }
  p.divider();
  p.text("Seu plano também inclui", 13, true);
  p.y += 7;
  PROPOSAL_BENEFITS.forEach((benefit) =>
    p.benefit(
      benefit.icon,
      benefit.title,
      "description" in benefit ? benefit.description : undefined,
      true,
    ),
  );
  p.divider();
  for (let index = 0; index < PROPOSAL_MORE_BENEFITS.length; index += 2) {
    const pair = PROPOSAL_MORE_BENEFITS.slice(index, index + 2);
    const width = (CONTENT_WIDTH - 14) / 2;
    const items = pair.map((benefit) => {
      const text =
        "services" in benefit
          ? benefit[input.businessCore ?? "services"]
          : benefit.title;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      return {
        benefit,
        text,
        lines: doc.splitTextToSize(text, width - 9) as string[],
      };
    });
    const height =
      Math.max(...items.map((item) => item.lines.length)) * 4.2 + 3.8;
    p.need(height);
    const y = p.y;
    items.forEach((item, column) => {
      const x = MARGIN + column * (width + 14);
      p.image(item.benefit.icon, x, y - 3, 4.4, 4.4);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      setTextColor(doc, GRAY);
      doc.text(item.lines, x + 8, y, { lineHeightFactor: 1.4 });
    });
    p.y += height;
  }
  p.y += 5;
  p.need(38);
  const guaranteeY = p.y;
  p.image("guarantee", PAGE_WIDTH - MARGIN - 30, guaranteeY - 1, 30, 30);
  p.text(PROPOSAL_GUARANTEE.title, 12, true, INK, MARGIN, CONTENT_WIDTH - 40);
  p.y += 3;
  p.text(
    PROPOSAL_GUARANTEE.description,
    8.5,
    false,
    GRAY,
    MARGIN,
    CONTENT_WIDTH - 40,
  );
}

function drawReviewStars(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(251, 188, 4);
  for (let star = 0; star < 5; star++) {
    const points = Array.from({ length: 10 }, (_, i) => {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 === 0 ? 1.65 : 0.72;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    });
    doc.lines(points.slice(1).map((point, i) => [point[0] - points[i][0], point[1] - points[i][1]]), x + star * 4.4 + points[0][0], y + points[0][1], [1, 1], "F", true);
  }
}

function renderReviews(p: Paper) {
  const { doc } = p;
  p.page("Quem usa, recomenda.", "Experiências reais de clientes da Dominex, publicadas no Google.");
  p.image("google", MARGIN, p.y - 3, 22, 7.3);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  setTextColor(doc, GRAY);
  doc.text("Avaliações de clientes", MARGIN + 28, p.y + 1.5);
  p.y += 20;
  for (const review of PROPOSAL_REVIEWS) {
    const text = review.text.length > 700 ? review.excerpt : review.text;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 14) as string[];
    p.need(26 + lines.length * 5);
    const top = p.y;
    p.image(`review:${review.id}`, MARGIN, top - 3, 9, 9);
    p.text(review.name, 10.5, true, INK, MARGIN + 14, CONTENT_WIDTH - 14);
    drawReviewStars(doc, MARGIN + 15.5, top + 5);
    p.y = top + 15;
    p.text(text, 9.5, false, INK, MARGIN + 14, CONTENT_WIDTH - 14, 5);
    if (text !== review.text) {
      p.y += 3;
      p.text("Trecho da avaliação", 7.5, false, GRAY, MARGIN + 14, CONTENT_WIDTH - 14);
    }
    p.divider();
  }
  p.text("Leia as avaliações no Google", 9, true, BRAND);
  doc.link(MARGIN, p.y - 8, 100, 12, { url: PROPOSAL_REVIEWS_URL });
}

export async function buildProposalSimulatorPdfDoc(
  input: GenerateProposalPdfInput,
): Promise<{ doc: jsPDF; metadata: ProposalPdfMetadata }> {
  if (!input.units.length)
    throw new Error("Adicione pelo menos uma unidade à proposta.");
  const issuedAt = input.issuedAt ?? new Date();
  const metadata = buildProposalPdfMetadata(
    input.clientName,
    input.units.length,
    issuedAt,
    input.validityDays ?? 15,
  );
  const [logo, assets] = await Promise.all([
    imageAsDataUrl(input.logoUrl),
    input.iconDataUrls
      ? Promise.resolve(input.iconDataUrls)
      : import("./proposalPdfIcons").then((module) =>
          module.loadProposalPdfAssets(),
        ),
  ]);
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  doc.setProperties({
    title: `Proposta Dominex - ${metadata.clientName}`,
    author: "Dominex",
    subject: proposalPeriodLabels(input.billingPeriod).plan,
  });
  const displayFont = await ensureDisplayFont(doc);
  drawCoverPage(doc, displayFont, input, metadata, logo, issuedAt);
  const paper = new Paper(doc, input, metadata, assets);
  renderScope(paper);
  renderOrganization(paper);
  renderPayment(paper);
  renderReviews(paper);
  const pages = doc.getNumberOfPages();
  for (let page = 2; page <= pages; page++) {
    doc.setPage(page);
    setDrawColor(doc, LINE);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, 281, PAGE_WIDTH - MARGIN, 281);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    setTextColor(doc, GRAY);
    doc.text(
      `DOMINEX · ${metadata.code} · Válida até ${metadata.validityLabel}`,
      MARGIN,
      287,
    );
    doc.text(`${page - 1} / ${pages - 1}`, PAGE_WIDTH - MARGIN, 287, {
      align: "right",
    });
  }
  return { doc, metadata };
}
export async function generateProposalSimulatorPdf(
  input: GenerateProposalPdfInput,
): Promise<void> {
  const { doc, metadata } = await buildProposalSimulatorPdfDoc(input);
  doc.save(metadata.filename);
}
