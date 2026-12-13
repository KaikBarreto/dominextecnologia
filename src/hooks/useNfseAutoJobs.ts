import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUserCompany } from '@/hooks/useUserCompany';
import { dateInTz, todayInTz } from '@/lib/timezone';
import {
  classifyNfseAutoReadiness,
  nfseReadinessMonthStart,
  type ContractNfseAutoReadiness,
  type NfseAutoReadinessContract,
  type NfseAutoReadinessSubscription,
  type NfseAutoReadinessTransaction,
  type NfseAutoTriggerMode,
} from '@/lib/nfse-auto-readiness';

/**
 * Fronteira do Supabase pra fila de NFS-e automática (`nfse_auto_jobs`),
 * Onda 3 — tela "Emissões automáticas" em Fiscal.
 *
 * LEITURA: SELECT direto na tabela. RLS (migration 20261016140000) já filtra
 * por `company_id` da empresa do usuário (ou super_admin) + entitlement de
 * assinatura; o `.eq('company_id', ...)` aqui é só UX, não segurança.
 *
 * ESCRITA: NUNCA insert/update direto nesta tabela — authenticated não tem
 * policy nenhuma de escrita (de propósito, ver comentário da migration). A
 * ÚNICA ação do usuário é a RPC `nfse_auto_enfileirar`, que:
 *   - é o "tentar de novo" pra falhou/cancelada/bloqueada_* (reabre o job);
 *   - é o "emitir mesmo assim" da R7.5 pra aguardando_decisao (competência
 *     encerrada, decisão humana explícita).
 * A RPC já valida sessão, permissão (a mesma de emitir nota à mão) e posse
 * por dentro, e já devolve a mensagem de erro pronta em PT-BR leigo — o
 * chamador NUNCA reescreve essa mensagem por cima (ver `useNfseAutoRetryError`
 * neste arquivo).
 */

/** Os 9 status possíveis de um job (CHECK `nfse_auto_jobs_status_check`). */
export type NfseAutoJobStatus =
  | 'pendente'
  | 'processando'
  | 'emitida'
  | 'falhou'
  | 'cancelada'
  | 'bloqueada_assinatura'
  | 'bloqueada_modulo'
  | 'bloqueada_cota'
  | 'aguardando_decisao'
  | string;

/**
 * Linha "achatada" pra tela: o job + os três dados que ele precisa mostrar
 * (cliente, contrato, parcela) via embedding do PostgREST. O embedding sai
 * aninhado (`contracts.customers.*`); achatamos aqui pra quem consome não
 * precisar navegar objeto por objeto em todo lugar.
 */
export interface NfseAutoJobRow {
  id: string;
  company_id: string;
  contract_id: string;
  financial_transaction_id: string;
  competencia: string;
  trigger_reason: string;
  status: NfseAutoJobStatus;
  attempts: number;
  /** Motivo em PT-BR leigo, gravado pelo runner (R7.5/R7 do plano). */
  last_error: string | null;
  nfse_emission_id: string | null;
  scheduled_for: string;
  created_at: string;
  updated_at: string;
  contract_name: string | null;
  customer_name: string | null;
  customer_company_name: string | null;
  transaction_amount: number | null;
  transaction_due_date: string | null;
  transaction_date: string | null;
  transaction_description: string | null;
}

/** Shape bruto que volta do PostgREST com os embeddings (antes de achatar). */
interface RawNfseAutoJobRow {
  id: string;
  company_id: string;
  contract_id: string;
  financial_transaction_id: string;
  competencia: string;
  trigger_reason: string;
  status: string;
  attempts: number;
  last_error: string | null;
  nfse_emission_id: string | null;
  scheduled_for: string;
  created_at: string;
  updated_at: string;
  contracts: {
    name: string | null;
    customers: { name: string | null; company_name: string | null } | null;
  } | null;
  financial_transactions: {
    amount: number | null;
    due_date: string | null;
    transaction_date: string | null;
    description: string | null;
  } | null;
}

function flattenRow(row: RawNfseAutoJobRow): NfseAutoJobRow {
  return {
    id: row.id,
    company_id: row.company_id,
    contract_id: row.contract_id,
    financial_transaction_id: row.financial_transaction_id,
    competencia: row.competencia,
    trigger_reason: row.trigger_reason,
    status: row.status,
    attempts: row.attempts,
    last_error: row.last_error,
    nfse_emission_id: row.nfse_emission_id,
    scheduled_for: row.scheduled_for,
    created_at: row.created_at,
    updated_at: row.updated_at,
    contract_name: row.contracts?.name ?? null,
    customer_name: row.contracts?.customers?.name ?? null,
    customer_company_name: row.contracts?.customers?.company_name ?? null,
    transaction_amount: row.financial_transactions?.amount ?? null,
    transaction_due_date: row.financial_transactions?.due_date ?? null,
    transaction_date: row.financial_transactions?.transaction_date ?? null,
    transaction_description: row.financial_transactions?.description ?? null,
  };
}

export function useNfseAutoJobs() {
  const { companyId } = useUserCompany();
  const queryClient = useQueryClient();
  const listKey = ['nfse-auto-jobs', companyId];

  const jobsQuery = useQuery({
    queryKey: listKey,
    enabled: !!companyId,
    queryFn: async (): Promise<NfseAutoJobRow[]> => {
      const { data, error } = await supabase
        .from('nfse_auto_jobs')
        .select(`
          id, company_id, contract_id, financial_transaction_id, competencia,
          trigger_reason, status, attempts, last_error, nfse_emission_id,
          scheduled_for, created_at, updated_at,
          contracts ( name, customers ( name, company_name ) ),
          financial_transactions ( amount, due_date, transaction_date, description )
        `)
        .eq('company_id', companyId!)
        .order('scheduled_for', { ascending: false });
      if (error) throw error;
      return (data as unknown as RawNfseAutoJobRow[] ?? []).map(flattenRow);
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: listKey });

  /**
   * "Tentar de novo" / "Emitir mesmo assim": a ÚNICA escrita que esta tela
   * faz, sempre via RPC. `motivo` vai pro rastro (`reenfileirado_motivo`).
   */
  const retryMutation = useMutation({
    mutationFn: async ({
      financialTransactionId,
      motivo,
    }: {
      financialTransactionId: string;
      motivo?: string;
    }): Promise<string> => {
      const { data, error } = await supabase.rpc('nfse_auto_enfileirar', {
        p_financial_transaction_id: financialTransactionId,
        p_motivo: motivo && motivo.trim() ? motivo.trim() : 'Reenfileirado manualmente pela tela de pendências.',
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => invalidate(),
  });

  return {
    jobs: jobsQuery.data ?? [],
    isLoading: jobsQuery.isLoading,
    isError: jobsQuery.isError,
    refetch: jobsQuery.refetch,
    invalidate,

    retry: retryMutation.mutateAsync,
    isRetrying: retryMutation.isPending,
  };
}

/**
 * Mostra a configuração incompleta ANTES de existir um job na fila.
 *
 * Sem isto, um contrato com automação ligada e zero parcelas parece saudável:
 * o produtor não tem o que enfileirar e, portanto, a aba fica vazia sem dizer
 * que falta o valor da nota.
 */
/** Fuso que o servidor usa para decidir "hoje" e o dia em que a automação ligou. */
const NFSE_AUTO_SERVER_TZ = 'America/Sao_Paulo';
/** Mesmos status que o servidor trata como "esta parcela já tem nota". */
const NFSE_LIVE_STATUSES = [
  'pendente', 'confirmacao_pendente', 'processando', 'autorizada', 'falhou', 'cancelamento_pendente', 'cancelada',
];
const INVOICED_LOOKUP_BATCH = 150;

interface NfseAutoReadinessResult {
  readiness: ContractNfseAutoReadiness[];
  invoicedTransactionIds: string[];
}

export function useNfseAutoReadiness(timezone: string | null | undefined) {
  const { companyId } = useUserCompany();
  const today = todayInTz(timezone);
  const monthStart = nfseReadinessMonthStart(today);

  const readinessQuery = useQuery({
    queryKey: ['nfse-auto-readiness', companyId, monthStart],
    enabled: !!companyId,
    queryFn: async (): Promise<NfseAutoReadinessResult> => {
      const { data: contracts, error: contractsError } = await supabase
        .from('contracts')
        .select('id, name, nfse_auto_trigger, nfse_auto_day, nfse_auto_enabled_at')
        .eq('company_id', companyId!)
        .eq('nfse_auto_enabled', true)
        .order('name', { ascending: true });

      if (contractsError) throw contractsError;
      const contractRows = (contracts ?? []) as unknown as Array<NfseAutoReadinessContract & {
        nfse_auto_trigger: string | null;
        nfse_auto_day: number | null;
        nfse_auto_enabled_at: string | null;
      }>;
      const enabledContracts: NfseAutoReadinessContract[] = contractRows.map(({ id, name }) => ({ id, name }));
      if (enabledContracts.length === 0) return { readiness: [], invoicedTransactionIds: [] };
      // Regra de cada contrato, lida do jeito que o servidor lê: o dia em que a
      // automação ligou é contado no fuso de Brasília, igual à fila.
      const ruleByContract = new Map(contractRows.map((row) => [row.id, {
        trigger: (row.nfse_auto_trigger === 'vencimento' || row.nfse_auto_trigger === 'pagamento'
          ? row.nfse_auto_trigger
          : 'dia_fixo') as NfseAutoTriggerMode,
        day: row.nfse_auto_day ?? null,
        activationDate: row.nfse_auto_enabled_at ? dateInTz(row.nfse_auto_enabled_at, NFSE_AUTO_SERVER_TZ) : today,
      }]));

      const contractIds = enabledContracts.map((contract) => contract.id);
      const installmentFields = 'id, contract_id, tenant_charge_id, transaction_type, amount, due_date, transaction_date, cancelled_at, parent_transaction_id, category, is_paid';

      // Duas leituras mantêm o fallback `due_date || transaction_date` sem
      // baixar o histórico financeiro inteiro de cada contrato.
      const [withDueDate, withoutDueDate, subscriptions] = await Promise.all([
        supabase
          .from('financial_transactions')
          .select(installmentFields)
          .eq('company_id', companyId!)
          .in('contract_id', contractIds)
          .eq('transaction_type', 'entrada')
          .is('cancelled_at', null)
          .is('parent_transaction_id', null)
          .gt('amount', 0)
          .gte('due_date', monthStart),
        supabase
          .from('financial_transactions')
          .select(installmentFields)
          .eq('company_id', companyId!)
          .in('contract_id', contractIds)
          .eq('transaction_type', 'entrada')
          .is('cancelled_at', null)
          .is('parent_transaction_id', null)
          .is('due_date', null)
          .gt('amount', 0)
          .gte('transaction_date', monthStart),
        supabase
          .from('tenant_subscriptions')
          .select('id, source_id, status, next_due_date, value')
          .eq('company_id', companyId!)
          .eq('source_type', 'contract')
          .in('source_id', contractIds)
          .is('deleted_at', null)
          .neq('status', 'cancelled'),
      ]);

      if (withDueDate.error) throw withDueDate.error;
      if (withoutDueDate.error) throw withoutDueDate.error;
      if (subscriptions.error) throw subscriptions.error;

      const subscriptionRows = (subscriptions.data ?? []) as NfseAutoReadinessSubscription[];
      const subscriptionIds = subscriptionRows
        .map((subscription) => subscription.id)
        .filter((id): id is string => !!id);
      const failedSubscriptionIds = new Set<string>();

      if (subscriptionIds.length > 0) {
        const { data: failedCharges, error: failedChargesError } = await supabase
          .from('tenant_charges')
          .select('subscription_id')
          .eq('company_id', companyId!)
          .in('subscription_id', subscriptionIds)
          .in('finance_sync_status', ['conflict', 'error'])
          .neq('status', 'DELETED');

        if (failedChargesError) throw failedChargesError;
        (failedCharges ?? []).forEach((charge) => {
          if (charge.subscription_id) failedSubscriptionIds.add(charge.subscription_id);
        });
      }

      const transactions = [
        ...(withDueDate.data ?? []),
        ...(withoutDueDate.data ?? []),
      ] as unknown as NfseAutoReadinessTransaction[];

      // Parcelas que já têm nota (da automação ou emitida à mão e vinculada):
      // elas nunca são "a próxima nota". Em lotes, para a URL não estourar.
      const transactionIds = transactions.map((transaction) => transaction.id).filter((id): id is string => !!id);
      const invoicedTransactionIds = new Set<string>();
      for (let i = 0; i < transactionIds.length; i += INVOICED_LOOKUP_BATCH) {
        const { data: invoiced, error: invoicedError } = await supabase
          .from('nfse_emissions')
          .select('financial_transaction_id')
          .eq('company_id', companyId!)
          .in('financial_transaction_id', transactionIds.slice(i, i + INVOICED_LOOKUP_BATCH))
          .in('status', NFSE_LIVE_STATUSES);
        if (invoicedError) throw invoicedError;
        (invoiced ?? []).forEach((row) => {
          if (row.financial_transaction_id) invoicedTransactionIds.add(row.financial_transaction_id);
        });
      }

      const readiness = classifyNfseAutoReadiness(
        enabledContracts,
        transactions,
        subscriptionRows.map((subscription) => ({
          ...subscription,
          hasFinanceSyncError: !!subscription.id && failedSubscriptionIds.has(subscription.id),
        })),
        today,
        (contract) => ({ rule: ruleByContract.get(contract.id) ?? null, invoicedTransactionIds }),
      );
      return { readiness, invoicedTransactionIds: [...invoicedTransactionIds] };
    },
  });

  const invoicedTransactionIds = useMemo(
    () => new Set(readinessQuery.data?.invoicedTransactionIds ?? []),
    [readinessQuery.data],
  );

  return {
    readiness: readinessQuery.data?.readiness ?? [],
    /** Parcelas (de contratos com a automação ligada) que já têm nota fiscal. */
    invoicedTransactionIds,
    isLoading: readinessQuery.isLoading,
    isError: readinessQuery.isError,
    refetch: readinessQuery.refetch,
  };
}

/**
 * Extrai a mensagem de erro de uma chamada a `nfse_auto_enfileirar` SEM
 * reescrever o texto: a RPC já devolve a frase pronta em PT-BR leigo (gates de
 * sessão/permissão/posse/elegibilidade, todos com `RAISE EXCEPTION` com texto
 * final). `getErrorMessage` (utils/errorMessages) não serve aqui: ele troca
 * `code='42501'` (insufficient_privilege, usado pelos gates de sessão/
 * permissão desta RPC) por um texto genérico, e a regra desta tela é mostrar
 * a frase que veio, não inventar outra por cima.
 */
export function nfseAutoRetryErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
