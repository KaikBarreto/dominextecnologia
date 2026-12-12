/** Layout editorial A4 pareado com o gerador da EcoSistema. Sem cálculo comercial. */
import { jsPDF } from "jspdf";
export const PAGE_WIDTH = 210;
export const PAGE_HEIGHT = 297;
export const MARGIN = 18;
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
export const PT_MM = 0.3528;
export type DisplayFont = "ArchivoBlack" | "helvetica";
const C = {
  bg: [10, 12, 13],
  white: [244, 242, 239],
  muted: [142, 146, 152],
  green: [92, 228, 147],
} as const;
function setDisplayFont(doc: jsPDF, font: DisplayFont, size: number) {
  doc.setFont(font, font === "ArchivoBlack" ? "normal" : "bold");
  doc.setFontSize(size);
}
function textWidth(doc: jsPDF, text: string): number {
  return (
    (doc.getStringUnitWidth(text, { doKerning: false }) * doc.getFontSize()) /
    doc.internal.scaleFactor
  );
}
const formatCurrencyBR = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(n)
    .replace(/\u00a0/g, " ");
function drawBrandWordmark(
  doc: jsPDF,
  logo: string,
  x: number,
  y: number,
  width = 58,
) {
  try {
    const props = doc.getImageProperties(logo);
    doc.addImage(
      logo,
      "PNG",
      x,
      y,
      width,
      (width * props.height) / props.width,
      undefined,
      "FAST",
    );
  } catch {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...C.white);
    doc.text("DOMINEX", x, y + 9);
  }
}
export interface CoverLine {
  text: string;
  x: number;
  /** Linha de base. */
  y: number;
  width: number;
  maxWidth: number;
  size: number;
  charSpace: number;
  parts: Array<{ text: string; font: string; style: string }>;
}

export interface PhotoCoverInput {
  label: string;
  title: string;
  subtitle: Array<{ text: string; bold?: boolean }>;
  moduleItems: string[];
  clientName: string;
  unitLabel: string;
  dateLabel: string;
  dateValue: string;
  rightLabel: string;
  rightValue: string;
  /** Frase pequena abaixo da linha de data (minuta). */
  note?: string;
  logoDataUrl: string;
  coverImageDataUrl: string;
  displayFont: "ArchivoBlack" | "helvetica";
}

function latin1(text: string): string {
  return text
    .replace(/[‐-―−]/g, "-")
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/…/g, "...")
    .replace(/[\t\r\n\f\v]+/g, " ")
    .replace(/[^ -~\u00a0-ÿ]/g, "")
    .replace(/ {2,}/g, " ");
}

/**
 * Capa com foto full-bleed no padrão da proposta da Revalor: coluna de texto de
 * no máximo 118mm à esquerda (a direita é da foto), logo, rótulo, título,
 * subtítulo, linha de módulos, bloco "PREPARADO PARA" e linha de data entre fios.
 * Todo texto é sanitizado (Latin-1), medido e quebrado/truncado antes de
 * desenhar. Devolve as linhas desenhadas (a minuta as registra no relatório de
 * layout que os testes usam).
 */
export function drawPhotoCover(
  doc: jsPDF,
  input: PhotoCoverInput,
): CoverLine[] {
  const M = 18;
  const COL = 118;
  /** Subtítulo e módulos ficam mais estreitos: a foto clara começa perto de x=130mm. */
  const BODY_COL = 108;
  const RIGHT = PAGE_WIDTH - M;
  const drawn: CoverLine[] = [];

  doc.setFillColor(...C.bg);
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, "F");
  if (input.coverImageDataUrl) {
    try {
      doc.addImage(
        input.coverImageDataUrl,
        "JPEG",
        0,
        0,
        PAGE_WIDTH,
        PAGE_HEIGHT,
        "eco-capa-foto",
        "FAST",
      );
    } catch {
      // Sem a foto a capa continua legível sobre o fundo sólido.
    }
  }

  type Kind = "display" | "normal" | "bold";
  const apply = (kind: Kind, size: number) => {
    if (kind === "display") setDisplayFont(doc, input.displayFont, size);
    else {
      doc.setFont("helvetica", kind);
      doc.setFontSize(size);
    }
  };
  const fontOf = (kind: Kind) =>
    kind === "display"
      ? input.displayFont === "ArchivoBlack"
        ? { font: "ArchivoBlack", style: "normal" }
        : { font: "helvetica", style: "bold" }
      : { font: "helvetica", style: kind };
  const measure = (text: string, kind: Kind, size: number, charSpace = 0) => {
    apply(kind, size);
    return textWidth(doc, text) + text.length * charSpace;
  };
  const fit = (
    text: string,
    maxWidth: number,
    kind: Kind,
    size: number,
    charSpace = 0,
  ): string => {
    if (measure(text, kind, size, charSpace) <= maxWidth) return text;
    let value = text.trimEnd();
    while (
      value.length > 0 &&
      measure(`${value}...`, kind, size, charSpace) > maxWidth
    )
      value = value.slice(0, -1);
    const out = `${value.trimEnd()}...`;
    return measure(out, kind, size, charSpace) <= maxWidth ? out : "";
  };
  const put = (
    raw: string,
    x: number,
    baseline: number,
    o: {
      kind: Kind;
      size: number;
      color: readonly [number, number, number];
      maxWidth: number;
      charSpace?: number;
      align?: "left" | "right";
    },
  ): void => {
    const charSpace = o.charSpace ?? 0;
    const text = fit(latin1(raw).trim(), o.maxWidth, o.kind, o.size, charSpace);
    if (!text) return;
    const width = measure(text, o.kind, o.size, charSpace);
    const left = o.align === "right" ? x - width : x;
    apply(o.kind, o.size);
    doc.setTextColor(...o.color);
    doc.text(text, left, baseline, charSpace ? { charSpace } : undefined);
    const f = fontOf(o.kind);
    drawn.push({
      text,
      x: left,
      y: baseline,
      width,
      maxWidth: o.maxWidth,
      size: o.size,
      charSpace,
      parts: [{ text, ...f }],
    });
  };
  /** Quebra em linhas que cabem, partindo palavra longa por caractere; reticências coladas no fim da última linha. */
  const wrap = (
    raw: string,
    width: number,
    maxLines: number,
    kind: Kind,
    size: number,
  ): string[] => {
    const words = latin1(raw).trim().split(" ").filter(Boolean);
    const lines: string[] = [];
    let current = "";
    words.forEach((word) => {
      let rest = word;
      while (measure(rest, kind, size) > width && rest.length > 1) {
        if (current) {
          lines.push(current);
          current = "";
        }
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut), kind, size) > width)
          cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      const candidate = current ? `${current} ${rest}` : rest;
      if (current && measure(candidate, kind, size) > width) {
        lines.push(current);
        current = rest;
      } else current = candidate;
    });
    if (current) lines.push(current);
    if (lines.length <= maxLines) return lines;
    const clipped = lines.slice(0, maxLines);
    clipped[maxLines - 1] = fit(
      `${clipped[maxLines - 1]} ${lines[maxLines]}`,
      width,
      kind,
      size,
    );
    return clipped;
  };

  // 1. Logo.
  drawBrandWordmark(doc, input.logoDataUrl, M, 18, 58);

  // 2. Rótulo.
  put(input.label.toUpperCase(), M, 72, {
    kind: "bold",
    size: 7.5,
    color: C.green,
    maxWidth: COL,
    charSpace: 0.6,
  });

  // 3. Título: até 4 linhas na coluna; reduz o corpo se passar.
  const titleSizes = [30, 27, 24, 21, 18];
  let titleSize = titleSizes[titleSizes.length - 1];
  let titleLines = wrap(input.title, COL, 4, "display", titleSize);
  for (const size of titleSizes) {
    const lines = wrap(input.title, COL, 5, "display", size);
    if (lines.length <= 4) {
      titleSize = size;
      titleLines = lines;
      break;
    }
  }
  const titleStep = titleSize * PT_MM * 1.03;
  const titleTop = 79;
  titleLines.forEach((line, index) => {
    put(line, M, titleTop + titleSize * PT_MM * 0.78 + index * titleStep, {
      kind: "display",
      size: titleSize,
      color: C.white,
      maxWidth: COL,
    });
  });
  let y = titleTop + titleLines.length * titleStep + 7;

  // 4. Subtítulo (rich: trecho em negrito), até 4 linhas, palavras desenhadas uma a uma.
  const subSize = 11.5;
  const subStep = subSize * PT_MM * 1.45;
  const subColor = [208, 210, 211] as const;
  type Word = Array<{ text: string; bold: boolean }>;
  const words: Word[] = [];
  let currentWord: Word = [];
  input.subtitle.forEach((run) => {
    latin1(run.text)
      .replace(/\u00a0/g, "\u0001")
      .split(/( +)/)
      .forEach((part) => {
        if (!part) return;
        if (/^ +$/.test(part)) {
          if (currentWord.length) words.push(currentWord);
          currentWord = [];
        } else
          currentWord.push({
            text: part.split("\u0001").join(" "),
            bold: Boolean(run.bold),
          });
      });
  });
  if (currentWord.length) words.push(currentWord);
  const wordWidth = (word: Word) =>
    word.reduce(
      (sum, seg) =>
        sum + measure(seg.text, seg.bold ? "bold" : "normal", subSize),
      0,
    );
  apply("normal", subSize);
  const spaceWidth = textWidth(doc, " ");
  const subLines: Word[][] = [];
  let subLine: Word[] = [];
  let subLineWidth = 0;
  words.forEach((word) => {
    const w = wordWidth(word);
    if (subLine.length && subLineWidth + spaceWidth + w > BODY_COL) {
      subLines.push(subLine);
      subLine = [word];
      subLineWidth = w;
    } else {
      subLineWidth += (subLine.length ? spaceWidth : 0) + w;
      subLine.push(word);
    }
  });
  if (subLine.length) subLines.push(subLine);
  subLines.slice(0, 4).forEach((line, index) => {
    const baseline = y + subSize * PT_MM * 0.78 + index * subStep;
    let cursor = M;
    const parts: CoverLine["parts"] = [];
    line.forEach((word, wordIndex) => {
      if (wordIndex > 0) {
        cursor += spaceWidth;
        parts.push({ text: " ", font: "helvetica", style: "normal" });
      }
      word.forEach((seg) => {
        const kind: Kind = seg.bold ? "bold" : "normal";
        apply(kind, subSize);
        const segColor: readonly [number, number, number] = seg.bold
          ? C.white
          : subColor;
        doc.setTextColor(...segColor);
        doc.text(seg.text, cursor, baseline);
        cursor += textWidth(doc, seg.text);
        parts.push({ text: seg.text, ...fontOf(kind) });
      });
    });
    drawn.push({
      text: parts.map((part) => part.text).join(""),
      x: M,
      y: baseline,
      width: cursor - M,
      maxWidth: BODY_COL,
      size: subSize,
      charSpace: 0,
      parts,
    });
  });
  y += Math.min(subLines.length, 4) * subStep + 6;

  // 5. Linha de módulos, até 3 linhas.
  const modStep = 8.5 * PT_MM * 1.5;
  wrap(input.moduleItems.join(" · "), BODY_COL, 3, "normal", 8.5).forEach(
    (line, index) => {
      put(line, M, y + 8.5 * PT_MM * 0.78 + index * modStep, {
        kind: "normal",
        size: 8.5,
        color: C.muted,
        maxWidth: BODY_COL,
      });
    },
  );

  // 6. Bloco "PREPARADO PARA".
  const rule = [105, 112, 110] as const;
  doc.setDrawColor(...rule);
  doc.setLineWidth(0.25);
  doc.line(M, 214, RIGHT, 214);
  put("PREPARADO PARA", M, 222, {
    kind: "bold",
    size: 7,
    color: C.green,
    maxWidth: COL,
    charSpace: 0.55,
  });
  const clientSizes = [15, 13, 11];
  let clientSize = clientSizes[clientSizes.length - 1];
  let clientLines = wrap(input.clientName, COL, 2, "bold", clientSize);
  for (const size of clientSizes) {
    const lines = wrap(input.clientName, COL, 3, "bold", size);
    if (lines.length <= 2) {
      clientSize = size;
      clientLines = lines;
      break;
    }
  }
  const clientStep = clientSize * PT_MM * 1.2;
  clientLines.forEach((line, index) => {
    put(line, M, 231.5 + index * clientStep, {
      kind: "bold",
      size: clientSize,
      color: C.white,
      maxWidth: COL,
    });
  });
  put(input.unitLabel, M, 231.5 + (clientLines.length - 1) * clientStep + 6.2, {
    kind: "normal",
    size: 9,
    color: C.muted,
    maxWidth: COL,
  });
  doc.line(M, 252, RIGHT, 252);

  // 7. Linha de data: par à esquerda e par alinhado à margem direita.
  put(input.dateLabel.toUpperCase(), M, 262, {
    kind: "bold",
    size: 7,
    color: C.green,
    maxWidth: 80,
    charSpace: 0.55,
  });
  put(input.dateValue, M, 268.5, {
    kind: "bold",
    size: 9.5,
    color: C.white,
    maxWidth: 100,
  });
  put(input.rightLabel.toUpperCase(), RIGHT, 262, {
    kind: "bold",
    size: 7,
    color: C.green,
    maxWidth: 50,
    align: "right",
    charSpace: 0.55,
  });
  put(input.rightValue, RIGHT, 268.5, {
    kind: "bold",
    size: 9.5,
    color: C.white,
    maxWidth: 50,
    align: "right",
  });
  if (input.note) {
    put(input.note, M, 281, {
      kind: "normal",
      size: 8.5,
      color: C.muted,
      maxWidth: COL + 40,
    });
  }
  return drawn;
}

export type RGB = readonly [number, number, number];
export type Kind = "display" | "normal" | "bold";

export interface PropostaLayoutPart {
  text: string;
  font: string;
  style: string;
  /** Corpo do trecho quando difere do corpo da linha (preço grande + sufixo). */
  size?: number;
  /** x onde a palavra foi desenhada (parágrafos com negrito), para conferir o espaço entre palavras. */
  x?: number;
}

export interface PropostaLayoutText {
  page: number;
  /** "frame" = cabeçalho/rodapé/contador; "body" = conteúdo. */
  zone: "frame" | "body";
  x: number;
  /** Linha de base. */
  y: number;
  /** Largura medida ao desenhar (inclui o espaçamento entre letras de cada caractere). */
  width: number;
  /** Largura da coluna em que o texto precisa caber. */
  maxWidth: number;
  size: number;
  charSpace: number;
  text: string;
  parts: PropostaLayoutPart[];
}

export interface PropostaLayoutBlock {
  page: number;
  type: "panel" | "card" | "pill" | "badge" | "box" | "rule" | "stars";
  x: number;
  y: number;
  width: number;
  height: number;
  /** Texto interno de pílulas e selos (para conferir centralização). */
  label?: string;
}

export interface PropostaLayout {
  pageCount: number;
  usable: { left: number; right: number; top: number; bottom: number };
  texts: PropostaLayoutText[];
  blocks: PropostaLayoutBlock[];
  pages: Array<{ page: number; label: string }>;
  code: string;
}

const FRAME_LEFT = MARGIN;
const FRAME_RIGHT = PAGE_WIDTH - MARGIN;
const BODY_TOP = 30;
/** Nada do corpo passa daqui: o fio do rodapé fica em 280mm. */
const BODY_BOTTOM = 277;
const FOOTER_RULE_Y = 280;
const BAR_H = 8;
const RADIUS = 2.5;
const BODY_TEXT: RGB = [62, 73, 67];
export const PAPER = {
  bg: [255, 255, 255],
  white: [24, 26, 25],
  muted: [92, 96, 94],
  mutedDim: [112, 116, 114],
  green: [0, 134, 69],
  greenInk: [255, 255, 255],
  strong: [18, 21, 20],
  onStrong: [255, 255, 255],
  accent: [197, 250, 55],
  red: [220, 38, 38],
  redInk: [190, 18, 60],
  card: [250, 250, 249],
  cardGreenDark: [0, 128, 64],
  hairline: [224, 228, 225],
  outline: [185, 194, 188],
  chip: [243, 245, 243],
} as const;
const SITE_LABEL = "dominex.app";

const METRICS = {
  display: { asc: 0.878, desc: 0.21, cap: 0.688 },
  helvetica: { asc: 0.905, desc: 0.212, cap: 0.716 },
} as const;

/**
 * Marca interna (nunca desenhada) que cola "R$" ao número: a quebra de linha não
 * separa os dois, mas na medida e no desenho a marca é um espaço comum, igual ao
 * do resto da linha. (Um espaço inquebrável de verdade saía com largura diferente
 * entre a medida do jsPDF e o leitor de PDF, e deixava um vão depois do negrito.)
 */
const GLUE = "\u0001";

function glueCurrency(text: string): string {
  return text.replace(/R\$ (?=\d)/g, `R$${GLUE}`);
}

function unglue(text: string): string {
  return text.split(GLUE).join(" ");
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface TextOptions {
  kind: Kind;
  size: number;
  color: RGB;
  maxWidth?: number;
  charSpace?: number;
  align?: "left" | "right" | "center";
  zone?: "frame" | "body";
}

export interface RichRun {
  text: string;
  bold?: boolean;
}

interface RichLine {
  tokens: Array<{ word: string; bold: boolean }>;
  width: number;
}

export interface PanelRow {
  height: number;
  /** Filete no topo da linha (default: sim, menos na 1ª linha do fragmento). */
  rule?: "none" | "full" | "inset" | "green";
  fill?: RGB;
  draw: (x: number, y: number, width: number) => void;
}

interface PillSpec {
  text: string;
  filled?: boolean;
}

export class Painter {
  readonly layout: PropostaLayout;
  page = 1;
  y = BODY_TOP;

  constructor(
    readonly doc: jsPDF,
    readonly displayFont: "ArchivoBlack" | "helvetica",
    readonly code: string,
    readonly clientName: string,
    readonly logoDataUrl: string,
  ) {
    this.layout = {
      pageCount: 1,
      usable: {
        left: FRAME_LEFT,
        right: FRAME_RIGHT,
        top: BODY_TOP,
        bottom: BODY_BOTTOM,
      },
      texts: [],
      blocks: [],
      pages: [],
      code,
    };
  }

  // -- fonte, medida, quebra ------------------------------------------------

  private metrics(kind: Kind) {
    return kind === "display" && this.displayFont === "ArchivoBlack"
      ? METRICS.display
      : METRICS.helvetica;
  }

  private apply(kind: Kind, size: number): void {
    if (kind === "display") setDisplayFont(this.doc, this.displayFont, size);
    else {
      this.doc.setFont("helvetica", kind);
      this.doc.setFontSize(size);
    }
  }

  private fontOf(kind: Kind): { font: string; style: string } {
    if (kind === "display") {
      return this.displayFont === "ArchivoBlack"
        ? { font: "ArchivoBlack", style: "normal" }
        : { font: "helvetica", style: "bold" };
    }
    return { font: "helvetica", style: kind };
  }

  measure(raw: string, kind: Kind, size: number, charSpace = 0): number {
    const text = unglue(raw);
    this.apply(kind, size);
    return textWidth(this.doc, text) + text.length * charSpace;
  }

  private fit(
    text: string,
    maxWidth: number,
    kind: Kind,
    size: number,
    charSpace = 0,
  ): string {
    // Tolerância de 0,01mm: a mesma largura medida por dois caminhos difere na última casa do float.
    const room = maxWidth + 0.01;
    if (this.measure(text, kind, size, charSpace) <= room) return text;
    let value = text.trimEnd();
    while (
      value.length > 0 &&
      this.measure(`${value}...`, kind, size, charSpace) > room
    )
      value = value.slice(0, -1);
    const out = `${value.trimEnd()}...`;
    return this.measure(out, kind, size, charSpace) <= room ? out : "";
  }

  /** Quebra em linhas que cabem (palavra maior que a coluna é partida por caractere); reticências coladas se passar de `maxLines`. */
  wrap(
    raw: string,
    width: number,
    kind: Kind,
    size: number,
    maxLines = Infinity,
  ): string[] {
    return this.wrapGlued(raw, width, kind, size, maxLines).map(unglue);
  }

  private wrapGlued(
    raw: string,
    width: number,
    kind: Kind,
    size: number,
    maxLines: number,
  ): string[] {
    const words = glueCurrency(latin1(raw)).trim().split(" ").filter(Boolean);
    const lines: string[] = [];
    let current = "";
    words.forEach((word) => {
      let rest = word;
      while (this.measure(rest, kind, size) > width && rest.length > 1) {
        if (current) {
          lines.push(current);
          current = "";
        }
        let cut = rest.length - 1;
        while (cut > 1 && this.measure(rest.slice(0, cut), kind, size) > width)
          cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      const candidate = current ? `${current} ${rest}` : rest;
      if (current && this.measure(candidate, kind, size) > width) {
        lines.push(current);
        current = rest;
      } else current = candidate;
    });
    if (current) lines.push(current);
    if (lines.length <= maxLines) return lines;
    const clipped = lines.slice(0, maxLines);
    clipped[maxLines - 1] = this.fit(
      `${clipped[maxLines - 1]} ${lines[maxLines]}`,
      width,
      kind,
      size,
    );
    return clipped;
  }

  /** Maior corpo (até `size`, mínimo `min`) em que `text` cabe em `maxWidth`; valores grandes encolhem antes de truncar. */
  shrink(
    raw: string,
    kind: Kind,
    size: number,
    maxWidth: number,
    min = 9,
  ): number {
    const clean = latin1(raw).trim();
    let current = size;
    while (current > min && this.measure(clean, kind, current) > maxWidth)
      current -= 0.5;
    return current;
  }

  /** Linha de base de um texto numa caixa de linha de altura `box` (mesma conta do CSS). */
  lineBaseline(top: number, box: number, size: number, kind: Kind): number {
    const m = this.metrics(kind);
    return top + box / 2 + ((m.asc - m.desc) / 2) * size * PT_MM;
  }

  /** Linha de base que centraliza a ALTURA DA MAIÚSCULA em `centerY` (pílulas, selos, barras). */
  capBaseline(centerY: number, size: number, kind: Kind): number {
    return centerY + (this.metrics(kind).cap * size * PT_MM) / 2;
  }

  // -- desenho de texto -----------------------------------------------------

  text(
    raw: string,
    x: number,
    baseline: number,
    o: TextOptions,
  ): { x: number; width: number } | null {
    const charSpace = o.charSpace ?? 0;
    const align = o.align ?? "left";
    const room =
      align === "right"
        ? x - FRAME_LEFT
        : align === "center"
          ? 2 * Math.min(x - FRAME_LEFT, FRAME_RIGHT - x)
          : FRAME_RIGHT - x;
    const maxWidth = Math.max(0, o.maxWidth ?? room);
    const clean = latin1(raw).trim();
    if (!clean) return null;
    // O espaçamento depois do último caractere não é tinta: a coluna aceita `maxWidth + charSpace`.
    const text = this.fit(
      clean,
      maxWidth + charSpace,
      o.kind,
      o.size,
      charSpace,
    );
    if (!text) return null;
    const width = this.measure(text, o.kind, o.size, charSpace);
    const visible = width - charSpace;
    const left =
      align === "right"
        ? x - visible
        : align === "center"
          ? x - visible / 2
          : x;
    this.apply(o.kind, o.size);
    this.doc.setTextColor(...o.color);
    this.doc.text(text, left, baseline, charSpace ? { charSpace } : undefined);
    this.layout.texts.push({
      page: this.page,
      zone: o.zone ?? "body",
      x: left,
      y: baseline,
      width,
      maxWidth: maxWidth + charSpace,
      size: o.size,
      charSpace,
      text,
      parts: [{ text, ...this.fontOf(o.kind) }],
    });
    return { x: left, width: visible };
  }

  /** Caixa alta espaçada (rótulos). */
  caps(
    raw: string,
    x: number,
    baseline: number,
    o: {
      color: RGB;
      maxWidth?: number;
      align?: "left" | "right" | "center";
      zone?: "frame" | "body";
    },
  ) {
    return this.text(raw.toUpperCase(), x, baseline, {
      kind: "bold",
      size: 8,
      charSpace: 0.6,
      ...o,
    });
  }

  /** Preço grande ("R$ 1.234" + ",56/ano"): reduz o corpo até caber em `maxWidth`. Devolve o corpo usado. */
  bigPrice(
    x: number,
    baseline: number,
    value: number,
    o: {
      bigSize: number;
      smallSize: number;
      bigColor: RGB;
      smallColor: RGB;
      suffix: string;
      maxWidth: number;
      align?: "left" | "right";
    },
  ): number {
    const big = formatCurrencyBR(value);
    const small = o.suffix;
    let bigSize = o.bigSize;
    let smallSize = o.smallSize;
    const total = () =>
      this.measure(big, "display", bigSize) +
      this.measure(small, "bold", smallSize);
    while (total() > o.maxWidth && bigSize > 9) {
      bigSize -= 1;
      smallSize = Math.max(8, Math.min(smallSize, bigSize * 0.55));
    }
    const bigWidth = this.measure(big, "display", bigSize);
    const smallWidth = this.measure(small, "bold", smallSize);
    const left = o.align === "right" ? x - (bigWidth + smallWidth) : x;
    this.apply("display", bigSize);
    this.doc.setTextColor(...o.bigColor);
    this.doc.text(big, left, baseline);
    this.apply("bold", smallSize);
    this.doc.setTextColor(...o.smallColor);
    this.doc.text(small, left + bigWidth, baseline);
    this.layout.texts.push({
      page: this.page,
      zone: "body",
      x: left,
      y: baseline,
      width: bigWidth + smallWidth,
      maxWidth: o.maxWidth,
      size: bigSize,
      charSpace: 0,
      text: big + small,
      parts: [
        { text: big, ...this.fontOf("display"), size: bigSize },
        { text: small, ...this.fontOf("bold"), size: smallSize },
      ],
    });
    return bigSize;
  }

  // -- parágrafo com trechos em negrito -----------------------------------------

  layoutRich(runs: RichRun[], width: number, size: number): RichLine[] {
    const tokens: Array<{ word: string; bold: boolean }> = [];
    runs.forEach((run) => {
      glueCurrency(latin1(run.text))
        .split(" ")
        .filter(Boolean)
        .forEach((word) => {
          let rest = word;
          const bold = Boolean(run.bold);
          const kind: Kind = bold ? "bold" : "normal";
          while (this.measure(rest, kind, size) > width && rest.length > 1) {
            let cut = rest.length - 1;
            while (
              cut > 1 &&
              this.measure(rest.slice(0, cut), kind, size) > width
            )
              cut -= 1;
            tokens.push({ word: rest.slice(0, cut), bold });
            rest = rest.slice(cut);
          }
          tokens.push({ word: rest, bold });
        });
    });
    const space = this.measure(" ", "normal", size);
    const lines: RichLine[] = [];
    let current: RichLine = { tokens: [], width: 0 };
    tokens.forEach((token) => {
      const w = this.measure(token.word, token.bold ? "bold" : "normal", size);
      const next = current.tokens.length ? current.width + space + w : w;
      if (current.tokens.length && next > width) {
        lines.push(current);
        current = { tokens: [token], width: w };
      } else {
        current.tokens.push(token);
        current.width = next;
      }
    });
    if (current.tokens.length) lines.push(current);
    return lines;
  }

  drawRich(
    lines: RichLine[],
    x: number,
    top: number,
    o: {
      size: number;
      lineHeight: number;
      width: number;
      normal: RGB;
      bold: RGB;
    },
  ): void {
    const space = this.measure(" ", "normal", o.size);
    lines.forEach((line, index) => {
      const baseline = this.lineBaseline(
        top + index * o.lineHeight,
        o.lineHeight,
        o.size,
        "normal",
      );
      let cursor = x;
      const parts: PropostaLayoutPart[] = [];
      line.tokens.forEach((token, tokenIndex) => {
        if (tokenIndex > 0) {
          cursor += space;
          parts.push({ text: " ", ...this.fontOf("normal") });
        }
        const kind: Kind = token.bold ? "bold" : "normal";
        const word = unglue(token.word);
        this.apply(kind, o.size);
        this.doc.setTextColor(...(token.bold ? o.bold : o.normal));
        this.doc.text(word, cursor, baseline);
        parts.push({ text: word, ...this.fontOf(kind), x: cursor });
        cursor += textWidth(this.doc, word);
      });
      this.layout.texts.push({
        page: this.page,
        zone: "body",
        x,
        y: baseline,
        width: cursor - x,
        maxWidth: o.width,
        size: o.size,
        charSpace: 0,
        text: parts.map((part) => part.text).join(""),
        parts,
      });
    });
  }

  // -- formas ---------------------------------------------------------------

  block(
    type: PropostaLayoutBlock["type"],
    x: number,
    y: number,
    width: number,
    height: number,
    label?: string,
  ): void {
    this.layout.blocks.push({
      page: this.page,
      type,
      x,
      y,
      width,
      height,
      label,
    });
  }

  /** Retângulo arredondado só em cima (barra de seção) ou só embaixo (linha de total). */
  private halfRounded(
    x: number,
    y: number,
    w: number,
    h: number,
    color: RGB,
    where: "top" | "bottom",
  ): void {
    this.doc.setFillColor(...color);
    this.doc.roundedRect(x, y, w, h, RADIUS, RADIUS, "F");
    if (where === "top") this.doc.rect(x, y + RADIUS, w, h - RADIUS, "F");
    else this.doc.rect(x, y, w, h - RADIUS, "F");
  }

  hairline(
    x1: number,
    y: number,
    x2: number,
    color: RGB = PAPER.hairline,
  ): void {
    this.doc.setDrawColor(...color);
    this.doc.setLineWidth(0.25);
    this.doc.line(x1, y, x2, y);
  }

  /** Pílula única do documento: texto centrado pela altura da maiúscula e pela largura. */
  layoutPills(
    pills: PillSpec[],
    maxWidth: number,
    o: {
      fontSize?: number;
      height?: number;
      padX?: number;
      minWidth?: number;
      gap?: number;
    } = {},
  ) {
    const fontSize = o.fontSize ?? 9;
    const height = o.height ?? 7;
    const padX = o.padX ?? 3.5;
    const minWidth = o.minWidth ?? 17;
    const gap = o.gap ?? 2;
    let x = 0;
    let y = 0;
    const placed = pills.map((pill) => {
      const clean = latin1(pill.text).trim();
      const textMax = Math.max(0, maxWidth - padX * 2);
      const text = this.fit(clean, textMax, "bold", fontSize);
      const width = Math.min(
        maxWidth,
        Math.max(minWidth, this.measure(text, "bold", fontSize) + padX * 2),
      );
      if (x > 0 && x + width > maxWidth) {
        x = 0;
        y += height + gap;
      }
      const item = { x, y, width, text, filled: Boolean(pill.filled) };
      x += width + gap;
      return item;
    });
    return {
      placed,
      height: placed.length ? y + height : 0,
      pillHeight: height,
      fontSize,
    };
  }

  drawPills(
    x0: number,
    y0: number,
    laid: ReturnType<Painter["layoutPills"]>,
  ): void {
    laid.placed.forEach((pill) => {
      const px = x0 + pill.x;
      const py = y0 + pill.y;
      const r = laid.pillHeight / 2;
      if (pill.filled) {
        this.doc.setFillColor(...PAPER.cardGreenDark);
        this.doc.roundedRect(px, py, pill.width, laid.pillHeight, r, r, "F");
      } else {
        this.doc.setDrawColor(...PAPER.outline);
        this.doc.setLineWidth(0.25);
        this.doc.roundedRect(px, py, pill.width, laid.pillHeight, r, r, "D");
      }
      this.text(
        pill.text,
        px + pill.width / 2,
        this.capBaseline(py + laid.pillHeight / 2, laid.fontSize, "bold"),
        {
          kind: "bold",
          size: laid.fontSize,
          color: pill.filled ? PAPER.greenInk : PAPER.white,
          align: "center",
          maxWidth: pill.width,
        },
      );
      this.block("pill", px, py, pill.width, laid.pillHeight, pill.text);
    });
  }

  // -- moldura, páginas ---------------------------------------------------------

  newPage(label: string): void {
    this.doc.addPage();
    this.page += 1;
    this.layout.pageCount = this.page;
    this.layout.pages.push({ page: this.page, label });
    this.doc.setFillColor(...PAPER.bg);
    this.doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, "F");

    let drewLogo = false;
    if (this.logoDataUrl) {
      try {
        const logo = this.doc.getImageProperties(this.logoDataUrl);
        this.doc.addImage(
          this.logoDataUrl,
          "PNG",
          FRAME_LEFT,
          11,
          30,
          (30 * logo.height) / logo.width,
        );
        drewLogo = true;
      } catch {
        drewLogo = false;
      }
    }
    if (!drewLogo) {
      this.text("DOMINEX", FRAME_LEFT, 15.6, {
        kind: "bold",
        size: 12,
        color: PAPER.white,
        zone: "frame",
        maxWidth: 40,
      });
    }
    // Rótulo da seção ao centro; contador à direita entra na passada final.
    this.caps(label, PAGE_WIDTH / 2, this.capBaseline(14.8, 8, "bold"), {
      color: PAPER.muted,
      zone: "frame",
      maxWidth: 90,
    });
    this.hairline(FRAME_LEFT, 24, FRAME_RIGHT);

    this.hairline(FRAME_LEFT, FOOTER_RULE_Y, FRAME_RIGHT);
    const footerBaseline = this.lineBaseline(285, 2.82, 8, "normal");
    const site = this.text(SITE_LABEL, FRAME_RIGHT, footerBaseline, {
      kind: "normal",
      size: 8,
      color: PAPER.muted,
      align: "right",
      zone: "frame",
      charSpace: 0.1,
    });
    const siteWidth = site ? site.width : 0;
    this.text(
      `Dominex · Proposta ${this.code} · ${this.clientName}`,
      FRAME_LEFT,
      footerBaseline,
      {
        kind: "normal",
        size: 8,
        color: PAPER.muted,
        zone: "frame",
        charSpace: 0.1,
        maxWidth: CONTENT_WIDTH - siteWidth - 6,
      },
    );
    this.y = BODY_TOP;
  }

  /** Passada final: contador "NN / TT" à direita do cabeçalho, páginas de conteúdo (sem a capa). */
  drawCounters(): void {
    const total = this.doc.getNumberOfPages() - 1;
    for (let page = 2; page <= total + 1; page += 1) {
      this.doc.setPage(page);
      this.page = page;
      this.caps(
        `${String(page - 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
        FRAME_RIGHT,
        this.capBaseline(14.8, 8, "bold"),
        {
          color: PAPER.muted,
          align: "right",
          zone: "frame",
        },
      );
    }
  }

  /** Rótulo verde + título em Archivo Black (22pt) na margem esquerda; devolve o avanço. */
  opening(kicker: string, titleLines: string[]): void {
    this.caps(
      kicker,
      FRAME_LEFT,
      this.lineBaseline(BODY_TOP, 2.82, 8, "bold"),
      { color: PAPER.green, maxWidth: CONTENT_WIDTH },
    );
    const top = BODY_TOP + 2.82 + 4;
    titleLines.forEach((line, index) => {
      this.text(
        index === 0 ? capitalize(line) : line,
        FRAME_LEFT,
        this.lineBaseline(top + index * 9.2, 9.2, 22, "display"),
        {
          kind: "display",
          size: 22,
          color: PAPER.white,
          maxWidth: CONTENT_WIDTH,
        },
      );
    });
    this.y = top + titleLines.length * 9.2 + 8;
  }

  /** Quebra de página entre blocos: abre página nova se `height` não cabe no que resta. */
  ensure(height: number, label: string): void {
    if (this.y + height > BODY_BOTTOM) this.newPage(label);
  }

  // -- painel com barra de seção ----------------------------------------------

  /**
   * Painel paginado entre linhas: nunca corta uma linha; cada fragmento leva a
   * barra de seção (com "(continuação)" a partir do 2º) e ao menos uma linha.
   */
  panel(o: {
    x: number;
    width: number;
    label: string;
    pageLabel: string;
    drawBar: (
      x: number,
      y: number,
      width: number,
      continuation: boolean,
    ) => void;
    rows: PanelRow[];
    /** Altura mínima do fragmento único (igualar com o bloco ao lado). */
    minHeight?: number;
  }): void {
    const { x, width, rows } = o;
    let index = 0;
    let continuation = false;
    while (index < rows.length) {
      const first = rows[index];
      if (this.y + BAR_H + first.height > BODY_BOTTOM) {
        this.newPage(o.pageLabel);
      }
      const top = this.y;
      let height = BAR_H;
      const slice: PanelRow[] = [];
      while (
        index < rows.length &&
        (slice.length === 0 || top + height + rows[index].height <= BODY_BOTTOM)
      ) {
        slice.push(rows[index]);
        height += rows[index].height;
        index += 1;
      }
      const single = !continuation && index >= rows.length;
      const extra =
        single && o.minHeight ? Math.max(0, o.minHeight - height) : 0;
      this.drawFragment(o, top, height + extra, slice, continuation, extra);
      this.y = top + height + extra;
      if (index < rows.length) {
        this.newPage(o.pageLabel);
        continuation = true;
      }
    }
  }

  private drawFragment(
    o: {
      x: number;
      width: number;
      drawBar: (
        x: number,
        y: number,
        width: number,
        continuation: boolean,
      ) => void;
    },
    top: number,
    height: number,
    rows: PanelRow[],
    continuation: boolean,
    extra: number,
  ): void {
    const { x, width } = o;
    this.doc.setFillColor(...PAPER.card);
    this.doc.roundedRect(x, top, width, height, RADIUS, RADIUS, "F");
    this.halfRounded(x, top, width, BAR_H, PAPER.strong, "top");
    o.drawBar(x, top, width, continuation);

    let cursor = top + BAR_H;
    rows.forEach((row, rowIndex) => {
      const isLast = rowIndex === rows.length - 1;
      // `extra` (altura sobrando) vai antes da última linha, que fica colada na base.
      if (isLast && extra > 0 && row.fill) cursor += extra;
      if (row.fill) {
        if (isLast)
          this.halfRounded(x, cursor, width, row.height, row.fill, "bottom");
        else {
          this.doc.setFillColor(...row.fill);
          this.doc.rect(x, cursor, width, row.height, "F");
        }
      }
      const rule = row.rule ?? (rowIndex === 0 ? "none" : "full");
      if (rule === "full") this.hairline(x + 0.25, cursor, x + width - 0.25);
      else if (rule === "inset")
        this.hairline(x + 5.25, cursor, x + width - 5.25);
      else if (rule === "green")
        this.hairline(x + 0.25, cursor, x + width - 0.25, PAPER.green);
      row.draw(x, cursor, width);
      cursor += row.height;
    });

    this.doc.setDrawColor(...PAPER.hairline);
    this.doc.setLineWidth(0.25);
    this.doc.roundedRect(x, top, width, height, RADIUS, RADIUS, "D");
    this.block("panel", x, top, width, height);
  }
}
