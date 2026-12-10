import { Building2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { fiscalConfigLabel } from '@/lib/fiscal/fiscalConfigLabel';
import type { FiscalConfigOption } from '@/hooks/useFiscalConfigs';

/** Valor especial do filtro "Todos os CNPJs". */
export const ALL_EMITENTES = '__all__';

interface EmitenteSelectProps {
  options: FiscalConfigOption[];
  value: string | null;
  onChange: (fiscalConfigId: string) => void;
  disabled?: boolean;
  /**
   * `field`: campo de formulário (modal de nota, configurações).
   * `filter`: filtro compacto de lista, com a opção "Todos os CNPJs".
   */
  variant?: 'field' | 'filter';
  /** Inclui configurações desativadas (listas/histórico). */
  includeInactive?: boolean;
  className?: string;
  id?: string;
  ariaLabel?: string;
}

/**
 * Seletor de CNPJ emitente. O item tem duas linhas (rótulo curto + razão
 * social/CNPJ), por isso o conteúdo do gatilho é escrito à mão: o
 * `SelectValue` clonaria as duas linhas e vazaria da caixa.
 */
export function EmitenteSelect({
  options,
  value,
  onChange,
  disabled,
  variant = 'field',
  includeInactive = false,
  className,
  id,
  ariaLabel,
}: EmitenteSelectProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalConfigs.selector;
  const visible = options.filter((o) => includeInactive || o.ativo || o.id === value);
  const current = visible.find((o) => o.id === value) ?? null;
  const currentLabel = current ? fiscalConfigLabel(current) : null;
  const isAll = variant === 'filter' && (value === ALL_EMITENTES || !value);

  return (
    <Select value={value ?? (variant === 'filter' ? ALL_EMITENTES : '')} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        aria-label={ariaLabel ?? (variant === 'filter' ? t.filterLabel : t.emitirPor)}
        title={currentLabel?.full}
        className={cn(
          variant === 'filter' ? 'h-9 w-full sm:w-[220px]' : 'h-auto min-h-10 w-full py-1.5',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2 text-left">
          <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          {isAll ? (
            <span className="truncate">{t.allCnpjs}</span>
          ) : currentLabel ? (
            variant === 'filter' ? (
              <span className="truncate">{currentLabel.short}</span>
            ) : (
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate font-medium">{currentLabel.short}</span>
                {currentLabel.cnpj && (
                  <span className="truncate text-xs text-muted-foreground">CNPJ {currentLabel.cnpj}</span>
                )}
              </span>
            )
          ) : (
            <span className="truncate text-muted-foreground">{t.choose}</span>
          )}
        </span>
      </SelectTrigger>
      <SelectContent>
        {variant === 'filter' && <SelectItem value={ALL_EMITENTES}>{t.allCnpjs}</SelectItem>}
        {visible.map((option) => {
          const label = fiscalConfigLabel(option);
          return (
            <SelectItem key={option.id} value={option.id}>
              <span className="flex flex-col text-left">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{label.short}</span>
                  {option.is_default && (
                    <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground">
                      {t.principal}
                    </span>
                  )}
                  {!option.ativo && (
                    <span className="rounded-full bg-slate-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                      {t.inactive}
                    </span>
                  )}
                  {option.ativo && !option.has_certificate && variant === 'field' && (
                    <span className="rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                      {t.noCertificate}
                    </span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground">{label.full}</span>
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
