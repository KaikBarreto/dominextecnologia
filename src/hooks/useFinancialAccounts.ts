import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getErrorMessage } from '@/utils/errorMessages';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { fetchAllPaginated } from '@/utils/supabasePagination';
import { useBankPermissions } from '@/hooks/useBankPermissions';
import { usePdvAuthorizedQueryScope } from '@/hooks/pdvReportCache';

export interface FinancialAccount {
  id: string;
  company_id: string;
  name: string;
  type: string;
  bank_name?: string | null;
  institution_code?: number | null;
  institution_name?: string | null;
  institution_ispb?: string | null;
  initial_balance: number;
  color: string;
  icon: string;
  is_active: boolean;
  sort_order: number;
  closing_day?: number | null;
  payment_due_days?: number | null;
  due_day?: number | null;
  credit_limit?: number | null;
  /**
   * A conta compõe o CAIXA OPERACIONAL no fluxo de caixa previsto.
   *
   * Conta de poupança/investimento deve ficar `false`: assim guardar dinheiro
   * nela aparece como SAÍDA do caixa, e resgatar aparece como ENTRADA, que é
   * o comportamento que o dono espera. Com `true` (o padrão), transferir entre
   * duas contas do caixa é neutro, como deve ser.
   *
   * ⚠️ Mutável e sem histórico: desmarcar hoje reclassifica transferências
   * passadas. É aceitável num relatório de PREVISÃO e proibido no DRE e no DFC
   * realizado, que são publicados ao cliente. Nunca importe esta flag lá.
   *
   * Cartão de crédito ignora a flag — não é caixa.
   */
  is_cash_account: boolean;
  created_at: string;
  updated_at: string;
}

export interface AccountInput {
  name: string;
  type: string;
  bank_name?: string;
  institution_code?: number | null;
  institution_name?: string | null;
  institution_ispb?: string | null;
  initial_balance?: number;
  color?: string;
  icon?: string;
  is_active?: boolean;
  sort_order?: number;
  closing_day?: number | null;
  payment_due_days?: number | null;
  due_day?: number | null;
  credit_limit?: number | null;
  is_cash_account?: boolean;
}

export interface TransferInput {
  from_account_id: string;
  to_account_id: string;
  amount: number;
  date: string;
  description?: string;
}

export function useFinancialAccounts() {
  const { toast } = useToast();
  const { user, profile, roles } = useAuth();
  const { canUseBankAccounts, canManageBankAccounts } = useBankPermissions();
  // Mesma leitura por cursor do useFinancial: filtro explícito de empresa para
  // o banco usar o índice (empresa, data, id). A RLS continua autorizando;
  // super admin mantém a leitura sem filtro.
  const keysetCompanyId = profile?.user_id === user?.id && !(roles ?? []).includes('super_admin')
    ? profile?.company_id ?? null
    : null;
  const queryClient = useQueryClient();
  const scope = usePdvAuthorizedQueryScope();
  const authorizationState = scope.ready ? 'ready' : 'pending';
  const accountsQueryKey = [
    'financial-accounts',
    ...scope.key,
    authorizationState,
    canManageBankAccounts ? 'manage' : 'use',
  ] as const;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['financial-accounts'] });
    void queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['account-balances'] });
    void queryClient.invalidateQueries({ queryKey: ['pdv-cofre-balance'] });
    void queryClient.invalidateQueries({ queryKey: ['pdv-cash-session-detail'] });
  };

  const accountsQuery = useQuery({
    queryKey: accountsQueryKey,
    enabled: scope.ready && canUseBankAccounts,
    gcTime: 0,
    queryFn: async () => {
      // Quem só USA contas recebe nome/id e metadados operacionais, mas o
      // saldo inicial nem trafega pelo navegador. Gerente recebe a linha
      // completa porque pode ver saldos e manter o cadastro.
      if (canManageBankAccounts) {
        const { data, error } = await supabase
          .from('financial_accounts')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('name', { ascending: true });
        if (error) throw error;
        return data as FinancialAccount[];
      }

      const { data, error } = await supabase.rpc('list_usable_financial_accounts');
      if (error) throw error;
      const safeAccounts = Array.isArray(data)
        ? data as unknown as Array<Omit<FinancialAccount, 'initial_balance'>>
        : [];
      return safeAccounts.map((account) => ({ ...account, initial_balance: 0 })) as FinancialAccount[];
    },
  });

  // Calculate balances based on transactions
  // Credit card (cartao) accounts are excluded from real cash balance;
  // their "balance" is the open bill amount (total of uncommitted card spend).
  const balancesQuery = useQuery({
    queryKey: ['account-balances', ...scope.key, authorizationState, canManageBankAccounts],
    enabled: scope.ready && canManageBankAccounts,
    gcTime: 0,
    queryFn: async () => {
      const { data: accounts, error: accErr } = await supabase
        .from('financial_accounts')
        .select('id, initial_balance, type');
      if (accErr) throw accErr;

      const txns = await fetchAllPaginated<{ account_id: string | null; transaction_type: string; amount: number; is_paid: boolean; credit_card_bill_date: string | null; cancelled_at: string | null }>(
        () => {
          const query = supabase
            .from('financial_transactions')
            // `id` e `transaction_date` são o cursor da paginação.
            .select('id, transaction_date, account_id, transaction_type, amount, is_paid, credit_card_bill_date, cancelled_at')
            .not('account_id', 'is', null);
          return keysetCompanyId ? query.eq('company_id', keysetCompanyId) : query;
        },
        1000,
        keysetCompanyId ? { keysetDateColumn: 'transaction_date' } : undefined,
      );

      const accountTypeMap: Record<string, string> = {};
      for (const acc of (accounts || [])) {
        accountTypeMap[acc.id] = acc.type;
      }

      // Real balances (only for caixa/banco)
      const balances: Record<string, number> = {};
      for (const acc of (accounts || [])) {
        if (acc.type !== 'cartao') {
          balances[acc.id] = Number(acc.initial_balance);
        }
      }

      // Open bill totals for credit cards (sum of saida transactions with credit_card_bill_date)
      const cardBillTotals: Record<string, number> = {};

      for (const t of (txns || [])) {
        if (!t.account_id) continue;
        if (t.cancelled_at) continue;
        const accountType = accountTypeMap[t.account_id];
        const amount = Number(t.amount);

        if (accountType === 'cartao') {
          // For cards, accumulate saida in bill total (entrada = payment/refund)
          if (t.transaction_type === 'saida') {
            cardBillTotals[t.account_id] = (cardBillTotals[t.account_id] || 0) + amount;
          } else {
            cardBillTotals[t.account_id] = (cardBillTotals[t.account_id] || 0) - amount;
          }
        } else {
          if (!t.is_paid) continue;
          if (t.transaction_type === 'entrada') {
            balances[t.account_id] = (balances[t.account_id] || 0) + amount;
          } else {
            balances[t.account_id] = (balances[t.account_id] || 0) - amount;
          }
        }
      }

      return { balances, cardBillTotals };
    },
  });

  const createAccount = useMutation({
    mutationFn: async (input: AccountInput) => {
      if (!canManageBankAccounts) throw new Error('Sem permissão para gerenciar contas bancárias.');
      if (!user) throw new Error('Usuário não autenticado');
      if (!profile) throw new Error('Aguarde o carregamento do perfil antes de criar a conta.');
      if (profile.is_active === false) throw new Error('Perfil inativo.');
      if (!profile.company_id) throw new Error('Empresa não encontrada');
      if (input.type === 'caixa') {
        throw new Error('O dinheiro em espécie é uma conta sistêmica única e não pode ser criado manualmente.');
      }
      const { data, error } = await supabase
        .from('financial_accounts')
        .insert({ ...input, company_id: profile.company_id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (createdAccount) => {
      // O INSERT já é o sucesso canônico. Atualize a lista visível imediatamente
      // e deixe relatórios/refetches secundários em segundo plano; assim o modal
      // não permanece em "Criando..." por causa da latência de uma nova leitura.
      queryClient.setQueryData<FinancialAccount[]>(accountsQueryKey, (current) => {
        const next = (current ?? []).filter((account) => account.id !== createdAccount.id);
        return [...next, createdAccount as FinancialAccount].sort(
          (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
            || String(a.name ?? '').localeCompare(String(b.name ?? '')),
        );
      });
      invalidateAll();
      toast({ title: 'Conta criada com sucesso!' });
    },
    onError: (e: Error) => { toast({ variant: 'destructive', title: 'Erro ao criar conta', description: getErrorMessage(e) }); },
  });

  const updateAccount = useMutation({
    mutationFn: async ({ id, ...input }: AccountInput & { id: string }) => {
      if (!canManageBankAccounts) throw new Error('Sem permissão para gerenciar contas bancárias.');
      if (!user) throw new Error('Usuário não autenticado');
      if (!profile) throw new Error('Aguarde o carregamento do perfil antes de atualizar a conta.');
      if (profile.is_active === false) throw new Error('Perfil inativo.');
      if (!profile.company_id) throw new Error('Empresa não encontrada');
      if (input.type === 'caixa') {
        throw new Error('A conta de dinheiro em espécie é sistêmica e não pode ser criada ou alterada manualmente.');
      }

      const { data: existingAccount, error: lookupError } = await supabase
        .from('financial_accounts')
        .select('id, type')
        .eq('id', id)
        .eq('company_id', profile.company_id)
        .single();
      if (lookupError) throw lookupError;
      if (existingAccount?.type === 'caixa') {
        throw new Error('A conta de dinheiro em espécie é sistêmica e não pode ser editada.');
      }

      const { data, error } = await supabase
        .from('financial_accounts')
        .update(input)
        .eq('id', id)
        .eq('company_id', profile.company_id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { invalidateAll(); toast({ title: 'Conta atualizada!' }); },
    onError: (e: Error) => { toast({ variant: 'destructive', title: 'Erro ao atualizar conta', description: getErrorMessage(e) }); },
  });

  const deleteAccount = useMutation({
    mutationFn: async (id: string) => {
      if (!canManageBankAccounts) throw new Error('Sem permissão para gerenciar contas bancárias.');
      if (!user) throw new Error('Usuário não autenticado');
      if (!profile) throw new Error('Aguarde o carregamento do perfil antes de excluir a conta.');
      if (profile.is_active === false) throw new Error('Perfil inativo.');
      if (!profile.company_id) throw new Error('Empresa não encontrada');

      const { data: existingAccount, error: lookupError } = await supabase
        .from('financial_accounts')
        .select('id, type')
        .eq('id', id)
        .eq('company_id', profile.company_id)
        .single();
      if (lookupError) throw lookupError;
      if (existingAccount?.type === 'caixa') {
        throw new Error('A conta de dinheiro em espécie é sistêmica e não pode ser excluída.');
      }

      // RLS barrando o delete não dá erro, só apaga zero linhas: conferir.
      assertRowsAffected(
        await supabase
          .from('financial_accounts')
          .delete({ count: 'exact' })
          .eq('id', id)
          .eq('company_id', profile.company_id),
        'delete',
      );
    },
    onSuccess: () => { invalidateAll(); toast({ title: 'Conta excluída!' }); },
    onError: (e: Error) => { toast({ variant: 'destructive', title: 'Erro ao excluir conta', description: getErrorMessage(e) }); },
  });

  // Transferência entre contas NÃO recebe `cost_center_id`, e isso é DECISÃO
  // DELIBERADA, não buraco esquecido (auditoria do braço de centro de custo,
  // dev-financeiro-rh, 17/09/2026): as duas pernas ficam fora do resultado
  // por `transfer_pair_id` (ver filtro em useFinancial.ts e FinanceOverview.tsx
  // — `!t.transfer_pair_id`) porque é movimento de BALANÇO (dinheiro trocando
  // de bolso dentro da mesma empresa), não RESULTADO. Carimbar um centro de
  // custo nelas faria a quebra "Por centro de custo" do DRE somar um gasto que
  // a obra/projeto nunca teve — o dinheiro nem saiu da empresa. Se um dia
  // precisar rastrear a QUAL centro pertence uma conta bancária dedicada
  // (não a transferência em si), a pergunta certa é outra: centro de custo
  // por conta, não por lançamento de transferência.
  const transfer = useMutation({
    mutationFn: async (input: TransferInput) => {
      if (!canManageBankAccounts) throw new Error('Sem permissão para gerenciar contas bancárias.');
      const pairId = crypto.randomUUID();
      const desc = input.description || 'Transferência entre contas';

      const { getCurrentUserCompanyId } = await import('@/hooks/useUserCompany');
      const company_id = await getCurrentUserCompanyId();
      const rows = [
        {
          transaction_type: 'saida' as const,
          description: desc,
          amount: input.amount,
          transaction_date: input.date,
          is_paid: true,
          paid_date: input.date,
          category: 'Transferência entre contas',
          account_id: input.from_account_id,
          transfer_pair_id: pairId,
          created_by: user?.id,
          company_id,
        },
        {
          transaction_type: 'entrada' as const,
          description: desc,
          amount: input.amount,
          transaction_date: input.date,
          is_paid: true,
          paid_date: input.date,
          category: 'Transferência entre contas',
          account_id: input.to_account_id,
          transfer_pair_id: pairId,
          created_by: user?.id,
          company_id,
        },
      ];

      const { error } = await supabase.from('financial_transactions').insert(rows as any);
      if (error) throw error;
    },
    onSuccess: () => { invalidateAll(); toast({ title: 'Transferência realizada!' }); },
    onError: (e: Error) => { toast({ variant: 'destructive', title: 'Erro na transferência', description: getErrorMessage(e) }); },
  });

  return {
    accounts: scope.ready && canUseBankAccounts ? accountsQuery.data ?? [] : [],
    balances: scope.ready && canManageBankAccounts ? balancesQuery.data?.balances ?? {} : {},
    cardBillTotals: scope.ready && canManageBankAccounts ? balancesQuery.data?.cardBillTotals ?? {} : {},
    isLoading: accountsQuery.isLoading,
    isError: accountsQuery.isError,
    error: accountsQuery.error ?? null,
    // Algumas telas só precisam do cadastro das contas. A visão geral, que
    // exibe valores, espera esta flag também para não mostrar R$ 0 provisório.
    isLoadingBalances: canManageBankAccounts && balancesQuery.isLoading,
    isErrorBalances: canManageBankAccounts && balancesQuery.isError,
    balancesError: balancesQuery.error ?? null,
    refetch: () => {
      if (scope.ready && canUseBankAccounts) void accountsQuery.refetch();
      if (scope.ready && canManageBankAccounts) void balancesQuery.refetch();
    },
    refetchBalances: async () => {
      if (!scope.ready || !canManageBankAccounts) return null;
      const result = await balancesQuery.refetch();
      return result.data ?? null;
    },
    canUseBankAccounts,
    canManageBankAccounts,
    createAccount,
    updateAccount,
    deleteAccount,
    transfer,
  };
}
