import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { useFiscalExport } from '@/contexts/FiscalExportContext';
import { MESSAGES } from '@/lib/i18n/messages';

/**
 * Barra de progresso da exportação contábil (base: ExportProgressBar da
 * EcoSistema). Flutua sobre qualquer tela enquanto o pacote é montado e some
 * sozinha depois do download.
 *
 * Desktop: cartão centralizado no rodapé. Mobile: acima da navegação inferior
 * e com folga à direita, para não cobrir o botão flutuante de ação.
 */
export function FiscalExportProgressBar() {
  const isMobile = useIsMobile();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalExport.progress;
  const { state, cancel, dismiss } = useFiscalExport();

  if (state.status === 'idle') return null;

  const running = state.status === 'running';
  const failed = state.status === 'error' && !state.cancelled;
  const percent = running ? Math.min(99, Math.max(2, state.progress_percent)) : 100;
  const label = running
    ? state.message
    : state.status === 'done'
      ? t.done.replace('{filename}', state.filename)
      : state.cancelled
        ? state.errorMessage
        : t.failed.replace('{message}', state.errorMessage);
  const warning =
    state.status === 'done' && state.stats.missing > 0
      ? t.doneMissing.replace('{count}', String(state.stats.missing))
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed z-50 select-none',
        isMobile ? 'left-3 right-[5.25rem]' : 'bottom-4 left-1/2 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2',
      )}
      style={isMobile ? { bottom: 'calc(88px + env(safe-area-inset-bottom))' } : undefined}
    >
      <div className="rounded-xl border border-border bg-background/95 px-3 py-2.5 shadow-lg backdrop-blur-md">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className={cn('text-xs font-medium leading-snug break-words', failed ? 'text-destructive' : 'text-foreground')}>
              {label}
            </p>
            {warning && <p className="mt-0.5 text-[11px] font-semibold leading-snug text-amber-600 dark:text-amber-400">{warning}</p>}
          </div>
          <button
            type="button"
            onClick={running ? cancel : dismiss}
            aria-label={running ? t.cancelAria : t.closeAria}
            title={running ? t.cancelAria : t.closeAria}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-600 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none',
              failed ? 'bg-destructive' : state.status === 'done' ? 'bg-emerald-600' : 'bg-primary',
              state.status === 'error' && state.cancelled && 'bg-muted-foreground',
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
