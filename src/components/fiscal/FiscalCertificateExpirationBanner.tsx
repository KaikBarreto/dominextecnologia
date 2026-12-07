import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { Button } from '@/components/ui/button';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { getFiscalCertificateExpirationState } from './fiscalCertificateExpiration';

const DISMISS_STORAGE_PREFIX = 'dominex:fiscal-certificate-expiration';

function storageKey(companyId: string): string {
  return `${DISMISS_STORAGE_PREFIX}:${companyId}`;
}

function readDismissed(companyId: string, signature: string): boolean {
  try {
    return window.localStorage.getItem(storageKey(companyId)) === signature;
  } catch {
    return false;
  }
}

interface FiscalCertificateExpirationBannerProps {
  companyId: string | null | undefined;
  certificateRef: string | null | undefined;
  expiresAt: string | null | undefined;
  onOpenSettings: () => void;
  /** Relógio injetável para testes determinísticos. */
  now?: number;
}

export function FiscalCertificateExpirationBanner({
  companyId,
  certificateRef,
  expiresAt,
  onOpenSettings,
  now,
}: FiscalCertificateExpirationBannerProps) {
  const { locale } = useAppLocaleContext();
  const copy = MESSAGES[locale].app.nfse.experience.certificate;
  const [currentTime] = useState(() => now ?? Date.now());
  const state = useMemo(
    () => getFiscalCertificateExpirationState(expiresAt, currentTime),
    [expiresAt, currentTime],
  );
  const dismissalSignature = state && certificateRef
    ? `${certificateRef}|${state.signature}`
    : null;
  const [dismissed, setDismissed] = useState(() =>
    !!companyId && !!dismissalSignature && readDismissed(companyId, dismissalSignature),
  );

  useEffect(() => {
    setDismissed(!!companyId && !!dismissalSignature && readDismissed(companyId, dismissalSignature));
  }, [companyId, dismissalSignature]);

  if (!companyId || !certificateRef || !state || !dismissalSignature || dismissed) return null;

  const dateLocale = locale === 'pt-br' ? 'pt-BR' : locale;
  const formattedDate = new Intl.DateTimeFormat(dateLocale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(state.expiresAt);
  const isExpired = state.band === 'expired';
  const isCritical = isExpired || state.band === 'critical';
  const title = isExpired
    ? copy.expiredTitle.replace('{date}', formattedDate)
    : copy.expiringTitle
        .replace('{days}', String(state.daysRemaining))
        .replace('{dayLabel}', state.daysRemaining === 1 ? copy.day : copy.days)
        .replace('{date}', formattedDate);

  const dismiss = () => {
    try {
      window.localStorage.setItem(storageKey(companyId), dismissalSignature);
    } catch {
      // A dispensa continua valendo nesta sessão mesmo sem storage disponível.
    }
    setDismissed(true);
  };

  return (
    <NoticeBanner
      variant={isCritical ? 'destructive' : 'warning'}
      title={title}
      className="flex-wrap items-start sm:flex-nowrap sm:items-center [&>span:last-child]:flex [&>span:last-child]:basis-full [&>span:last-child]:justify-end sm:[&>span:last-child]:basis-auto"
      action={(
        <span className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenSettings}
            className="h-8 border-white bg-white px-2.5 text-xs font-semibold text-zinc-950 hover:bg-white/90 hover:text-zinc-950"
          >
            {copy.renew}
            <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={dismiss}
            aria-label={copy.dismiss}
            title={copy.dismiss}
            className="h-8 w-8 text-white hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        </span>
      )}
    >
      {isExpired ? copy.expiredDescription : copy.expiringDescription}
    </NoticeBanner>
  );
}
