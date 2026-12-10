import { useState } from 'react';
import { Building2, MoreHorizontal, Plus, Power, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { cn } from '@/lib/utils';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatBRL } from '@/utils/currency';
import { fiscalConfigLabel } from '@/lib/fiscal/fiscalConfigLabel';
import { useFiscalConfigs, type FiscalConfigOption } from '@/hooks/useFiscalConfigs';
import { EmitenteSelect } from './EmitenteSelect';
import { AddFiscalConfigDialog } from './AddFiscalConfigDialog';
import { FiscalConfigLimitDialog } from './FiscalConfigLimitDialog';

interface FiscalConfigSwitcherProps {
  selectedId: string | null;
  onSelect: (fiscalConfigId: string) => void;
  /** CNPJ recém-criado: a tela troca para ele e abre a seção Empresa. */
  onCreated: (fiscalConfigId: string) => void;
}

function configReady(config: FiscalConfigOption): boolean {
  if (!config.ativo || !config.has_certificate || !config.certificate_expires_at) return false;
  const expires = new Date(config.certificate_expires_at).getTime();
  return Number.isFinite(expires) && expires > Date.now();
}

/**
 * Cabeçalho da tela de Configurações fiscais: qual CNPJ está sendo editado,
 * uso dos espaços (2 inclusos + adicionais) e as ações de adicionar,
 * desativar, reativar e excluir. Toda regra de limite/permissão é do banco.
 */
export function FiscalConfigSwitcher({ selectedId, onSelect, onCreated }: FiscalConfigSwitcherProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalConfigs.manager;
  const { configs, slots, isLoading, setActive, deleteConfig } = useFiscalConfigs();
  const [addOpen, setAddOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [confirm, setConfirm] = useState<'deactivate' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);

  if (isLoading || configs.length === 0) return null;

  const selected = configs.find((c) => c.id === selectedId) ?? configs.find((c) => c.is_default) ?? configs[0];
  const label = fiscalConfigLabel(selected);
  const isFull = !!slots && slots.active >= slots.limit;
  const price = `R$ ${formatBRL(slots?.extraPrice ?? 100)}`;

  const handleAdd = () => {
    if (isFull) setLimitOpen(true);
    else setAddOpen(true);
  };

  const runAction = async (action: 'deactivate' | 'activate' | 'delete') => {
    setBusy(true);
    try {
      if (action === 'delete') {
        await deleteConfig(selected.id);
        toast.success(t.deleted);
        const principal = configs.find((c) => c.is_default);
        if (principal) onSelect(principal.id);
      } else {
        await setActive({ id: selected.id, ativo: action === 'activate' });
        toast.success(action === 'activate' ? t.activated : t.deactivated);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/Limite de configura/i.test(message)) setLimitOpen(true);
      else toast.error(message);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const ready = configReady(selected);

  return (
    <section className="space-y-3 rounded-lg border border-border p-3" aria-label={t.title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t.title}</p>
            <p className="text-xs text-muted-foreground">{t.description}</p>
          </div>
        </div>
        {slots && (
          <span
            className={cn(
              'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold text-white',
              isFull ? 'bg-amber-600' : 'bg-slate-700',
            )}
          >
            {t.usage.replace('{active}', String(slots.active)).replace('{limit}', String(slots.limit))}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <span className="shrink-0 text-xs font-medium text-muted-foreground">{t.editing}</span>
        <div className="min-w-0 flex-1">
          {configs.length > 1 ? (
            <EmitenteSelect options={configs} value={selected.id} onChange={onSelect} includeInactive ariaLabel={t.editing} />
          ) : (
            <div className="flex min-h-10 items-center rounded-md border px-3 py-1.5 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{label.short}</span>
                {label.cnpj && <span className="block truncate text-xs text-muted-foreground">CNPJ {label.cnpj}</span>}
              </span>
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs font-semibold text-white',
              !selected.ativo ? 'bg-slate-600' : ready ? 'bg-emerald-600' : 'bg-amber-600',
            )}
          >
            {!selected.ativo ? t.inactiveBadge : ready ? t.ready : t.pending}
          </span>
          {!selected.is_default && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon" className="h-9 w-9" aria-label={t.manage} disabled={busy}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {selected.ativo ? (
                  <DropdownMenuItem onSelect={() => setConfirm('deactivate')}>
                    <Power className="mr-2 h-4 w-4" />{t.deactivate}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => void runAction('activate')}>
                    <Power className="mr-2 h-4 w-4" />{t.activate}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="text-destructive focus:bg-destructive focus:text-destructive-foreground" onSelect={() => setConfirm('delete')}>
                  <Trash2 className="mr-2 h-4 w-4" />{t.delete}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button type="button" size="sm" className="h-9" onClick={handleAdd}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t.add}
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {selected.is_default ? `${t.principalHint} ` : ''}
        {slots ? `${t.included.replace('{included}', String(slots.included))} · ${t.extraPrice.replace('{price}', price)}` : ''}
      </p>

      <AddFiscalConfigDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onCreated={onCreated}
        onLimitReached={() => setLimitOpen(true)}
      />
      <FiscalConfigLimitDialog
        open={limitOpen}
        onOpenChange={setLimitOpen}
        slots={slots}
        onGranted={() => setAddOpen(true)}
      />
      <AlertDialog open={!!confirm} onOpenChange={(open) => { if (!open && !busy) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === 'delete' ? t.deleteConfirmTitle : t.deactivateConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {label.full}. {confirm === 'delete' ? t.deleteConfirmBody : t.deactivateConfirmBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className={confirm === 'delete' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : undefined}
              disabled={busy}
              onClick={(event) => { event.preventDefault(); void runAction(confirm === 'delete' ? 'delete' : 'deactivate'); }}
            >
              {confirm === 'delete' ? t.delete : t.deactivate}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
