import { invalidatePdvCatalogCaches } from '@/hooks/pdvOperationalCache';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database, Json } from '@/integrations/supabase/types';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { getErrorMessage } from '@/utils/errorMessages';
import type { PdvPurchaseCashContext } from '@/components/pdv/caixa-v2/pdvPurchaseContext';
import { invalidatePdvReportCaches, usePdvAuthorizedQueryScope } from '@/hooks/pdvReportCache';

const CASH_PURCHASE_ERROR_MESSAGES: Record<string, string> = {
  PDV_CASH_PURCHASE_CONTEXT_REQUIRED: 'Volte ao Caixa e abra esta compra novamente.',
  PDV_CASH_PURCHASE_CONTEXT_MISMATCH: 'Esta compra pertence a outro caixa ou local de estoque.',
  PDV_CASH_PURCHASE_ITEMS_REQUIRED: 'Adicione ao menos um material para concluir a compra.',
  PDV_CASH_PURCHASE_ITEMS_LIMIT: 'Uma compra aceita no máximo 100 materiais.',
  PDV_CASH_PURCHASE_ITEMS_INVALID: 'Revise os materiais, as quantidades e os valores informados.',
  PDV_CASH_PURCHASE_ACCOUNT_MISMATCH: 'Pagamento em dinheiro deve usar a conta deste caixa.',
  PDV_CASH_PURCHASE_PAYMENT_MISMATCH: 'Escolha outra conta para pagamentos que não saem em dinheiro deste caixa.',
  PDV_CASH_PURCHASE_DATE_INVALID: 'Compra paga com o dinheiro do caixa deve usar a data de hoje.',
  PDV_CASH_CUSTODY_INSUFFICIENT: 'O caixa não possui dinheiro suficiente para esta compra.',
  PDV_CASH_PURCHASE_IN_PROGRESS: 'Esta compra ainda está sendo processada. Aguarde e tente novamente.',
  PDV_CASH_PURCHASE_CONTEXT_REUSED: 'Esta compra já foi registrada fora deste caixa.',
  PDV_CASH_PURCHASE_FINANCIAL_MISSING: 'Não foi possível concluir o lançamento financeiro. Nenhum dado foi salvo.',
  pdv_supplier_credit_insufficient: 'O saldo do fornecedor não cobre o valor aplicado nesta compra.',
  pdv_supplier_purchase_access_denied: 'Seu perfil ou o contexto financeiro não permite registrar esta compra.',
  pdv_supplier_credit_amount_invalid: 'Revise o valor do saldo aplicado nesta compra.',
  pdv_supplier_payment_invalid: 'Revise a forma, a conta e a data do pagamento complementar.',
  pdv_supplier_payment_total_invalid: 'Confira os pagamentos e o total desta compra.',
  pdv_supplier_payment_immutable: 'O pagamento faz parte do histórico da compra. Registre uma compensação.',
  pdv_supplier_credit_in_progress: 'Esta compra ainda está sendo processada. Aguarde e tente novamente.',
  pdv_supplier_credit_supplier_invalid: 'O fornecedor não está disponível nesta empresa.',
  pdv_supplier_credit_financial_missing: 'Não foi possível concluir o financeiro desta compra. Nenhum dado foi salvo.',
};

export function getDirectMaterialPurchaseErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const message = 'message' in error && typeof error.message === 'string' ? error.message : '';
    const details = 'details' in error && typeof error.details === 'string' ? error.details : '';
    const hint = 'hint' in error && typeof error.hint === 'string' ? error.hint : '';
    const diagnostic = `${message} ${details} ${hint}`;
    if (diagnostic.includes('inbound_nfe_inventory_already_imported')) {
      return 'Esta nota já gerou uma entrada no estoque. O saldo não foi alterado novamente.';
    }
    if (diagnostic.includes('inbound_nfe_financial_already_linked')) {
      return 'Esta nota já possui um lançamento financeiro. Use a entrada avulsa se ainda precisar movimentar o estoque.';
    }
    if (diagnostic.includes('inbound_nfe_invalid_fiscal_data')) {
      return 'O XML possui NCM, CEST, GTIN ou origem inválidos. Revise o arquivo antes de importar.';
    }
    if (diagnostic.includes('inbound_nfe_financial_total_invalid')) {
      return 'O total informado não corresponde ao valor oficial da NF-e. Reabra a nota e tente novamente.';
    }
    if (diagnostic.includes('inbound_nfe_financial_total_not_applied')
        || diagnostic.includes('inbound_nfe_financial_missing')) {
      return 'Não foi possível reconciliar o valor financeiro da NF-e. Nenhuma entrada foi concluída.';
    }
    const code = Object.keys(CASH_PURCHASE_ERROR_MESSAGES).find((candidate) => diagnostic.includes(candidate));
    if (code) return CASH_PURCHASE_ERROR_MESSAGES[code];
  }
  return getErrorMessage(error);
}

export interface DirectMaterialPurchaseItemInput {
  inventory_id: string;
  quantity: number;
  unit_price: number;
  fiscal_ncm?: string | null;
  fiscal_cest?: string | null;
  fiscal_gtin?: string | null;
  fiscal_origin?: string | null;
}

export interface DirectMaterialPurchaseInput {
  clientRequestId: string;
  stockId: string;
  supplierId: string;
  items: DirectMaterialPurchaseItemInput[];
  purchaseDate: string;
  accountId: string;
  categoryId: string;
  isPaid: boolean;
  paidDate?: string | null;
  dueDate?: string | null;
  paymentMethod?: string | null;
  description?: string | null;
  notes?: string | null;
  cashContext?: PdvPurchaseCashContext | null;
  supplierCreditAmount?: number;
  /** NF-e recebida que originou o fluxo; ativa a trava transacional anti-duplicidade. */
  inboundNfeId?: string | null;
  /** Total oficial vNF. Aceito somente no fluxo vinculado a uma NF-e recebida. */
  financialTotal?: number | null;
}

export function assertDirectPurchaseCashContext(input: DirectMaterialPurchaseInput): void {
  if (input.isPaid && input.paymentMethod === 'dinheiro' && !input.cashContext) {
    throw new Error('Para registrar pagamento em dinheiro, abra o caixa antes de salvar a pesagem avulsa.');
  }
}

type GenericRpcResult = { data: unknown; error: unknown | null };
type GenericRpc = (name: string, args: Record<string, unknown>) => Promise<GenericRpcResult>;
const callRpc = supabase.rpc.bind(supabase) as unknown as GenericRpc;

export interface ConfirmedPdvPurchaseCashContext extends PdvPurchaseCashContext {
  terminalName: string;
  cashAccountId: string;
  cashAccountName: string;
  openedAt: string;
}

type DirectPurchaseRpcArgs =
  Database['public']['Functions']['registrar_compra_material_direta']['Args'];

function requiredText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export async function fetchPdvPurchaseCashContext(
  context: PdvPurchaseCashContext,
): Promise<ConfirmedPdvPurchaseCashContext> {
  const { data, error } = await supabase.rpc('pdv_get_purchase_cash_context_v2', {
    p_cash_session_id: context.sessionId,
    p_terminal_id: context.terminalId,
    p_stock_id: context.stockId,
  });
  if (error) throw error;
  const row = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  const confirmed = {
    sessionId: requiredText(row.session_id),
    terminalId: requiredText(row.terminal_id),
    stockId: requiredText(row.stock_id),
    terminalName: requiredText(row.terminal_name),
    cashAccountId: requiredText(row.cash_account_id),
    cashAccountName: requiredText(row.cash_account_name),
    openedAt: requiredText(row.opened_at),
  };
  if (!confirmed.sessionId || !confirmed.terminalId || !confirmed.stockId
      || !confirmed.terminalName || !confirmed.cashAccountId || !confirmed.openedAt
      || confirmed.sessionId !== context.sessionId
      || confirmed.terminalId !== context.terminalId
      || confirmed.stockId !== context.stockId) {
    throw new Error('O contexto do caixa não pôde ser confirmado.');
  }
  return { ...confirmed, cashAccountName: confirmed.cashAccountName ?? 'Conta do caixa' };
}

export function usePdvPurchaseCashContext(context: PdvPurchaseCashContext | null) {
  const scope = usePdvAuthorizedQueryScope();
  return useQuery({
    queryKey: ['pdv-cash-purchase-context', ...scope.key, context?.sessionId, context?.terminalId, context?.stockId],
    enabled: scope.ready && context != null,
    queryFn: () => fetchPdvPurchaseCashContext(context as PdvPurchaseCashContext),
    retry: false,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    gcTime: 0,
  });
}

export function useDirectMaterialPurchase() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.inventory.directPurchase;

  const registerPurchase = useMutation({
    mutationFn: async (input: DirectMaterialPurchaseInput) => {
      assertDirectPurchaseCashContext(input);
      const credit = input.supplierCreditAmount ?? 0;
      if (!Number.isFinite(credit) || credit < 0 || (credit > 0 && !input.isPaid)) {
        throw new Error('Revise o saldo aplicado e o pagamento desta compra.');
      }
      const args: DirectPurchaseRpcArgs = {
        p_client_request_id: input.clientRequestId,
        p_stock_id: input.stockId,
        p_supplier_id: input.supplierId,
        p_items: input.items as unknown as Json,
        p_purchase_date: input.purchaseDate,
        p_account_id: input.accountId,
        p_category_id: input.categoryId,
        p_is_paid: input.isPaid,
        p_paid_date: input.isPaid ? (input.paidDate ?? null) : null,
        p_due_date: input.isPaid ? null : (input.dueDate ?? null),
        p_payment_method: input.paymentMethod ?? null,
        p_description: input.description ?? null,
        p_notes: input.notes ?? null,
      };
      const result = input.inboundNfeId
        ? await callRpc('registrar_compra_material_direta_from_inbound_nfe', {
            p_inbound_nfe_id: input.inboundNfeId,
            p_financial_total: input.financialTotal,
            ...args,
          })
        : (input.supplierCreditAmount ?? 0) > 0
        ? await callRpc('pdv_register_direct_purchase_mixed_v4', {
            p_cash_session_id: input.cashContext?.sessionId ?? null,
            p_terminal_id: input.cashContext?.terminalId ?? null,
            p_client_request_id: input.clientRequestId, p_stock_id: input.stockId,
            p_supplier_id: input.supplierId, p_items: input.items as unknown as Json,
            p_purchase_date: input.purchaseDate, p_account_id: input.accountId,
            p_category_id: input.categoryId, p_supplier_credit_amount: input.supplierCreditAmount,
            p_payment_method: input.paymentMethod ?? null, p_paid_date: input.paidDate ?? null,
            p_description: input.description ?? null, p_notes: input.notes ?? null,
          })
        : input.paymentMethod === 'saldo_fornecedor'
        ? await callRpc('pdv_register_direct_purchase_supplier_credit_v3', {
            p_cash_session_id: input.cashContext?.sessionId ?? null,
            p_terminal_id: input.cashContext?.terminalId ?? null,
            p_client_request_id: input.clientRequestId,
            p_stock_id: input.stockId,
            p_supplier_id: input.supplierId,
            p_items: input.items as unknown as Json,
            p_purchase_date: input.purchaseDate,
            p_account_id: input.accountId,
            p_category_id: input.categoryId,
            p_description: input.description ?? null,
            p_notes: input.notes ?? null,
          })
        : input.cashContext
        ? await supabase.rpc('pdv_registrar_compra_material_direta_v2', {
            p_cash_session_id: input.cashContext.sessionId,
            p_terminal_id: input.cashContext.terminalId,
            ...args,
          })
        : await supabase.rpc('registrar_compra_material_direta', args);
      const { data, error } = result;
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compras'] });
      queryClient.invalidateQueries({ queryKey: ['compra-ordens'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-stock-levels'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
      queryClient.invalidateQueries({ queryKey: ['low-stock'] });
      queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['financial-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['pdv-cofre-balance'] });
      queryClient.invalidateQueries({ queryKey: ['pdv-cash-session-detail'] });
      queryClient.invalidateQueries({ queryKey: ['pdv-cash-sessions-v2'] });
      queryClient.invalidateQueries({ queryKey: ['pdv-cash-purchase-context'] });
      queryClient.invalidateQueries({ queryKey: ['pdv-supplier-credit'] });
      queryClient.invalidateQueries({ queryKey: ['party-account-v2'] });
      queryClient.invalidateQueries({ queryKey: ['inbound-nfe'] });
      // Invalidação imediata; refetch de relatório não deve segurar a confirmação da compra.
      void Promise.allSettled([invalidatePdvReportCaches(queryClient), invalidatePdvCatalogCaches(queryClient)]);
      toast({ title: t.successTitle, description: t.successDescription });
    },
    onError: (error) => {
      toast({
        title: t.errorTitle,
        description: getDirectMaterialPurchaseErrorMessage(error),
        variant: 'destructive',
      });
    },
  });

  return { registerPurchase };
}
