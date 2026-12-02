import { ArrowRight, LockKeyhole, RefreshCw, Vault } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { Skeleton } from '@/components/ui/skeleton';
import { usePdvCashAccountSettings } from '@/hooks/usePdvCashAccountSettings';

export function PdvCashAccountSettings() {
  const settings = usePdvCashAccountSettings();

  return (
    <section id="conta-do-dinheiro" className="scroll-mt-24 border-b pb-8" aria-labelledby="pdv-cash-account-title">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-lg bg-emerald-600 p-2 text-white"><Vault className="h-5 w-5" /></div>
        <div>
          <h2 id="pdv-cash-account-title" className="text-lg font-semibold">Dinheiro físico da empresa</h2>
          <p className="text-sm text-muted-foreground">Uma conta única reúne todo o dinheiro em espécie, inclusive o usado nos caixas do PDV.</p>
        </div>
      </div>

      {settings.isLoading ? <Skeleton className="h-28 w-full max-w-xl" /> : null}
      {settings.isError ? (
        <div className="max-w-xl rounded-lg border bg-background px-4 py-6 text-center">
          <p className="font-semibold text-destructive">Não foi possível carregar a conta de dinheiro físico</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => void settings.refetch()}><RefreshCw className="h-4 w-4" /> Tentar novamente</Button>
        </div>
      ) : null}

      {!settings.isLoading && !settings.isError && !settings.selectedAccount ? (
        <NoticeBanner variant="warning" title="Conta sistêmica indisponível">
          Não foi possível localizar a conta de dinheiro físico desta empresa. Tente novamente e, se o problema continuar, fale com o suporte.
        </NoticeBanner>
      ) : null}

      {!settings.isLoading && !settings.isError && settings.selectedAccount ? (
        <div className="max-w-xl space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-lg border bg-background p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Conta sistêmica</p>
              <p className="mt-1 truncate font-semibold">{settings.selectedAccount.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">Fixa para toda a empresa e protegida contra alteração ou exclusão.</p>
            </div>
            <div className="rounded-full bg-muted p-2 text-muted-foreground" aria-label="Conta protegida"><LockKeyhole className="h-4 w-4" /></div>
          </div>

          <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
            <span><strong className="text-foreground">1.</strong> O saldo total fica nesta conta.</span>
            <ArrowRight className="hidden h-4 w-4 sm:block" />
            <span><strong className="text-foreground">2.</strong> Ao abrir, uma parte fica separada no caixa.</span>
            <ArrowRight className="hidden h-4 w-4 sm:block" />
            <span><strong className="text-foreground">3.</strong> Ao fechar, volta a ficar livre.</span>
          </div>

          <p className="text-xs text-muted-foreground">O saldo livre e os valores separados nos caixas continuam pertencendo à mesma conta de dinheiro físico.</p>
        </div>
      ) : null}
    </section>
  );
}
