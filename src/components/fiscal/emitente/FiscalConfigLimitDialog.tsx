import { Check, Loader2, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/button';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatBRL } from '@/utils/currency';
import { useContractFiscalConfigs, type FiscalConfigSlots } from '@/hooks/useFiscalConfigs';

interface FiscalConfigLimitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slots: FiscalConfigSlots | null;
  /** Espaço liberado na hora (trial/super admin): segue para o cadastro. */
  onGranted: () => void;
}

/**
 * Oferta da configuração fiscal adicional. O preço exibido vem do banco
 * (`fiscal_config_slots`); a edge recalcula no servidor e o espaço só é
 * liberado após o pagamento confirmado.
 */
export function FiscalConfigLimitDialog({ open, onOpenChange, slots, onGranted }: FiscalConfigLimitDialogProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalConfigs.limit;
  const navigate = useNavigate();
  const contract = useContractFiscalConfigs();
  const price = `R$ ${formatBRL(slots?.extraPrice ?? 100)}`;
  const fill = (text: string) => text
    .replace('{included}', String(slots?.included ?? 2))
    .replace('{price}', price);

  const handleContract = async () => {
    try {
      const result = await contract.mutateAsync((slots?.extra ?? 0) + 1);
      if (result.requiresPayment && result.checkoutUrl) {
        toast.info(t.redirecting);
        onOpenChange(false);
        navigate(result.checkoutUrl);
        return;
      }
      toast.success(t.granted);
      onOpenChange(false);
      onGranted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={(next) => { if (!contract.isPending) onOpenChange(next); }}
      title={t.title}
      description={fill(t.description)}
      footer={(
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={contract.isPending}>{t.cancel}</Button>
          <Button type="button" onClick={() => void handleContract()} disabled={contract.isPending}>
            {contract.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            {fill(t.action)}
          </Button>
        </div>
      )}
    >
      <div className="space-y-4">
        <div className="rounded-xl border bg-muted/30 p-4">
          <p className="text-3xl font-bold tracking-tight">{price}<span className="text-base font-medium text-muted-foreground">{t.perMonth}</span></p>
          <ul className="mt-3 space-y-2 text-sm">
            {[t.benefit1, t.benefit2, t.benefit3].map((benefit) => (
              <li key={benefit} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600">
                  <Check className="h-3 w-3 text-white" aria-hidden />
                </span>
                {benefit}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">{t.proration}</p>
      </div>
    </ResponsiveModal>
  );
}
