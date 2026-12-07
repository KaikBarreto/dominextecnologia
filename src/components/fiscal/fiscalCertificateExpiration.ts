const DAY_MS = 24 * 60 * 60 * 1000;

export type FiscalCertificateRiskBand = 'expired' | 'critical' | 'warning';

export interface FiscalCertificateExpirationState {
  band: FiscalCertificateRiskBand;
  daysRemaining: number;
  expiresAt: Date;
  signature: string;
}

/**
 * Classifica a validade sem consultar o banco. O banner só aparece na janela
 * de 30 dias e muda de assinatura quando o risco piora ou o A1 é substituído.
 */
export function getFiscalCertificateExpirationState(
  expiresAt: string | null | undefined,
  now = Date.now(),
): FiscalCertificateExpirationState | null {
  if (!expiresAt) return null;

  const parsed = new Date(expiresAt);
  const expiresAtMs = parsed.getTime();
  if (!Number.isFinite(expiresAtMs)) return null;

  const diff = expiresAtMs - now;
  const expired = diff <= 0;
  const daysRemaining = expired ? 0 : Math.ceil(diff / DAY_MS);
  if (!expired && daysRemaining > 30) return null;

  const band: FiscalCertificateRiskBand = expired
    ? 'expired'
    : daysRemaining <= 7
      ? 'critical'
      : 'warning';

  return {
    band,
    daysRemaining,
    expiresAt: parsed,
    signature: `${parsed.toISOString()}|${band}`,
  };
}
