import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { ArrowDownCircle, ArrowUpCircle, Loader2 } from 'lucide-react';
import { useFinancial } from '@/hooks/useFinancial';
import { useFinancialAccounts, type FinancialAccount } from '@/hooks/useFinancialAccounts';
import { useToast } from '@/hooks/use-toast';
import { ADJUSTMENT_CATEGORY } from '@/lib/finance-constants';
import { cn } from '@/lib/utils';
import { MESSAGES } from '@/lib/i18n/messages';
import { readPastedCents } from '@/lib/money-paste-mask';
import { todayInTz } from '@/lib/timezone';
import { useLocaleFormatters } from '@/lib/format/hooks';

interface AdjustBalanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Conta cujo saldo será ajustado. Null fecha o dialog. */
  account: FinancialAccount | null;
}

/**
 * "Ajustar saldo" de uma conta/caixa: o usuário informa o saldo que a conta
 * DEVERIA ter e o sistema gera UMA transação de ajuste pela diferença (entrada
 * se faltou, saída se sobrou) na categoria reservada "Ajuste de saldo". Como o
 * saldo da conta deriva das transações, depois do lançamento ele passa a bater
 * o valor desejado. A transação de ajuste é excluída do DRE (conciliação, não
 * é receita/despesa real). Cartão não tem ajuste — só contas/caixa.
 */
export function AdjustBalanceDialog({ open, onOpenChange, account }: AdjustBalanceDialogProps) {
  const { balances, refetchBalances } = useFinancialAccounts();
  const { createTransaction } = useFinancial();
  const { toast } = useToast();
  const { locale, timezone, money, number } = useLocaleFormatters();
  const t = MESSAGES[locale].app.finance.adjustBalance;
  // Dinheiro físico não é "conta": o diálogo fala de dinheiro contado, não de
  // saldo em conta, para não ser confundido com conta bancária.
  const isCash = account?.type === 'caixa';

  // Saldo atual derivado das transações (fallback no saldo inicial).
  const currentBalance = account
    ? (balances[account.id] ?? Number(account.initial_balance ?? 0))
    : 0;

  // Novo saldo desejado, na moeda da empresa (não centavos).
  const [targetBalance, setTargetBalance] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // Trava de reentrância síncrona: duplo-clique não pode gerar dois ajustes.
  const submitGuard = useRef(false);

  // Ao abrir, pré-preenche o campo com o saldo atual (ponto de partida natural).
  useEffect(() => {
    if (open && account) {
      setTargetBalance(currentBalance);
      submitGuard.current = false;
      setSubmitting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account?.id]);

  // Máscara monetária: mesmo padrão do AccountFormDialog (dígitos → centavos).
  const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    setTargetBalance(parseInt(raw || '0', 10) / 100);
  };
  // Colar um valor pronto (ex. "4.550" de planilha) NÃO passa pela regra de
  // centavos comum: daria R$ 45,50 (100x menor). Ver `money-paste-mask.ts`.
  const handleCurrencyPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const cents = readPastedCents(e);
    if (cents != null) setTargetBalance(cents / 100);
  };

  const targetDisplay = targetBalance
    ? number(targetBalance, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';

  const delta = targetBalance - currentBalance;
  const isNeutral = Math.abs(delta) < 0.005;
  const isEntrada = delta > 0;

  const handleConfirm = async () => {
    if (!account) return;
    // Trava síncrona — cobre duplo-clique e qualquer redisparo antes do estado atualizar.
    if (submitGuard.current) return;

    submitGuard.current = true;
    setSubmitting(true);
    try {
      // A conta pode ter sido movimentada por outra tela ou usuário enquanto o
      // modal estava aberto. Releia a fonte canônica antes de calcular a
      // diferença para não lançar um ajuste em cima de saldo antigo.
      const fresh = await refetchBalances();
      const freshBalance = fresh?.balances[account.id]
        ?? balances[account.id]
        ?? Number(account.initial_balance ?? 0);
      const freshDelta = targetBalance - freshBalance;

      if (Math.abs(freshDelta) < 0.005) {
        toast({ title: t.toastNeutral, description: t.toastNeutralDesc });
        onOpenChange(false);
        return;
      }

      // Hoje no fuso DA EMPRESA, nunca em Brasília chumbado nem no fuso do
      // aparelho: `transaction_date`/`paid_date` decidem o mês do ajuste no
      // regime de Caixa. Empresa em Cuiabá (UTC-4) ajustando às 23h15 do dia 30
      // gravava dia 31 (já virou o dia em São Paulo) e o ajuste caía no mês
      // seguinte.
      const today = todayInTz(timezone);
      await createTransaction.mutateAsync({
        transaction_type: freshDelta > 0 ? 'entrada' : 'saida',
        amount: Math.abs(freshDelta),
        account_id: account.id,
        category: ADJUSTMENT_CATEGORY,
        description: ADJUSTMENT_CATEGORY,
        transaction_date: today,
        paid_date: today,
        is_paid: true,
      });
      // O createTransaction não bloqueia o modal esperando relatórios
      // secundários. Aqui o saldo é o dado essencial: confirme a leitura
      // canônica antes de encerrar para a tela não reaparecer com snapshot
      // anterior e induzir um segundo ajuste.
      await refetchBalances();
      toast({
        title: t.toastSuccess,
        description: (isCash ? t.toastSuccessDescCash : t.toastSuccessDesc).replace('{amount}', money(targetBalance)),
      });
      onOpenChange(false);
    } catch {
      // O hook createTransaction já exibe o toast de erro.
    } finally {
      setSubmitting(false);
      submitGuard.current = false;
    }
  };

  const footer = account ? (
    <div className="flex justify-end gap-3">
      <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
        {t.cancelLabel}
      </Button>
      <Button type="button" onClick={handleConfirm} disabled={submitting}>
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.confirmingLabel}
          </>
        ) : (
          t.confirmLabel
        )}
      </Button>
    </div>
  ) : undefined;

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={(v) => { if (!v && !submitting) onOpenChange(false); }}
      title={account ? `${t.titlePrefix} · ${account.name}` : t.titlePrefix}
      className="sm:max-w-[440px]"
      footer={footer}
    >
      {account && (
        <div className="space-y-4">
          {/* Saldo atual da conta */}
          <div className="rounded-lg border bg-muted/30 px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">{isCash ? t.currentBalanceLabelCash : t.currentBalanceLabel}</span>
            <span className={cn('shrink-0 text-base font-bold tabular-nums', currentBalance >= 0 ? 'text-success' : 'text-destructive')}>
              {money(currentBalance)}
            </span>
          </div>

          {/* Novo saldo desejado */}
          <div className="space-y-1.5">
            <Label>{isCash ? t.targetBalanceLabelCash : t.targetBalanceLabel}</Label>
            <Input
              placeholder={t.targetBalancePlaceholder}
              value={targetDisplay}
              onChange={handleCurrencyChange}
              onPaste={handleCurrencyPaste}
              inputMode="numeric"
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              {isCash ? t.targetBalanceHintCash : t.targetBalanceHint}
            </p>
          </div>

          {/* Preview do ajuste */}
          {isNeutral ? (
            <div className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground text-center">
              {t.neutralMessage}
            </div>
          ) : (
            <NoticeBanner
              variant={isEntrada ? 'success' : 'destructive'}
              icon={isEntrada ? ArrowUpCircle : ArrowDownCircle}
            >
              {t.adjustEntryPrefix}{' '}
              <span className="font-bold">
                {isEntrada ? '+' : '−'}{money(Math.abs(delta))}
              </span>{' '}
              ({isEntrada ? t.directionEntrada : t.directionSaida}).
            </NoticeBanner>
          )}

        </div>
      )}
    </ResponsiveModal>
  );
}
