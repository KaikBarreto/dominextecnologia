// Chave canônica de origem (`company_origins.utm_key`) a partir da UTM.
//
// Módulo LEVE e sem dependências de propósito: é usado pelo site completo
// (src/lib/whatsapp.ts) e pela página leve do /cadastro, que não pode puxar o
// dicionário de i18n nem o app. Regra única para os dois.

/**
 * Normaliza um utm_source cru pra uma chave de lookup estável, tolerando o
 * valor vir como HOST (e não como palavra solta) — é o caso real do ChatGPT,
 * que manda utm_source=chatgpt.com e não "chatgpt".
 *
 * Passos: tira protocolo/path, tira prefixo de redirecionador comum
 * (l./lm./m./out., tipo l.instagram.com, lm.facebook.com), tira "www.", e por
 * fim usa o primeiro rótulo do domínio como chave (google.com → google,
 * chatgpt.com → chatgpt). "youtu.be" tem alias dedicado porque o primeiro
 * rótulo ("youtu") não bate com a chave "youtube" já mapeada.
 */
export function normalizeSourceKey(raw: string): string {
  let v = raw.trim().toLowerCase();
  if (!v) return v;

  v = v.replace(/^https?:\/\//, "");
  v = v.split(/[/?#]/)[0]; // só o host, sem path/query

  // prefixo de redirecionador (só remove se sobrar domínio de verdade depois)
  v = v.replace(/^(l|lm|m|out)\.(?=[^.]+\.)/, "");
  v = v.replace(/^www\./, "");

  const HOST_ALIASES: Record<string, string> = {
    "youtu.be": "youtube",
    "wa.me": "whatsapp",
  };
  if (HOST_ALIASES[v]) return HOST_ALIASES[v];

  if (v.includes(".")) {
    const label = v.split(".")[0];
    return label || v;
  }
  return v;
}

/**
 * Chave canônica de origem, estável mesmo que o nome da origem no catálogo
 * `company_origins` seja renomeado pelo painel admin. Bate 1:1 com
 * `company_origins.utm_key`.
 */
export type OriginUtmKey = 'paid' | 'search' | 'ai' | 'social' | 'video' | 'messaging' | 'other';

const PAID_MEDIUMS = new Set([
  "cpc",
  "ppc",
  "paid",
  "paid_social",
  "display",
  "paidsearch",
]);

const PAID_SOURCE_HINTS = new Set([
  "google_ads",
  "googleads",
  "gads",
  "meta_ads",
  "fbads",
  "facebook_ads",
]);

/**
 * Ordem de resolução:
 *   1. Mídia paga ganha de tudo (utm_medium=cpc/ppc/paid/... ou utm_source de
 *      gerenciador de anúncio) → 'paid'.
 *   2. utm_source normalizado mapeado pra um balde conhecido do catálogo.
 *   3. utm_source presente mas não reconhecido → 'other' (nunca o texto cru).
 *   4. Sem utm_source nenhum → null (sem sinal, sem origem).
 */
export function resolveOriginKey(rawSource: string | null | undefined, rawMedium: string | null | undefined): OriginUtmKey | null {
  const normalizedMedium = rawMedium?.trim().toLowerCase() ?? "";
  const normalizedSource = rawSource ? normalizeSourceKey(rawSource) : "";

  if (PAID_MEDIUMS.has(normalizedMedium) || PAID_SOURCE_HINTS.has(normalizedSource)) {
    return "paid";
  }

  if (!rawSource) return null;
  if (!normalizedSource) return "other";

  if (["google", "bing", "duckduckgo", "yahoo", "ecosia", "site"].includes(normalizedSource)) {
    return "search";
  }
  if (
    ["chatgpt", "openai", "perplexity", "gemini", "copilot", "claude"].includes(
      normalizedSource,
    )
  ) {
    return "ai";
  }
  if (["instagram", "ig", "facebook", "fb", "threads"].includes(normalizedSource)) {
    return "social";
  }
  if (["youtube", "yt"].includes(normalizedSource)) {
    return "video";
  }
  if (["whatsapp", "wa"].includes(normalizedSource)) {
    return "messaging";
  }

  return "other";
}
