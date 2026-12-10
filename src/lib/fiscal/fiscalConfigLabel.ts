import { cnpjMask } from '@/utils/masks';

/**
 * Identificação legível de um EMITENTE (linha de `company_fiscal_settings`).
 *
 * Régua do rótulo curto (a primeira que existir):
 *   apelido → nome fantasia → razão social → CNPJ formatado.
 * Nunca o `id`: uuid na tela não identifica nada para quem opera.
 *
 * A configuração PRINCIPAL não guarda identidade própria (vem do cadastro da
 * empresa); quem monta a lista injeta nome/CNPJ da empresa nela antes de
 * chamar estas funções.
 */
export interface FiscalConfigIdentity {
  id: string;
  apelido?: string | null;
  nome_fantasia?: string | null;
  razao_social?: string | null;
  cnpj?: string | null;
}

export interface FiscalConfigLabel {
  /** Rótulo curto, para caber em seletor/linha de card. */
  short: string;
  /** Razão social + CNPJ, para title/tooltip e confirmações. */
  full: string;
  /** CNPJ formatado (ou null). */
  cnpj: string | null;
}

const clean = (value: string | null | undefined): string | null => {
  const s = (value ?? '').trim();
  return s.length > 0 ? s : null;
};

export function formatFiscalCnpj(cnpj: string | null | undefined): string | null {
  const digits = (cnpj ?? '').replace(/\D/g, '');
  return digits.length === 14 ? cnpjMask(digits) : null;
}

export function fiscalConfigShortLabel(config: FiscalConfigIdentity, fallback = 'Emitente sem identificação'): string {
  return (
    clean(config.apelido)
    ?? clean(config.nome_fantasia)
    ?? clean(config.razao_social)
    ?? formatFiscalCnpj(config.cnpj)
    ?? fallback
  );
}

export function fiscalConfigFullLabel(config: FiscalConfigIdentity, fallback = 'Emitente sem identificação'): string {
  const nome = clean(config.razao_social) ?? clean(config.nome_fantasia) ?? clean(config.apelido);
  const cnpj = formatFiscalCnpj(config.cnpj);
  if (nome && cnpj) return `${nome} · CNPJ ${cnpj}`;
  if (nome) return nome;
  if (cnpj) return `CNPJ ${cnpj}`;
  return fallback;
}

export function fiscalConfigLabel(config: FiscalConfigIdentity): FiscalConfigLabel {
  return {
    short: fiscalConfigShortLabel(config),
    full: fiscalConfigFullLabel(config),
    cnpj: formatFiscalCnpj(config.cnpj),
  };
}

/** Mapa `fiscal_config_id -> rótulo`, para lookup por linha de lista. */
export function buildFiscalConfigLabels(configs: FiscalConfigIdentity[]): Record<string, FiscalConfigLabel> {
  const out: Record<string, FiscalConfigLabel> = {};
  for (const config of configs) {
    if (config?.id) out[config.id] = fiscalConfigLabel(config);
  }
  return out;
}
