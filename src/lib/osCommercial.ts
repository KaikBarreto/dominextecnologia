export interface OsCommercialItem {
  id?: string;
  item_type: 'servico' | 'mao_de_obra' | 'material';
  description: string;
  quantity: number;
  unit_price: number;
  total_price?: number;
  inventory_id?: string | null;
  service_type_id?: string | null;
}
export interface OsCommercialSummary {
  currency?: string;
  items: OsCommercialItem[];
  adjustment: number;
  total: number;
}
export interface OsReceipt {
  currency?: string;
  order_number?: number;
  scope?: 'consolidated' | 'payment';
  is_partial?: boolean;
  source_description?: string;
  source_total?: number | null;
  received_total?: number | null;
  remaining?: number | null;
  items?: { description: string; quantity: number; unit_price?: number; total_price?: number }[];
  received: number;
  company: { name: string; document?: string; address?: string; phone?: string; email?: string; logo_url?: string };
  customer: { name: string; document?: string };
  payments: { reference: string; amount: number; paid_date: string; method?: string }[];
}
export interface OsCommercialDocument { summary: OsCommercialSummary | null; receipt: OsReceipt | null }
export interface OsFieldBudget {
  is_billed?: boolean;
  revision: number;
  items: OsCommercialItem[];
  show_values: boolean;
  adjustment: number;
  total: number;
  can_price: boolean;
}
export interface OsFieldDraft {
  requestId: string;
  revision: number;
  items: OsCommercialItem[];
  show_values: boolean;
}
export interface OsReceivable {
  id: string;
  amount: number;
  amount_received: number;
  is_paid: boolean;
  due_date: string | null;
  installment_total?: number | null;
  has_live_charge?: boolean;
  can_complement?: boolean;
}

/** Distingue saldo das contas existentes da parte da OS ainda não faturada. */
export function getOsBillingTotals(total: number, rows: OsReceivable[]) {
  const cents = (value: number) => Math.round(value * 100);
  const billed = rows.reduce((sum, row) => sum + cents(row.amount), 0);
  const received = rows.reduce((sum, row) => sum + cents(row.is_paid ? row.amount : row.amount_received), 0);
  const commercial = cents(total);
  return {
    billed: billed / 100,
    received: received / 100,
    open: Math.max(0, billed - received) / 100,
    unbilled: Math.max(0, commercial - billed) / 100,
    overbilled: Math.max(0, billed - commercial) / 100,
    remaining: Math.max(0, commercial - received) / 100,
  };
}
export const osCommercialLineTotal = (item: OsCommercialItem) => Math.round(item.quantity * Math.round(item.unit_price * 100)) / 100;
export function osCommercialError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === 'OSC01') return 'O orçamento mudou em outro dispositivo. Seu rascunho foi preservado. Confira a versão atual antes de reenviar.';
  if (code === 'OSC02') return 'Esta OS foi encerrada ou faturada. Reabra a OS ou ajuste o financeiro antes de alterar os itens.';
  if (code === '42501') return 'Você não tem permissão para esta alteração. Peça ao responsável pela empresa para revisar seu acesso.';
  if (code === 'OSC03' || code?.startsWith('22') || code?.startsWith('23')) return 'Confira a descrição, a quantidade e os valores dos itens antes de salvar.';
  return 'Não foi possível confirmar o salvamento. Seu rascunho continua neste aparelho. Tente novamente com internet.';
}
export const osFieldDraftKey = (companyId: string, userId: string, osId: string) => `dominex.osCommercial.v1.${companyId}.${userId}.${osId}`;
export function readOsFieldDraft(key: string): OsFieldDraft | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return value && typeof value.requestId === 'string' && Number.isInteger(value.revision) && Array.isArray(value.items) ? value : null;
  } catch { return null; }
}

export function osBillingError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === 'OSC01') return 'O saldo ou o orçamento mudou. Confira os pagamentos atualizados antes de tentar novamente.';
  if (code === 'OSC02') return 'Esta OS já tem uma cobrança ou está cancelada. Confira a situação no Financeiro.';
  if (code === 'OSC04') return 'Confira esta diferença no Financeiro. Parcelas e cobranças vinculadas precisam ser revisadas antes de complementar a OS.';
  if (code === '42501') return 'Você não tem permissão para faturar ou receber nesta conta. Peça ao responsável para revisar seu acesso.';
  if (code === 'OSC03' || code?.startsWith('22') || code?.startsWith('23')) return 'Confira o valor, a categoria, a conta, a forma de pagamento e a data do recebimento.';
  return 'Não foi possível confirmar o recebimento. Confira os pagamentos atualizados. Ao tentar novamente com os mesmos dados, o sistema verifica o pedido anterior.';
}

/** Seleção nunca usa um pagamento antigo em cache após estorno. */
export function selectReceiptPayment(receipt: OsReceipt, reference: string): OsReceipt {
  if (reference === 'all') return receipt;
  const payment = receipt.payments.find(row => row.reference === reference);
  if (!payment || !(payment.amount > 0)) throw new Error('Recebimento indisponível.');
  return { ...receipt, scope: 'payment', payments: [payment], received: payment.amount,
    received_total: receipt.received_total ?? receipt.received,
    is_partial: receipt.is_partial === true || payment.amount < (receipt.source_total ?? receipt.received) };
}

export type OsDiscountMode = 'amount' | 'percent';

/**
 * Desconto do faturamento em reais, arredondado ao centavo. `base` é o valor da
 * OS sem desconto. Devolve `null` quando o valor é inválido ou zeraria a OS
 * (o servidor aplica a mesma regra).
 */
export function resolveOsDiscount(base: number, raw: string, mode: OsDiscountMode): number | null {
  const text = raw.trim().replace(',', '.');
  const value = Number(text);
  if (!text || !Number.isFinite(value) || value < 0 || !(base > 0)) return null;
  // `toPrecision` remove o ruído binário (21,935 × 100 = 2193,4999…) antes de arredondar.
  const cents = Math.round(Number((mode === 'percent' ? base * value : value * 100).toPrecision(12)));
  const amount = cents / 100;
  return amount < base ? amount : null;
}

export function osDiscountError(error: unknown) {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'OSC01') return 'O orçamento mudou em outro aparelho. Os valores foram atualizados; confira e aplique o desconto de novo.';
  if (code === 'OSC02') return 'Esta OS já foi faturada ou cancelada. Ajuste o valor no Financeiro.';
  if (code === '42501') return 'Você não tem permissão para dar desconto nesta OS. Peça ao responsável para revisar seu acesso.';
  if (code === 'OSC03' && message) return message;
  return 'Não foi possível aplicar o desconto. Confira sua conexão e tente novamente.';
}
