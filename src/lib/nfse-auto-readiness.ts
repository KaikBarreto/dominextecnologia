/**
 * Prontidão mínima da NFS-e automática por contrato.
 *
 * A automação não inventa valor: ela só consegue criar uma nota quando existe
 * uma parcela de receita do contrato para a competência. Esta regra fica pura
 * para ser compartilhada pelo detalhe do contrato e pela fila fiscal.
 */

export interface NfseAutoReadinessTransaction {
  id?: string;
  contract_id: string | null;
  tenant_charge_id?: string | null;
  transaction_type: string;
  amount: number | null;
  due_date: string | null;
  transaction_date: string | null;
  cancelled_at: string | null;
  parent_transaction_id: string | null;
  category: string | null;
  /** Só importa no modo "quando o cliente pagar": parcela já paga não dispara mais. */
  is_paid?: boolean | null;
}

export type NfseAutoTriggerMode = 'dia_fixo' | 'vencimento' | 'pagamento';

/**
 * Regra da automação, do jeito que o servidor a aplica ao criar a fila.
 * Sem ela, a prontidão só sabe dizer "existe parcela no mês", e acaba
 * apontando como "próxima nota" uma parcela que a automação nunca vai faturar
 * (mês que já passou do dia combinado, ou vencida antes de a automação ligar).
 */
export interface NfseAutoReadinessRule {
  trigger: NfseAutoTriggerMode;
  /** Dia do mês (1 a 31), só para `dia_fixo`. */
  day: number | null;
  /**
   * Dia (YYYY-MM-DD) em que a automação foi ligada. Com a automação ainda
   * desligada, use HOJE: a tela responde "se eu ligar agora, qual é a próxima".
   */
  activationDate: string;
}

export interface NfseAutoReadinessContext {
  rule?: NfseAutoReadinessRule | null;
  /** Parcelas que já têm nota fiscal viva: nunca são "a próxima". */
  invoicedTransactionIds?: ReadonlySet<string>;
}

export interface NfseAutoReadinessContract {
  id: string;
  name: string;
}

export interface NfseAutoReadinessSubscription {
  id?: string;
  source_id: string | null;
  status: string;
  next_due_date: string | null;
  value: number | null;
  hasFinanceSyncError?: boolean;
}

export type NfseAutoReadinessState =
  | 'ready_installment'
  | 'waiting_asaas_cycle'
  | 'missing_source'
  | 'sync_error';

export interface ContractNfseAutoReadiness {
  contract: NfseAutoReadinessContract;
  state: NfseAutoReadinessState;
  source: 'asaas' | 'contract' | null;
  nextDate: string | null;
  amount: number | null;
  subscriptionStatus: string | null;
  /** Dia em que a automação emite a nota desta parcela, quando a regra é conhecida. */
  noteDate?: string | null;
}

/** Primeiro dia do mês da empresa, sem converter por UTC. */
export function nfseReadinessMonthStart(todayIso: string): string {
  return `${todayIso.slice(0, 7)}-01`;
}

/**
 * Parcela que pode fornecer valor e competência para uma nota atual ou futura.
 * Espelha as guardas dos produtores de `nfse_auto_jobs`.
 */
export function isCurrentOrFutureNfseInstallment(
  transaction: NfseAutoReadinessTransaction,
  todayIso: string,
): boolean {
  if (!transaction.contract_id) return false;
  if (transaction.transaction_type !== 'entrada') return false;
  if (transaction.cancelled_at || transaction.parent_transaction_id) return false;
  if (transaction.category === 'Recebimento parcial') return false;
  if (!(Number(transaction.amount) > 0)) return false;

  const competenceDate = transaction.due_date || transaction.transaction_date;
  return !!competenceDate && competenceDate >= nfseReadinessMonthStart(todayIso);
}

/** Janela de recuperação do servidor: dias para trás que a fila ainda olha. */
const NFSE_AUTO_CATCHUP_DAYS = 35;

function shiftDays(dayIso: string, delta: number): string {
  const [y, m, d] = dayIso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** Dia fixo dentro do mês da parcela; mês mais curto usa o último dia (igual ao servidor). */
export function nfseAutoFixedDayDate(competenceIso: string, day: number): string {
  const [y, m] = competenceIso.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const clamped = Math.min(Math.max(Math.trunc(day), 1), lastDay);
  return `${competenceIso.slice(0, 7)}-${String(clamped).padStart(2, '0')}`;
}

/**
 * Dia em que a automação emite a nota desta parcela, ou `null` quando ela NÃO
 * vai emitir. Espelha `nfse_auto_enqueue_due_jobs` e o gatilho de pagamento:
 *
 * - vencimento: só parcelas que vencem a partir do dia em que a automação ligou;
 * - dia fixo: só meses cujo dia combinado cai a partir do dia em que ligou;
 * - pagamento: só parcelas ainda não pagas (o disparo é o pagamento).
 *
 * Nos dois primeiros o servidor ainda limita a 35 dias para trás.
 */
export function nfseAutoNoteDate(
  transaction: NfseAutoReadinessTransaction,
  rule: NfseAutoReadinessRule,
  todayIso: string,
): string | null {
  const competence = transaction.due_date || transaction.transaction_date;
  if (!competence) return null;
  if (rule.trigger === 'pagamento') return transaction.is_paid === true ? null : competence;

  const catchupFloor = shiftDays(todayIso, -NFSE_AUTO_CATCHUP_DAYS);
  const floor = rule.activationDate > catchupFloor ? rule.activationDate : catchupFloor;
  if (rule.trigger === 'vencimento') {
    if (!transaction.due_date) return null;
    return transaction.due_date >= floor ? transaction.due_date : null;
  }
  if (rule.day == null || !(rule.day >= 1 && rule.day <= 31)) return null;
  const triggerDate = nfseAutoFixedDayDate(competence, rule.day);
  return triggerDate >= floor ? triggerDate : null;
}

export function contractsWithoutCurrentOrFutureNfseInstallment(
  contracts: NfseAutoReadinessContract[],
  transactions: NfseAutoReadinessTransaction[],
  todayIso: string,
): NfseAutoReadinessContract[] {
  const readyContractIds = new Set(
    transactions
      .filter((transaction) => isCurrentOrFutureNfseInstallment(transaction, todayIso))
      .map((transaction) => transaction.contract_id as string),
  );

  return contracts.filter((contract) => !readyContractIds.has(contract.id));
}

/**
 * Classifica a origem real do valor da próxima nota sem induzir o usuário a
 * cadastrar uma segunda recorrência quando o Asaas já é a fonte canônica.
 */
export function classifyContractNfseAutoReadiness(
  contract: NfseAutoReadinessContract,
  transactions: NfseAutoReadinessTransaction[],
  subscriptions: NfseAutoReadinessSubscription[],
  todayIso: string,
  context: NfseAutoReadinessContext = {},
): ContractNfseAutoReadiness {
  const rule = context.rule ?? null;
  const invoiced = context.invoicedTransactionIds;
  const installment = transactions
    .filter((transaction) =>
      transaction.contract_id === contract.id &&
      isCurrentOrFutureNfseInstallment(transaction, todayIso) &&
      // Parcela que já tem nota não é "a próxima".
      !(transaction.id && invoiced?.has(transaction.id)) &&
      // Com a regra conhecida, só vale a parcela que a automação vai mesmo faturar.
      (!rule || nfseAutoNoteDate(transaction, rule, todayIso) !== null))
    .sort((a, b) => {
      const dateA = a.due_date || a.transaction_date || '';
      const dateB = b.due_date || b.transaction_date || '';
      return dateA.localeCompare(dateB);
    })[0];

  const contractSubscriptions = subscriptions.filter((item) =>
    item.source_id === contract.id && item.status !== 'cancelled');
  const subscription = contractSubscriptions.find((item) => item.hasFinanceSyncError)
    ?? contractSubscriptions[0]
    ?? null;

  if (subscription?.hasFinanceSyncError || contractSubscriptions.length > 1) {
    return {
      contract,
      state: 'sync_error',
      source: 'asaas',
      nextDate: subscription?.next_due_date ?? null,
      amount: subscription?.value == null ? null : Number(subscription.value),
      subscriptionStatus: subscription?.status ?? null,
    };
  }

  if (installment) {
    return {
      contract,
      state: 'ready_installment',
      source: subscription ? 'asaas' : 'contract',
      nextDate: installment.due_date || installment.transaction_date,
      amount: Number(installment.amount),
      subscriptionStatus: subscription?.status ?? null,
      noteDate: rule ? nfseAutoNoteDate(installment, rule, todayIso) : null,
    };
  }

  if (!subscription) {
    return {
      contract,
      state: 'missing_source',
      source: null,
      nextDate: null,
      amount: null,
      subscriptionStatus: null,
    };
  }

  const waitingForFutureCycle =
    subscription.status === 'active' &&
    !!subscription.next_due_date &&
    subscription.next_due_date > todayIso;

  return {
    contract,
    state: waitingForFutureCycle ? 'waiting_asaas_cycle' : 'sync_error',
    source: 'asaas',
    nextDate: subscription.next_due_date,
    amount: subscription.value == null ? null : Number(subscription.value),
    subscriptionStatus: subscription.status,
  };
}

export function classifyNfseAutoReadiness(
  contracts: NfseAutoReadinessContract[],
  transactions: NfseAutoReadinessTransaction[],
  subscriptions: NfseAutoReadinessSubscription[],
  todayIso: string,
  contextFor?: (contract: NfseAutoReadinessContract) => NfseAutoReadinessContext,
): ContractNfseAutoReadiness[] {
  return contracts.map((contract) =>
    classifyContractNfseAutoReadiness(contract, transactions, subscriptions, todayIso, contextFor?.(contract)));
}
