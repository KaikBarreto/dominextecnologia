import { Building2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import type { FiscalConfigLabel } from '@/lib/fiscal/fiscalConfigLabel';

interface EmitenteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: FiscalConfigLabel | null;
  /** Linha extra (ex.: "NF-e · Série 1"). */
  detail?: string | null;
  onConfirm: () => void;
}

/** Confirmação antes de emitir quando a empresa tem mais de um CNPJ. */
export function EmitenteConfirmDialog({ open, onOpenChange, label, detail, onConfirm }: EmitenteConfirmDialogProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalConfigs.confirm;
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.title}</AlertDialogTitle>
          <AlertDialogDescription>{t.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {label && (
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <p className="break-words font-semibold">{label.short}</p>
              <p className="break-words text-sm text-muted-foreground">{label.full}</p>
              {detail && <p className="mt-1 text-sm">{detail}</p>}
            </div>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t.action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
