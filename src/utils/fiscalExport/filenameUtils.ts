// Helpers de nome de arquivo do ZIP de exportação contábil.
// Portado da EcoSistema (src/utils/contabilExport/filenameUtils.ts).

const MESES_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

// Abreviações jurídicas brasileiras que SEMPRE viram uppercase, mesmo no meio
// do nome (independente de como o usuário cadastrou no banco). Padroniza nome
// pra ficar profissional no arquivo entregue à contadora.
const ABREVIACOES_UPPERCASE = new Set([
  "LTDA", "LTDA.", "ME", "MEI", "EPP", "EIRELI", "SA", "S/A", "S.A", "S.A.",
  "EI", "CIA", "CIA.", "S/S", "LTD", "INC",
]);

// Palavras-conectivo que ficam lowercase no meio do nome (mas Capitalize se
// forem a primeira palavra). Padrão title case brasileiro.
const CONECTIVOS_LOWERCASE = new Set([
  "de", "da", "do", "das", "dos", "e", "em", "na", "no", "nas", "nos",
  "a", "as", "ao", "aos", "à", "às",
]);

/**
 * Normaliza o nome da empresa pro filename. Title case + tratamento de
 * abreviações jurídicas + conectivos lowercase. Funciona até com nome digitado
 * em CamelCase aleatório ("Chutô catô" → "Chutô Catô"; "LtDa" → "LTDA").
 */
export function normalizeCompanyName(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) => {
      const upper = word.toUpperCase();
      if (ABREVIACOES_UPPERCASE.has(upper)) return upper;
      const lower = word.toLowerCase();
      // Conectivos lowercase, exceto se forem a primeira palavra
      if (idx > 0 && CONECTIVOS_LOWERCASE.has(lower)) return lower;
      // Caso geral: primeira letra maiúscula, resto minúsculo
      // Usa Array.from pra lidar bem com surrogate pairs/acentos
      const chars = Array.from(word);
      if (chars.length === 0) return word;
      return chars[0].toLocaleUpperCase("pt-BR") + chars.slice(1).join("").toLocaleLowerCase("pt-BR");
    })
    .join(" ");
}

export function buildFilename(companyName: string, startDate: string, endDate: string): string {
  const empresa = sanitizeFilename(normalizeCompanyName(companyName)) || "Empresa";
  const periodo = formatPeriodoFriendly(startDate, endDate);
  return `Exportação Contábil - ${empresa} - ${periodo}.zip`;
}

// Remove chars reservados em filesystem (Windows/macOS/Linux). Mantém acentos,
// espaços, parênteses — funcionam no a.download do browser e no Finder/Explorer.
export function sanitizeFilename(s: string): string {
  return s.replace(/[/\\:*?"<>|]/g, "").trim();
}

export function formatPeriodoFriendly(startDate: string, endDate: string): string {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const lastDayOfEndMonth = new Date(Date.UTC(ey, em, 0)).getUTCDate();
  const mesmoMes = sy === ey && sm === em;

  // Mês inteiro (dia 1 ao último dia) -> "Maio de 2026"
  if (mesmoMes && sd === 1 && ed === lastDayOfEndMonth) {
    return `${MESES_PT[sm - 1]} de ${sy}`;
  }

  // Outros casos -> "01-05-2026 a 15-05-2026"
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(sd)}-${pad(sm)}-${sy} a ${pad(ed)}-${pad(em)}-${ey}`;
}
