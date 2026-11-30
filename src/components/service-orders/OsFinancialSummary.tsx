import { CircleDollarSign, Clock3, Receipt } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatMoney } from '@/lib/format';
import type { OsBillingSnapshot } from '@/lib/os-billing';
import { cn } from '@/lib/utils';

export function OsFinancialSummary({
  snapshot,
  className,
}: {
  snapshot: OsBillingSnapshot | null | undefined;
  className?: string;
}) {
  const { locale, currency } = useAppLocaleContext();
  const t = MESSAGES[locale].app.finance.osBilling.summary;

  // `null` nos campos protegidos significa ausência de acesso ao Financeiro,
  // não valor zero. Nesse caso o bloco inteiro fica oculto.
  if (!snapshot?.hasRevenue || snapshot.receivedTotal == null || snapshot.outstandingTotal == null) {
    return null;
  }

  const items = [
    { label: t.billed, value: snapshot.revenueTotal, icon: Receipt, valueClassName: 'text-foreground' },
    { label: t.received, value: snapshot.receivedTotal, icon: CircleDollarSign, valueClassName: 'text-success' },
    { label: t.outstanding, value: snapshot.outstandingTotal, icon: Clock3, valueClassName: 'text-warning' },
  ];

  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardHeader className="pb-2 pt-4">
        <CardTitle className="text-sm">{t.title}</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-2 pb-4 sm:grid-cols-3">
        {items.map(({ label, value, icon: Icon, valueClassName }) => (
          <div key={label} className="min-w-0 rounded-lg border bg-muted/30 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </div>
            <p className={cn('break-words text-base font-semibold tabular-nums', valueClassName)}>
              {formatMoney(value, currency, locale)}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
