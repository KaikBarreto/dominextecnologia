/**
 * Último emitente escolhido num modal de nota.
 *
 * "Grudento" por USUÁRIO e por APARELHO, não por empresa: dois operadores no
 * mesmo balcão não herdam a escolha um do outro. Por isso `localStorage` com o
 * id do usuário dentro da chave.
 *
 * Conveniência, nunca fonte de verdade: escolha ausente, de config que não
 * existe mais ou inativa cai na configuração principal. Todo acesso é
 * best-effort (Safari privado lança em `localStorage`).
 */
const PREFIX = 'dominex:emitente-nota';

export type EmitenteScope = 'nfse' | 'nfe' | 'nfce';

export function emitenteGrudentoKey(
  userId: string | null | undefined,
  companyId: string | null | undefined,
  scope: EmitenteScope,
): string | null {
  if (!userId || !companyId) return null;
  return `${PREFIX}:${scope}:${userId}:${companyId}`;
}

export function readEmitenteGrudento(
  userId: string | null | undefined,
  companyId: string | null | undefined,
  scope: EmitenteScope,
): string | null {
  const key = emitenteGrudentoKey(userId, companyId, scope);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function writeEmitenteGrudento(
  userId: string | null | undefined,
  companyId: string | null | undefined,
  scope: EmitenteScope,
  fiscalConfigId: string | null | undefined,
): void {
  const key = emitenteGrudentoKey(userId, companyId, scope);
  if (!key) return;
  try {
    if (fiscalConfigId) localStorage.setItem(key, fiscalConfigId);
    else localStorage.removeItem(key);
  } catch {
    /* sem localStorage a escolha só deixa de grudar */
  }
}

/**
 * Emitente inicial de um modal: documento > grudento (se ativo) > principal.
 */
export function pickInitialEmitente(
  options: { id: string; ativo: boolean; is_default: boolean }[],
  documentConfigId: string | null | undefined,
  stickyConfigId: string | null | undefined,
): string | null {
  if (documentConfigId && options.some((o) => o.id === documentConfigId)) return documentConfigId;
  if (stickyConfigId && options.some((o) => o.id === stickyConfigId && o.ativo)) return stickyConfigId;
  return options.find((o) => o.is_default)?.id ?? options.find((o) => o.ativo)?.id ?? null;
}
