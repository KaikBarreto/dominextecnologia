// =============================================================================
// pmoc-templates/pdf-text.ts — texto seguro pras fontes padrão do PDF.
// =============================================================================
// As fontes padrão (Helvetica) usam WinAnsi. O pdf-lib LANÇA ao medir ou
// desenhar um caractere fora dessa tabela, e aí o documento inteiro deixa de
// sair por causa de um detalhe do cadastro: um TAB colado de planilha no nome
// do equipamento, uma quebra de linha no endereço, um emoji no nome do ambiente.
//
// Todo texto que vem do banco passa por `toPdfSafeText` antes de chegar em
// `widthOfTextAtSize`/`drawText`. A regra é nunca perder o documento:
//   - espaço em branco "invisível" (TAB, quebra de linha…) vira UM espaço, pra
//     não grudar as palavras vizinhas;
//   - símbolo com equivalente óbvio é trocado (→ vira ->, ≤ vira <=, ₂ vira 2);
//   - o que sobrar sem equivalente (emoji, ideograma) é descartado.
// Caractere que o WinAnsi já aceita sai IGUAL — documento que já gerava certo
// continua idêntico.
//
// Módulo puro (sem pdf-lib) de propósito: é testável sem montar PDF.
// =============================================================================

// Tudo que o WinAnsi do pdf-lib aceita além do Latin-1 imprimível
// (U+0020–U+007E e U+00A0–U+00FF). Conferido contra
// `Encodings.WinAnsi.supportedCodePoints` do @pdf-lib/standard-fonts@1.0.0.
const WINANSI_EXTRAS = new Set(
  Array.from(
    "\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014" +
      "\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039" +
      "\u203A\u20AC\u2122",
    (ch) => ch.codePointAt(0)!,
  ),
);

function isWinAnsi(codePoint: number): boolean {
  return (
    (codePoint >= 0x20 && codePoint <= 0x7e) ||
    (codePoint >= 0xa0 && codePoint <= 0xff) ||
    WINANSI_EXTRAS.has(codePoint)
  );
}

// Espaços que não são o espaço comum: controles de quebra/tabulação e os
// espaços tipográficos do Unicode. Uma sequência deles vira um espaço só.
// (U+00A0 fica de fora: o WinAnsi aceita e ele já saía certo.)
const ODD_WHITESPACE =
  /[\t\n\v\f\r\u0085\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+/g;

// Símbolos comuns em cadastro técnico que não existem no WinAnsi mas têm
// equivalente legível. Sem equivalente aqui → tenta decomposição → descarta.
const SUBSTITUTIONS: Record<string, string> = {
  "\u2010": "-", // hífen
  "\u2011": "-", // hífen não separável
  "\u2012": "-", // figure dash
  "\u2015": "-", // barra horizontal
  "\u2212": "-", // sinal de menos
  "\u201B": "'",
  "\u2032": "'", // prime (minutos/pés)
  "\u201F": '"',
  "\u2033": '"', // double prime (segundos/polegadas)
  "\u2190": "<-",
  "\u2192": "->",
  "\u2264": "<=",
  "\u2265": ">=",
  "\u03BC": "\u00B5", // mu grego → micro
  "\u2219": "\u2022", // bullet operator
  "\u25CF": "\u2022", // círculo cheio
  "\u25E6": "\u2022", // bullet vazado
};

const COMBINING_MARKS = /\p{M}/gu;

function fallbackFor(ch: string): string {
  const mapped = SUBSTITUTIONS[ch];
  if (mapped !== undefined) return mapped;
  // Decomposição de compatibilidade resolve letra acentuada fora do Latin-1
  // (ř → r), sobrescrito/subscrito (₂ → 2), ligadura (ﬁ → fi) e largura cheia.
  const decomposed = ch.normalize("NFKD").replace(COMBINING_MARKS, "");
  if (decomposed === ch) return "";
  let out = "";
  for (const part of decomposed) {
    if (isWinAnsi(part.codePointAt(0)!)) out += part;
  }
  return out;
}

/**
 * Devolve `raw` só com caracteres que as fontes padrão do PDF conseguem medir e
 * desenhar. `null`/`undefined` viram string vazia.
 */
export function toPdfSafeText(raw: string | null | undefined): string {
  if (!raw) return "";
  const text = raw.replace(ODD_WHITESPACE, " ");
  let out = "";
  // `for…of` percorre por code point — emoji (par substituto) chega inteiro.
  for (const ch of text) {
    out += isWinAnsi(ch.codePointAt(0)!) ? ch : fallbackFor(ch);
  }
  return out;
}
