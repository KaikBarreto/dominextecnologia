import { Building2, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import type { FiscalConfigLabel } from '@/lib/fiscal/fiscalConfigLabel';

interface EmitenteBannerProps {
  label: FiscalConfigLabel | null;
  locked?: boolean;
  className?: string;
}

/**
 * Faixa "Emitindo por" no topo do modal de nota (fora da área que rola).
 * Sem `truncate`: nome e CNPJ quebram linha no mobile em vez de sumir,
 * porque nota saindo pelo CNPJ errado é problema do cliente com o fisco.
 */
export function EmitenteBanner({ label, locked, className }: EmitenteBannerProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalConfigs.selector;
  if (!label) return null;
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm',
        className,
      )}
      role="status"
      title={locked ? t.lockedHint : undefined}
    >
      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">{t.emitindoPor}</span>
        <p className="break-words font-medium leading-snug">
          {label.short}
          {label.cnpj && <span className="font-normal text-muted-foreground"> · CNPJ {label.cnpj}</span>}
        </p>
      </div>
      {locked && <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t.lockedHint} />}
    </div>
  );
}
