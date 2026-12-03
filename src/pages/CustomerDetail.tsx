import { FileDown } from 'lucide-react';
import { canDownloadPaymentReceipt, usePaymentReceipt } from '@/hooks/usePaymentReceipt';
import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Phone, Mail, MapPin, Calendar, ClipboardList, DollarSign, Package, ExternalLink, Plus, Edit, Trash2, UserCircle, Copy, FileText, CheckSquare, CheckCircle2, ChevronDown, Pencil, Eye, Wallet, RotateCcw, Handshake } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { useTableSort } from '@/hooks/useTableSort';
import { SortableTableHead } from '@/components/ui/SortableTableHead';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LeadCaptureManagerDialog } from '@/components/customers/LeadCaptureManagerDialog';
import { MobilePillTabs } from '@/components/mobile/MobilePillTabs';
import { FABButton } from '@/components/mobile/FABButton';
import { MobileListItem, type ItemAction } from '@/components/mobile/MobileListItem';
import { useCustomers } from '@/hooks/useCustomers';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useServiceOrders } from '@/hooks/useServiceOrders';
import { useFinancial } from '@/hooks/useFinancial';
import { getErrorMessage } from '@/utils/errorMessages';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { useEquipment } from '@/hooks/useEquipment';
import { useEquipmentCategories } from '@/hooks/useEquipmentCategories';
import { useContracts } from '@/hooks/useContracts';
import { EquipmentFormDialog } from '@/components/customers/EquipmentFormDialog';
import { AddressMap } from '@/components/ui/AddressMap';
import { CustomerFormDialog } from '@/components/customers/CustomerFormDialog';
import { ContactFormDialog } from '@/components/customers/ContactFormDialog';
import { ServiceOrderFormDialog } from '@/components/service-orders/ServiceOrderFormDialog';
import { PortalCallsPanel } from '@/components/service-orders/PortalCallsPanel';
import { usePortalCalls } from '@/hooks/usePortalCalls';
import { ContractFormDialog } from '@/components/contracts/ContractFormDialog';
import { LeadFormDialog } from '@/components/crm/LeadFormDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useCustomerContacts } from '@/hooks/useCustomerContacts';
import {
  isWhatsappPhoneOptedOut,
  resolveCustomerWhatsappRecipients,
  useCustomerWhatsappRoutes,
  whatsappRouteBadgesForContact,
  type CustomerWhatsappRecipientCandidate,
} from '@/hooks/useCustomerWhatsappRoutes';
import {
  useCustomerEmailRoute,
  type CustomerEmailEvent,
} from '@/hooks/useCustomerEmailRoutes';
import { useCustomerBillingEmails } from '@/hooks/useCustomerBillingEmails';
import { osStatusLabels } from '@/types/database';
import { useDataPagination } from '@/hooks/useDataPagination';
import { DataTablePagination } from '@/components/ui/DataTablePagination';
import { cn } from '@/lib/utils';
import { useCustomerOrigins } from '@/hooks/useCustomerOrigins';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { getFrequencyLabel } from '@/hooks/useContracts';
import { useAuth } from '@/contexts/AuthContext';
import { useCompanyModules } from '@/hooks/useCompanyModules';
import { TaskFormDialog, TaskFormData } from '@/components/schedule/TaskFormDialog';
import { useTaskSubmit } from '@/hooks/useTaskSubmit';
import { RowActionsMenu } from '@/components/ui/RowActionsMenu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { useQueryClient } from '@tanstack/react-query';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import { EmptyState } from '@/components/mobile/EmptyState';
import { CustomerTransactionDetailModal } from '@/components/financial/CustomerTransactionDetailModal';
import { ChargeDialog } from '@/components/financial/ChargeDialog';
import { TransactionFormDialog } from '@/components/financial/TransactionFormDialog';
import { RelatedTransactionsDialog } from '@/components/financial/RelatedTransactionsDialog';
import { findRelatedTransactions, deleteTransactionCascade } from '@/hooks/useRelatedTransactions';
import { useTransactionEditSubmit } from '@/hooks/useTransactionEditSubmit';
import { getRpcErrorMessage } from '@/hooks/useCreditCardBills';
import { parseISO } from 'date-fns';
import type { FinancialTransaction } from '@/types/database';
import { isUuid, extractShortCode, buildSlugSegment } from '@/utils/prettyLinks';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { buildCheckoutUrl, type TenantCharge } from '@/hooks/useTenantCharges';
import { useChargeActions } from '@/components/financial/useChargeActions';
import {
  ChargeActionDialogs,
  ChargeFinanceWarningBanner,
} from '@/components/financial/ChargeActionDialogs';
import { buildChargeRowActions, type ChargeRowActionKey } from '@/lib/chargeRowActions';
import { useTenantPaymentAccount } from '@/hooks/useTenantPaymentAccount';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { buildWhatsAppLink } from '@/utils/shareLinks';
import { formatBRL } from '@/utils/currency';
import { classifyTenantChargeStatus } from '@/utils/tenantChargeStatus';
import { formatOSNumber } from '@/lib/osNumber';
import type { LucideIcon } from 'lucide-react';
import { phoneMask } from '@/utils/masks';
import { CustomerStockTab } from '@/components/customers/CustomerStockTab';
import { CustomerExpenseDialog } from '@/components/customers/CustomerExpenseDialog';
import { CustomerDeleteDebtNotice } from '@/components/customers/CustomerDeleteDebtNotice';
import { useCustomerPaidExpenses, type CustomerPaidExpense } from '@/hooks/useCustomerPaidExpenses';
import { CustomerDocumentsTab } from '@/components/customers/CustomerDocumentsTab';
import {
  formatCustomerDocument,
  formatCustomerPhone,
  formatCustomerZipCode,
  getCustomerOriginLabel,
} from '@/lib/customerDisplay';
import { usePartyLabels } from '@/hooks/usePartyLabels';
import { formatPartyFieldValue, usePartyFieldConfig } from '@/hooks/usePartyFieldConfig';
import { PartyLabelBadges } from '@/components/customers/PartyLabelBadge';
import { PartyAccountPanel } from '@/components/customers/PartyAccountPanel';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  CustomerWhatsappRecipients,
} from '@/components/customers/CustomerWhatsappRecipients';
import { CustomerEmailRecipients } from '@/components/customers/CustomerEmailRecipients';

type TabKey = 'geral' | 'equipamentos' | 'historico' | 'tarefas' | 'financeiro' | 'chamados' | 'contratos' | 'documentos' | 'cobrancas' | 'estoque' | 'formularios';

type FinanceSubTab = 'tudo' | 'a_vencer' | 'pagas';

// Iniciais (máx. 2) do avatar de fallback, mesma regra da lista de Clientes.
function getCustomerInitials(name?: string) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const CUSTOMER_DETAIL_TABS: TabKey[] = ['geral', 'equipamentos', 'historico', 'tarefas', 'financeiro', 'chamados', 'contratos', 'documentos', 'cobrancas', 'estoque', 'formularios'];

/**
 * Datas financeiras vêm como 'YYYY-MM-DD'. Ancoramos ao meio-dia para comparar
 * em horário de Brasília (UTC-3) sem o lançamento "pular" pro dia anterior.
 */
function parseLocalFinanceDate(dateStr: string): Date {
  return parseISO(dateStr + 'T12:00:00');
}

/** Ícone de cada ação de cobrança. A LISTA de ações (e as travas) vem de
 *  `buildChargeRowActions`; aqui só decoramos. */
const CHARGE_ACTION_ICONS: Record<ChargeRowActionKey, LucideIcon> = {
  copy: Copy,
  whatsapp: WhatsAppIcon as unknown as LucideIcon,
  checkout: ExternalLink,
  edit: Pencil,
  delete: Trash2,
  refund: RotateCcw,
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

/**
 * Conteúdo da ficha do cliente, SEM cabeçalho de tela e sem a coluna da lista.
 *
 * No computador quem monta o cabeçalho e a coluna é a página Clientes, e ela
 * renderiza esta ficha dentro do layout — assim trocar de cadastro não remonta
 * a tela inteira (nada de piscar, e a busca da coluna não se perde). No celular
 * a rota `/clientes/:id` renderiza isto em tela cheia, pelo export default.
 */
export function CustomerDetailContent() {
  // O param da rota pode ser UUID antigo OU `slug-do-nome-<codigo>` (link
  // amigável). Resolvemos o cliente pela lista (já carregada com RLS), casando
  // por id (UUID) ou por `public_short_code`. `id` abaixo é sempre o id real.
  const { id: routeParam } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale, countryCode } = useAppLocaleContext();
  const tCustomers = MESSAGES[locale].app.customers;
  const tCommon = MESSAGES[locale].app.common;
  const t = tCustomers.detail;
  // Toasts de exclusão de lançamento reaproveitam o texto do Financeiro geral
  // (TransactionListPanel) — mesma ação, mesma copy, sem duplicar chave de i18n.
  const finTxn = MESSAGES[locale].app.finance.transactionList;
  const isMobile = useIsMobile();
  const { isAdminOrGestor, hasPermission, hasPermissionRecord } = useAuth();
  const { hasModule, hasScreen } = useCompanyModules();
  const canViewCustomerFinancial = hasScreen('screen:finance')
    && (isAdminOrGestor()
      || hasPermission('fn:view_customer_financial')
      || hasPermission('fn:manage_finance'));
  // Mesma regra do Financeiro geral (TransactionListPanel): só admin/gestor ou
  // quem tem a permissão explícita pode excluir lançamento. Editar não tem
  // trava própria — quem já vê a aba pode editar, igual à tela geral.
  const canDeleteFinance = isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:delete_finance'));
  const canManageFinance = isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:manage_finance'));
  const canEditCustomer = isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:edit_customer'));
  const canManagePartyCredit = hasModule('pdv')
    && (isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:manage_party_credit')));
  const canManageCustomerDocuments = isAdminOrGestor() || hasPermission('fn:edit_customer');
  const hasPortal = hasModule('customer_portal');
  const hasCobrancas = hasModule('cobrancas');
  const hasWhatsapp = hasModule('whatsapp');
  const canCreateOpportunity = hasModule('crm');
  const { isActive: isPaymentActive } = useTenantPaymentAccount();
  const showCobrancasTab = hasCobrancas && isPaymentActive;
  const locationState = (window.history.state?.usr as { tab?: string } | undefined);
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const requested = locationState?.tab;
    if (!requested || !CUSTOMER_DETAIL_TABS.includes(requested as TabKey)) return 'geral';
    if (requested === 'financeiro' && !canViewCustomerFinancial) return 'geral';
    if (requested === 'chamados' && !hasPortal) return 'geral';
    if (requested === 'cobrancas' && !showCobrancasTab) return 'geral';
    return requested as TabKey;
  });
  const { customers, isLoading, updateCustomer, deleteCustomer } = useCustomers();

  // Resolve o cliente a partir do param da rota (UUID antigo OU código curto).
  // A lista já vem com RLS aplicada; casamos por id ou por public_short_code.
  const paramShortCode = isUuid(routeParam) ? null : extractShortCode(routeParam);
  const customer = customers.find((c) =>
    isUuid(routeParam)
      ? c.id === routeParam
      : paramShortCode
        ? (c as any).public_short_code === paramShortCode
        : c.id === routeParam,
  );
  // id real do cliente (alimenta os hooks abaixo).
  const id = customer?.id ?? (isUuid(routeParam) ? routeParam : undefined);

  const {
    serviceOrders,
    isLoading: serviceOrdersLoading,
    error: serviceOrdersError,
    refetchServiceOrders,
    createServiceOrder,
    deleteServiceOrder,
  } = useServiceOrders();
  const customerPortalCalls = usePortalCalls({ customerId: id, enabled: Boolean(id) });
  const { submitTask } = useTaskSubmit();
  const { transactions, createTransaction, updateTransaction, deleteTransaction } = useFinancial();
  const { equipment: customerEquipment, createEquipment } = useEquipment(id);
  const { categories } = useEquipmentCategories();
  const { contracts } = useContracts();

  const {
    contacts,
    refetch: refetchCustomerContacts,
    createContact,
    updateContact,
    deleteContact,
  } = useCustomerContacts(id);
  const customerWhatsappRoutes = useCustomerWhatsappRoutes(
    id,
    hasWhatsapp && Boolean(id),
    customer?.company_id,
  );
  const customerBillingEmails = useCustomerBillingEmails({
    enabled: hasCobrancas && canViewCustomerFinancial,
  });
  const customerEmailRoute = useCustomerEmailRoute(
    id,
    hasCobrancas && canViewCustomerFinancial && Boolean(id),
    customer?.company_id,
  );
  const globallyEnabledEmailEvents = useMemo<CustomerEmailEvent[]>(() => {
    const settings = customerBillingEmails.settings;
    if (!settings) return [];

    return [
      settings.charge_created_enabled && 'charge_created',
      settings.due_reminder_enabled && 'charge_due_reminder',
      settings.charge_overdue_enabled && 'charge_overdue',
      settings.charge_paid_enabled && 'charge_paid',
      settings.charge_refunded_enabled && 'charge_refunded',
    ].filter((event): event is CustomerEmailEvent => Boolean(event));
  }, [customerBillingEmails.settings]);
  const { activeOrigins } = useCustomerOrigins();
  const { labelsFor } = usePartyLabels();
  const { labelsFor: equipmentLabelsFor } = usePartyLabels('equipment');
  const { fields: partyFields } = usePartyFieldConfig('customer');
  const {
    expenses: customerPaidExpenses,
    isLoading: customerPaidExpensesLoading,
    isError: customerPaidExpensesIsError,
    error: customerPaidExpensesError,
    refetch: refetchCustomerPaidExpenses,
    createExpense: createCustomerPaidExpense,
    updateExpense: updateCustomerPaidExpense,
    voidExpense: voidCustomerPaidExpense,
  } = useCustomerPaidExpenses(id);

  const [equipFormOpen, setEquipFormOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<any | null>(null);
  const [equipmentToDelete, setEquipmentToDelete] = useState<any | null>(null);
  const [osFormOpen, setOsFormOpen] = useState(false);
  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<typeof contacts[0] | null>(null);
  const [deleteContactId, setDeleteContactId] = useState<string | null>(null);
  const [portalLink, setPortalLink] = useState<string | null>(null);
  const [contractFormOpen, setContractFormOpen] = useState(false);
  const [opportunityOpen, setOpportunityOpen] = useState(false);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<any | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<any | null>(null);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [financeSubTab, setFinanceSubTab] = useState<FinanceSubTab>('tudo');
  const paymentReceipt = usePaymentReceipt();
  const [viewingTxn, setViewingTxn] = useState<FinancialTransaction | null>(null);
  const [chargeDialogOpen, setChargeDialogOpen] = useState(false);
  const [whatsappRecipientPicker, setWhatsappRecipientPicker] = useState<{
    message: string;
    recipients: CustomerWhatsappRecipientCandidate[];
  } | null>(null);
  // Edição de lançamento manual (aba Financeiro) — mesmo formulário do Financeiro geral.
  const [editingTransaction, setEditingTransaction] = useState<FinancialTransaction | null>(null);
  const [txnFormOpen, setTxnFormOpen] = useState(false);
  const [customerExpenseOpen, setCustomerExpenseOpen] = useState(false);
  const [editingCustomerExpense, setEditingCustomerExpense] = useState<CustomerPaidExpense | null>(null);
  const [voidingCustomerExpense, setVoidingCustomerExpense] = useState<CustomerPaidExpense | null>(null);
  // Exclusão de lançamento — mesma checagem de "tem relacionados" (parcelas,
  // orçamento vinculado) do Financeiro geral, via RelatedTransactionsDialog.
  const [pendingDeleteTxn, setPendingDeleteTxn] = useState<FinancialTransaction | null>(null);
  const [pendingDeleteRelated, setPendingDeleteRelated] = useState<FinancialTransaction[]>([]);
  const [pendingDeleteQuote, setPendingDeleteQuote] = useState<{ id: string; quote_number: number } | null>(null);
  const [isDeletingTxn, setIsDeletingTxn] = useState(false);
  const { toast } = useToast();

  const handleConfirmRefund = async () => {
    if (!refundConfirmChargeId) return;
    try {
      await refundCharge.mutateAsync({ charge_id: refundConfirmChargeId });
      toast({ title: t.chargeRefundSuccess });
    } catch (err) {
      toast({ variant: 'destructive', title: t.chargeRefundError, description: getErrorMessage(err) });
    } finally {
      setRefundConfirmChargeId(null);
    }
  };
  const queryClient = useQueryClient();

  // Auto-canonical: depois que o cliente carrega, normaliza a URL pro formato
  // bonito (`slug-<codigo>`) sem recarregar. Links antigos (UUID) continuam
  // abrindo — só reescrevemos a barra de endereço.
  useEffect(() => {
    const shortCode = (customer as any)?.public_short_code as string | undefined;
    if (!customer || !shortCode) return;
    const pretty = buildSlugSegment([customer.name], shortCode, 'cliente');
    if (routeParam !== pretty) {
      navigate(`/clientes/${pretty}`, { replace: true });
    }
  }, [customer, routeParam, navigate]);

  const getCategoryName = (categoryId?: string | null) =>
    categoryId ? categories.find(c => c.id === categoryId)?.name : undefined;
  const getCategoryColor = (categoryId?: string | null) =>
    categoryId ? categories.find(c => c.id === categoryId)?.color : undefined;

  const handleEditEquipment = (eq: any) => { setEditingEquipment(eq); setEquipFormOpen(true); };
  const handleDeleteEquipment = async () => {
    if (!equipmentToDelete) return;
    try {
      assertRowsAffected(await supabase.from('equipment').delete({ count: 'exact' }).eq('id', equipmentToDelete.id), 'delete');
      queryClient.invalidateQueries({ queryKey: ['equipment'] });
      toast({ title: t.equipDeleted });
    } catch (error) {
      toast({ variant: 'destructive', title: t.equipDeleteError, description: getErrorMessage(error) });
    }
    setEquipmentToDelete(null);
  };

  // Abre o formulário de tarefa em modo edição (mesma série/recorrência da agenda).
  const handleEditTask = (task: any) => {
    setEditingTask(task);
    setTaskFormOpen(true);
  };

  // Exclui SÓ a ocorrência selecionada (não a série inteira). A confirmação
  // deixa isso claro pro usuário. A lista re-renderiza pela invalidação do hook.
  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    try {
      await deleteServiceOrder.mutateAsync(taskToDelete.id);
      toast({ title: t.taskDeleted });
    } catch (err) {
      toast({ variant: 'destructive', title: t.taskDeleteError, description: getErrorMessage(err) });
    } finally {
      setTaskToDelete(null);
    }
  };

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        value: c.id,
        label: c.name,
        sublabel: c.document || c.phone || c.celular || undefined,
        suffix: <PartyLabelBadges labels={labelsFor('customer', c.id)} mode="summary" />,
        selectedSuffix: <PartyLabelBadges labels={labelsFor('customer', c.id)} mode="compact" />,
      })),
    [customers, labelsFor]
  );
  const customerOrders = serviceOrders.filter(os => os.customer_id === id && (os as any).entry_type !== 'tarefa');
  const customerTasks = serviceOrders.filter(os => os.customer_id === id && (os as any).entry_type === 'tarefa');
  const customerTransactions = transactions.filter(t => t.customer_id === id);
  // Uma cobrança que é lançada automaticamente no Financeiro grava
  // `tenant_charge_id` na transação espelho (ver `financial_transactions`).
  // Sem filtrar essa transação da lista "manual", o MESMO dinheiro apareceria
  // duas vezes na aba Financeiro: uma vez como lançamento, outra como cobrança
  // (mais abaixo). Só filtramos quando a aba Cobranças existe de fato — sem o
  // módulo `cobrancas` nenhuma transação tem esse vínculo, e a aba Financeiro
  // continua mostrando tudo como sempre mostrou (regra do módulo, item 5).
  const manualCustomerTransactions = useMemo(
    () => (showCobrancasTab ? customerTransactions.filter(t => !(t as any).tenant_charge_id) : customerTransactions),
    [customerTransactions, showCobrancasTab],
  );
  // Subaba do Financeiro: Tudo / A vencer (pendentes com vencimento >= hoje) / Pagas.
  const filteredCustomerTransactions = useMemo(() => {
    if (financeSubTab === 'tudo') return manualCustomerTransactions;
    if (financeSubTab === 'pagas') return manualCustomerTransactions.filter(t => t.is_paid);
    // A vencer
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return manualCustomerTransactions.filter(
      t => !t.is_paid && t.due_date && parseLocalFinanceDate(t.due_date) >= today,
    );
  }, [manualCustomerTransactions, financeSubTab]);
  // Gastos pagos pelo próprio cliente são histórico operacional: aparecem em
  // Tudo e Pagas, nunca em A vencer, e não entram em nenhum total financeiro.
  const filteredCustomerPaidExpenses = useMemo(() => {
    if (financeSubTab === 'a_vencer') return [];
    if (financeSubTab === 'pagas') return customerPaidExpenses.filter((expense) => !expense.voided_at);
    return customerPaidExpenses;
  }, [customerPaidExpenses, financeSubTab]);
  const customerContracts = contracts.filter(c => c.customer_id === id);

  // Cobranças do cliente (hook só faz a query quando showCobrancasTab e id
  // disponíveis). `useChargeActions` é o MESMO motor da Central de Cobranças
  // (FinanceCobrancas): editar e excluir aqui passam pelas mesmas travas e
  // pelos mesmos diálogos, em vez de um caminho paralelo desta tela.
  const chargeActions = useChargeActions(showCobrancasTab && id ? { customerId: id } : undefined);
  const { charges: customerCharges, isLoading: chargesLoading, refund: refundCharge } = chargeActions;
  const [refundConfirmChargeId, setRefundConfirmChargeId] = useState<string | null>(null);
  const chargesSummary = useMemo(() => {
    const open = customerCharges
      .filter((c) => {
        const cls = classifyTenantChargeStatus(c.status);
        return cls === 'pending' || cls === 'overdue';
      })
      .reduce((sum, c) => sum + c.value, 0);
    const received = customerCharges
      .filter((c) => classifyTenantChargeStatus(c.status) === 'paid')
      .reduce((sum, c) => sum + c.value, 0);
    return { open, received };
  }, [customerCharges]);

  // Mesma subaba (Tudo / A vencer / Pagas) aplicada às cobranças, pra elas
  // entrarem na listagem única da aba Financeiro sem duplicar o dinheiro que
  // já é mostrado como lançamento. Só existe quando a aba Cobranças existe.
  const filteredCustomerCharges = useMemo<TenantCharge[]>(() => {
    if (!showCobrancasTab) return [];
    if (financeSubTab === 'tudo') return customerCharges;
    if (financeSubTab === 'pagas') return customerCharges.filter(c => classifyTenantChargeStatus(c.status) === 'paid');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return customerCharges.filter((c) => {
      const cls = classifyTenantChargeStatus(c.status);
      return cls !== 'paid' && cls !== 'refunded' && !!c.due_date && parseLocalFinanceDate(c.due_date) >= today;
    });
  }, [customerCharges, financeSubTab, showCobrancasTab]);

  // Cobrança antiga sem descrição (antes da integração passar a preencher
  // "Cobrança de <cliente>" automaticamente) não pode virar um traço mudo na
  // tela — mostramos que é uma cobrança avulsa sem inventar um texto que o
  // cliente nunca digitou.
  const getChargeDescription = (charge: Pick<TenantCharge, 'description'>) =>
    charge.description?.trim() ? charge.description : t.chargeNoDescription;

  // Mapeia status Asaas (MAIÚSCULO) → label i18n + cor do badge (bg saturado +
  // texto branco). Usado tanto na aba Cobranças quanto nas linhas de cobrança
  // dentro da aba Financeiro (lista única).
  const chargeStatusLabel = (status: string): string => {
    const cls = classifyTenantChargeStatus(status);
    if (cls === 'paid') return t.chargeStatusReceived;
    if (cls === 'overdue') return t.chargeStatusOverdue;
    if (cls === 'refunded') return t.chargeStatusRefunded;
    if (cls === 'pending') return t.chargeStatusPending;
    return t.chargeStatusOther;
  };
  const chargeStatusClass = (status: string): string => {
    const cls = classifyTenantChargeStatus(status);
    if (cls === 'paid') return 'bg-emerald-600 text-white';
    if (cls === 'overdue') return 'bg-red-600 text-white';
    if (cls === 'refunded') return 'bg-slate-500 text-white';
    if (cls === 'pending') return 'bg-amber-500 text-white';
    return 'bg-slate-400 text-white'; // other (status nao reconhecido)
  };

  /**
   * Ações de uma linha de cobrança, usadas nas TRÊS superfícies desta ficha
   * (tabela da aba Financeiro, tabela da aba Cobranças e cards do mobile).
   *
   * Quem decide o que aparece é `buildChargeRowActions` → `tenantChargeRules`,
   * o mesmo módulo da Central de Cobranças. Cobrança paga/estornada não oferece
   * editar nem excluir aqui, igual lá; estorno só quando o dinheiro passou pelo
   * Asaas (tem `asaas_payment_id` e não é recebimento em espécie).
   */
  const chargeRowActions = (charge: TenantCharge) => {
    const checkoutUrl = charge.public_short_code
      ? buildCheckoutUrl(charge.public_short_code)
      : charge.invoice_url ?? '';
    const whatsappMsg = t.chargeWhatsappMsg.replace('{value}', `R$ ${formatBRL(charge.value)}`);
    const message = `${whatsappMsg}\n${checkoutUrl}`;
    return buildChargeRowActions(
      charge,
      {
        copyLink: t.chargeCopyLink,
        whatsapp: t.chargeWhatsapp,
        openCheckout: t.chargeOpenCheckout,
        edit: tCustomers.edit,
        delete: tCustomers.delete,
        refund: t.chargeRefundButton,
      },
      {
        onCopyLink: () => {
          if (!checkoutUrl) return;
          navigator.clipboard.writeText(checkoutUrl);
          toast({ title: t.chargeLinkCopied });
        },
        onWhatsapp: async () => {
          const primaryPhone = customer?.celular?.trim() || customer?.phone?.trim() || '';
          if (hasWhatsapp && customerWhatsappRoutes.isLoading) {
            toast({ title: 'Carregando destinatários do WhatsApp. Tente novamente em instantes.' });
            return;
          }
          if (hasWhatsapp && customerWhatsappRoutes.isError) {
            toast({
              variant: 'destructive',
              title: 'Não foi possível confirmar o destinatário financeiro',
              description: 'Tente novamente antes de abrir a mensagem para evitar o envio ao contato errado.',
            });
            return;
          }
          let freshRoutes = customerWhatsappRoutes.routes;
          let freshOptedOutPhones = customerWhatsappRoutes.optedOutPhones;
          let freshContacts = contacts;
          if (hasWhatsapp) {
            try {
              const [routeSnapshot, contactsSnapshot] = await Promise.all([
                customerWhatsappRoutes.refetch(),
                refetchCustomerContacts(),
              ]);
              if (contactsSnapshot.error) throw contactsSnapshot.error;
              freshRoutes = routeSnapshot.routes;
              freshOptedOutPhones = routeSnapshot.optedOutPhones;
              freshContacts = contactsSnapshot.data ?? [];
            } catch {
              toast({
                variant: 'destructive',
                title: 'Não foi possível confirmar o destinatário financeiro',
                description: 'Tente novamente antes de abrir a mensagem para evitar o envio ao contato errado.',
              });
              return;
            }
          }
          const resolved = resolveCustomerWhatsappRecipients(
            hasWhatsapp ? freshRoutes.find((route) => route.category === 'billing') : undefined,
            { name: customer?.name ?? '', phone: primaryPhone },
            freshContacts,
            hasWhatsapp ? freshOptedOutPhones : [],
            countryCode,
          );
          if (resolved.disabled || (resolved.isExplicit && resolved.recipients.length === 0)) {
            toast({
              variant: 'destructive',
              title: 'Nenhum destinatário financeiro disponível',
              description: 'Revise os destinatários do WhatsApp na ficha deste cliente.',
            });
            return;
          }
          if (resolved.recipients.length > 1) {
            setWhatsappRecipientPicker({ message, recipients: resolved.recipients });
            return;
          }
          const recipient = resolved.recipients[0];
          if (recipient) {
            const link = buildWhatsAppLink(recipient.phone, message, countryCode);
            if (!link) {
              toast({
                variant: 'destructive',
                title: 'Telefone do destinatário inválido',
                description: 'Revise o número configurado na ficha do cliente.',
              });
              return;
            }
            window.open(link, '_blank', 'noopener,noreferrer');
            return;
          }
          if (isWhatsappPhoneOptedOut(primaryPhone, freshOptedOutPhones, countryCode)) {
            toast({
              variant: 'destructive',
              title: 'Este número pediu para não receber mensagens',
              description: 'Escolha outro destinatário financeiro na ficha do cliente.',
            });
            return;
          }
          // Compatibilidade do fluxo manual para cliente legado sem telefone.
          window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
        },
        onOpenCheckout: () => {
          if (checkoutUrl) window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
        },
        onEdit: () => chargeActions.openEditDialog(charge),
        onDelete: () => chargeActions.requestDelete(charge),
        onRefund: () => setRefundConfirmChargeId(charge.id),
      },
    );
  };

  /** Mesmas ações, no formato do menu de tabela (desktop). */
  const chargeMenuActions = (charge: TenantCharge) =>
    [...(classifyTenantChargeStatus(charge.status) === 'paid' ? [{ label: 'Gerar recibo', icon: FileDown, onClick: () => void paymentReceipt.download(charge.id, 'charge') }] : []), ...chargeRowActions(charge).map((a) => ({
      label: a.label,
      icon: CHARGE_ACTION_ICONS[a.key],
      variant: a.variant,
      onClick: a.onClick,
    }))];

  /** Mesmas ações, no formato do card mobile (swipe + menu). */
  const chargeItemActions = (charge: TenantCharge): ItemAction[] => {
    const Icon = (key: ChargeRowActionKey) => CHARGE_ACTION_ICONS[key];
    return [...(classifyTenantChargeStatus(charge.status) === 'paid' ? [{ key: 'receipt', label: 'Gerar recibo', icon: <FileDown className="h-4 w-4" />, onClick: () => void paymentReceipt.download(charge.id, 'charge') }] : []), ...chargeRowActions(charge).map((a) => {
      const ActionIcon = Icon(a.key);
      return {
        key: a.key,
        label: a.label,
        icon: <ActionIcon className="h-4 w-4" />,
        variant: a.variant === 'delete' ? ('destructive' as const) : a.variant,
        onClick: a.onClick,
      };
    })];
  };

  // Linha única da aba Financeiro: lançamento, cobrança ou gasto custeado pelo
  // cliente. O terceiro é apenas histórico e não participa do financeiro.
  type FinanceRow = {
    id: string;
    kind: 'transaction' | 'charge' | 'customer_paid_expense';
    description: string;
    amount: number;
    transaction_type: 'entrada' | 'saida';
    transaction_date: string;
    is_paid: boolean;
    txn?: FinancialTransaction;
    charge?: TenantCharge;
    customerExpense?: CustomerPaidExpense;
  };
  const financeRows = useMemo<FinanceRow[]>(() => {
    const txnRows: FinanceRow[] = filteredCustomerTransactions.map((tx) => ({
      id: tx.id,
      kind: 'transaction',
      description: tx.description,
      amount: tx.amount,
      transaction_type: tx.transaction_type,
      transaction_date: tx.transaction_date,
      is_paid: tx.is_paid,
      txn: tx,
    }));
    const chargeRows: FinanceRow[] = filteredCustomerCharges.map((c) => ({
      id: `charge:${c.id}`,
      kind: 'charge',
      description: getChargeDescription(c),
      amount: c.value,
      transaction_type: 'entrada',
      transaction_date: c.due_date ?? c.created_at,
      is_paid: classifyTenantChargeStatus(c.status) === 'paid',
      charge: c,
    }));
    const customerExpenseRows: FinanceRow[] = filteredCustomerPaidExpenses.map((expense) => ({
      id: `customer-expense:${expense.id}`,
      kind: 'customer_paid_expense',
      description: expense.description,
      amount: expense.amount,
      transaction_type: 'saida',
      transaction_date: expense.expense_date,
      is_paid: !expense.voided_at,
      customerExpense: expense,
    }));
    return [...txnRows, ...chargeRows, ...customerExpenseRows]
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredCustomerTransactions, filteredCustomerCharges, filteredCustomerPaidExpenses]);

  /**
   * "Salvar" do lançamento editado aqui dentro. Usa o MESMO motor do Financeiro
   * geral (`useTransactionEditSubmit`) — esta tela não decide mais nada sobre
   * UPDATE x recriar.
   *
   * Até esta entrega havia aqui uma cópia da regra, e ela ficou pra trás: um
   * `needsReplace` próprio e um `.delete().eq('installment_group_id', ...)`.
   * Resultado: corrigir a forma de pagamento da parcela 3/10 pela ficha do
   * cliente criava UMA linha de R$ 100 e apagava as DEZ de R$ 100 — a venda de
   * R$ 1.000 virava R$ 100, sem erro e sem alerta. Agora a decisão é do motor
   * puro `planTransactionEdit` e o delete atinge no máximo a própria linha.
   *
   * `fallbackCustomerId` é o único tempero desta tela: lançamento antigo sem
   * cliente, editado dentro da ficha de um, adota aquele cliente.
   */
  const submitTransaction = useTransactionEditSubmit({
    createTransaction,
    updateTransaction,
    deleteTransaction,
    fallbackCustomerId: id,
  });

  const handleTxnSubmit = async (data: any) => {
    if (editingTransaction) {
      const result = await submitTransaction(data, editingTransaction);
      setEditingTransaction(null);
      return result;
    }
    // Despesa paga pela prestadora segue o motor financeiro normal. O vínculo
    // do cliente é carimbado mesmo se um draft antigo tentar limpá-lo.
    const result = await createTransaction.mutateAsync({
      ...data,
      transaction_type: 'saida',
      customer_id: id,
    });
    return result;
  };

  const handleCustomerExpenseSubmit = async (input: Parameters<typeof createCustomerPaidExpense.mutateAsync>[0]) => {
    if (editingCustomerExpense) {
      return updateCustomerPaidExpense.mutateAsync({ id: editingCustomerExpense.id, ...input });
    }
    return createCustomerPaidExpense.mutateAsync(input);
  };

  // Excluir um lançamento passa pela MESMA checagem de "tem relacionados"
  // (parcelas, pagamento de fatura em par, orçamento vinculado) do Financeiro
  // geral, via os mesmos helpers que o TransactionListPanel usa.
  const requestDeleteTxn = async (txn: FinancialTransaction) => {
    const { related, linkedQuote } = await findRelatedTransactions(txn.id);
    setPendingDeleteTxn(txn);
    setPendingDeleteRelated(related);
    setPendingDeleteQuote(linkedQuote);
  };
  const confirmDeleteTxn = async (deleteAllRelated: boolean) => {
    if (!pendingDeleteTxn) return;
    setIsDeletingTxn(true);
    try {
      await deleteTransactionCascade(pendingDeleteTxn.id, deleteAllRelated);
      queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      queryClient.invalidateQueries({ queryKey: ['quotes'] });
      toast({ title: deleteAllRelated ? finTxn.toastDeletedPlural : finTxn.toastDeleted });
      setPendingDeleteTxn(null);
      setPendingDeleteRelated([]);
      setPendingDeleteQuote(null);
    } catch (err) {
      toast({ variant: 'destructive', title: finTxn.toastDeleteError, description: getRpcErrorMessage(err) });
    } finally {
      setIsDeletingTxn(false);
    }
  };

  const { sortedItems: sortedOrders, sortConfig: osSortConfig, handleSort: handleOsSort } = useTableSort(customerOrders);
  const ordersPagination = useDataPagination(sortedOrders);
  const { sortedItems: sortedTasks, sortConfig: taskSortConfig, handleSort: handleTaskSort } = useTableSort(customerTasks);
  const tasksPagination = useDataPagination(sortedTasks);
  const { sortedItems: sortedTransactions, sortConfig: finSortConfig, handleSort: handleFinSort } = useTableSort(financeRows);
  const transactionsPagination = useDataPagination(sortedTransactions);
  const { sortedItems: sortedContracts, sortConfig: contractSortConfig, handleSort: handleContractSort } = useTableSort(customerContracts);
  const contractsPagination = useDataPagination(sortedContracts);

  const tabs: { key: TabKey; label: string }[] = useMemo(() => {
    const allTabs: { key: TabKey; label: string }[] = [
      { key: 'geral', label: t.tabGeneral },
      { key: 'equipamentos', label: t.tabEquipment },
      { key: 'historico', label: t.tabHistory },
      { key: 'tarefas', label: t.tabTasks },
      { key: 'estoque', label: t.tabStock },
    ];
    if (hasPortal) {
      allTabs.push({ key: 'chamados', label: t.tabTickets });
    }
    allTabs.push({ key: 'contratos', label: t.tabContracts });
    allTabs.push({ key: 'documentos', label: t.tabDocuments });
    if (canViewCustomerFinancial) {
      allTabs.push({ key: 'financeiro', label: t.tabFinancial });
    }
    if (showCobrancasTab) {
      allTabs.push({ key: 'cobrancas', label: t.tabCharges });
    }
    allTabs.push({ key: 'formularios', label: MESSAGES[locale].app.customers.leadFormBuilder.tabForms });
    return allTabs;
  }, [canViewCustomerFinancial, hasPortal, showCobrancasTab, t, locale]);

  // Portal é criado automaticamente para todo cliente: apenas buscamos o token ativo existente.
  useEffect(() => {
    if (!id) return;
    let active = true;
    supabase
      .from('customer_portals')
      .select('token')
      .eq('customer_id', id)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) {
          setPortalLink(`${window.location.origin}/portal/${(data as any).token}`);
        }
      });
    return () => { active = false; };
  }, [id]);

  if (isLoading) {
    return <div className="space-y-6"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  }

  if (!customer) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={() => navigate('/clientes')}><ArrowLeft className="mr-2 h-4 w-4" /> {t.back}</Button>
        <p className="text-muted-foreground">{t.notFound}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 min-w-0">
        {/* Seta de voltar própria da página: só no desktop (mobile/tablet usam a global do shell). */}
        <Button variant="ghost" size="icon" className="shrink-0 hidden lg:flex" onClick={() => navigate('/clientes')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        {customer.photo_url ? (
          <button
            type="button"
            onClick={() => setPreviewImage(customer.photo_url!)}
            className="shrink-0 rounded-full transition-opacity hover:opacity-90 cursor-pointer"
            aria-label={t.ariaViewPhoto}
          >
            <img src={customer.photo_url} alt={customer.name} className="h-12 w-12 sm:h-14 sm:w-14 rounded-full object-cover border" />
          </button>
        ) : (
          <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-muted flex items-center justify-center shrink-0">
            {/* Cliente sem foto: o mesmo ícone de pessoa da lista à esquerda
                (antes era um ícone de caixa, herdado da ficha de equipamento). */}
            <UserCircle className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          {/* Nome vira gatilho de troca de cliente (select com busca) — mobile e desktop. */}
          <Popover open={switcherOpen} onOpenChange={setSwitcherOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="group flex items-center gap-1.5 max-w-full text-left rounded-md -mx-1 px-1 hover:bg-accent/50 transition-colors"
                  aria-label={t.ariaSwitchCustomer}
                >
                  <h1 className="text-xl sm:text-2xl font-bold truncate">{customer.name}</h1>
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[calc(100vw-2rem)] sm:w-72 p-0" align="start">
                <Command>
                  <CommandInput placeholder={t.switcherSearch} />
                  <CommandList className="max-h-[40vh] overflow-y-auto overscroll-contain">
                    <CommandEmpty>{t.switcherEmpty}</CommandEmpty>
                    <CommandGroup>
                      {customerOptions.map((opt) => (
                        <CommandItem
                          key={opt.value}
                          value={`${opt.label} ${opt.sublabel ?? ''}`}
                          onSelect={() => {
                            setSwitcherOpen(false);
                            if (opt.value !== id) navigate(`/clientes/${opt.value}`);
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-2"><span className="truncate">{opt.label}</span>{opt.suffix}</span>
                            {opt.sublabel && (
                              <span className="block text-xs text-muted-foreground truncate">{opt.sublabel}</span>
                            )}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <PartyLabelBadges labels={labelsFor('customer', customer.id)} />
            <Badge variant={customer.customer_type === 'pj' ? 'default' : 'muted'}>
              {customer.customer_type === 'pj' ? 'PJ' : 'PF'}
            </Badge>
            {customer.company_name && (
              <span className="text-sm text-muted-foreground truncate">{customer.company_name}</span>
            )}
          </div>
        </div>
        <div className="ml-auto shrink-0 flex items-center gap-2 sm:gap-3">
          {/* Todas as ações ficam concentradas em um único menu para preservar
              o espaço disponível para o nome do cliente. */}
          <RowActionsMenu
            ariaLabel={t.actions}
            label={t.actions}
            triggerClassName="border border-border px-3"
            actions={[
              {
                label: t.copyPortalLink,
                icon: Copy,
                onClick: () => { if (portalLink) { navigator.clipboard.writeText(portalLink); toast({ title: t.portalLinkCopied }); } },
                hidden: !hasPortal || !portalLink,
              },
              {
                label: t.openPortal,
                icon: ExternalLink,
                onClick: () => { if (portalLink) window.open(portalLink, '_blank', 'noopener,noreferrer'); },
                hidden: !hasPortal || !portalLink,
              },
              {
                label: tCustomers.createOpportunity,
                icon: Handshake,
                onClick: () => setOpportunityOpen(true),
                hidden: !canCreateOpportunity,
              },
              {
                label: tCustomers.edit,
                icon: Edit,
                variant: 'edit',
                onClick: () => setEditCustomerOpen(true),
              },
              {
                label: tCustomers.delete,
                icon: Trash2,
                variant: 'delete',
                onClick: () => setDeleteConfirmOpen(true),
              },
            ]}
          />
        </div>
      </div>

      {/* Mesmo componente e variante em mobile e desktop. No computador a ficha
          divide a largura com a lista, então as 10 abas não cabem em linha: o
          MobilePillTabs rola com fade nas bordas e revela a aba ativa sozinho,
          coisa que a barra antiga de <button> não fazia. */}
      <MobilePillTabs
        variant="underline"
        className={isMobile ? undefined : 'mx-0'}
        tabs={tabs.map((t) => ({ value: t.key, label: t.label }))}
        activeTab={activeTab}
        onTabChange={(v) => setActiveTab(v as TabKey)}
      />

      {activeTab === 'formularios' && id && <LeadCaptureManagerDialog key={id} inline open onOpenChange={() => {}} target={{ type: 'customer', id, name: customer?.name }} />}

      {activeTab === 'geral' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Card único "Informações" — rótulo → valor */}
          {(() => {
            type InfoRow = { label: string; node: React.ReactNode };
            const rows: InfoRow[] = [];

            const originName = (customer as any).origin as string | undefined;
            if (originName) {
              const isPublicForm = originName === 'public_form';
              const originData = activeOrigins.find(o => o.name === originName);
              const LucideIcon = isPublicForm
                ? ClipboardList
                : originData
                  ? (LucideIcons as any)[originData.icon]
                  : null;
              const originLabel = getCustomerOriginLabel(originName, t.originPublicForm);
              rows.push({
                label: t.fieldOrigin,
                node: (
                  <div className="flex items-center gap-2">
                    {LucideIcon && (isPublicForm || originData) && (
                      <div
                        className={cn(
                          'h-5 w-5 rounded flex items-center justify-center shrink-0',
                          isPublicForm && 'bg-info',
                        )}
                        style={!isPublicForm && originData ? { backgroundColor: originData.color } : undefined}
                      >
                        <LucideIcon className="h-3 w-3 text-white" />
                      </div>
                    )}
                    <span className="text-sm font-medium leading-tight">{originLabel}</span>
                  </div>
                ),
              });
            }
            const customerLabels = labelsFor('customer', customer.id);
            if (customerLabels.length) rows.push({ label: 'Etiquetas', node: <PartyLabelBadges labels={customerLabels} /> });
            const customFields = customer.custom_fields ?? {};
            partyFields
              .filter((field) => field.is_visible && customFields[field.field_key] !== undefined && customFields[field.field_key] !== null && customFields[field.field_key] !== '')
              .forEach((field) => rows.push({ label: field.label, node: <span className="text-sm font-medium leading-tight">{formatPartyFieldValue(field, customFields[field.field_key])}</span> }));
            if (customer.document) {
              rows.push({ label: t.fieldDocument, node: <span className="text-sm font-medium leading-tight">{formatCustomerDocument(customer.document)}</span> });
            }
            if ((customer as any).inscricao_estadual) {
              rows.push({ label: t.fieldInscricaoEstadual, node: <span className="text-sm font-medium leading-tight">{(customer as any).inscricao_estadual}</span> });
            }
            if (customer.email) {
              rows.push({
                label: t.fieldEmail,
                node: (
                  <span className="text-sm font-medium flex items-center gap-1 leading-tight">
                    <Mail className="h-3 w-3 shrink-0" />{customer.email}
                  </span>
                ),
              });
            }
            if (customer.phone) {
              const whatsappNumber = customer.phone.replace(/\D/g, '');
              const whatsappUrl = `https://wa.me/55${whatsappNumber}`;
              rows.push({
                label: t.fieldPhone,
                node: (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium flex items-center gap-1 leading-tight">
                      <Phone className="h-3 w-3 shrink-0" />{formatCustomerPhone(customer.phone)}
                    </span>
                    <button
                      type="button"
                      onClick={() => window.open(whatsappUrl, '_blank', 'noopener,noreferrer')}
                      className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-accent active:scale-[0.98]"
                      aria-label={t.ariaWhatsApp}
                      title="WhatsApp"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="#25D366" xmlns="http://www.w3.org/2000/svg">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                    </button>
                  </div>
                ),
              });
            }
            if ((customer as any).celular) {
              const celular = (customer as any).celular as string;
              const whatsappNumber = celular.replace(/\D/g, '');
              const whatsappUrl = `https://wa.me/55${whatsappNumber}`;
              rows.push({
                label: t.fieldCelular,
                node: (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium flex items-center gap-1 leading-tight">
                      <Phone className="h-3 w-3 shrink-0" />{formatCustomerPhone(celular)}
                    </span>
                    <button
                      type="button"
                      onClick={() => window.open(whatsappUrl, '_blank', 'noopener,noreferrer')}
                      className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-accent active:scale-[0.98]"
                      aria-label={t.ariaWhatsApp}
                      title="WhatsApp"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="#25D366" xmlns="http://www.w3.org/2000/svg">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                    </button>
                  </div>
                ),
              });
            }
            if ((customer as any).nome_fantasia) {
              rows.push({
                label: t.fieldFantasia,
                node: <span className="text-sm font-medium leading-tight">{(customer as any).nome_fantasia}</span>,
              });
            }
            if (customer.birth_date) {
              rows.push({
                label: t.fieldBirthDate,
                node: (
                  <span className="text-sm font-medium flex items-center gap-1 leading-tight">
                    <Calendar className="h-3 w-3 shrink-0" />
                    {format(new Date(customer.birth_date), 'dd/MM/yyyy', { locale: ptBR })}
                  </span>
                ),
              });
            }

            if (rows.length === 0) return null;
            return (
              <Card className="sm:col-span-2 lg:rounded-none lg:border-0 lg:border-b lg:border-border/60 lg:bg-transparent lg:shadow-none">
                <CardContent className="p-4 sm:p-6 lg:px-0">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70 mb-4">{t.sectionInfo}</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {rows.map((row, i) => (
                      <div key={i} className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-xs text-muted-foreground">{row.label}</span>
                        {row.node}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })()}
          {(customer.address || customer.city) && (() => {
            const fullAddress = [
              customer.address && customer.address_number ? `${customer.address}, ${customer.address_number}` : customer.address,
              customer.complement,
              customer.neighborhood,
              customer.city && customer.state ? `${customer.city} - ${customer.state}` : (customer.city || customer.state),
              formatCustomerZipCode(customer.zip_code)
            ].filter(Boolean).join(', ');
            const encodedAddress = encodeURIComponent(fullAddress);
            const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
            const wazeUrl = `https://waze.com/ul?q=${encodedAddress}&navigate=yes`;
            const embedUrl = `https://maps.google.com/maps?q=${encodedAddress}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

            return (
              <Card className={cn('sm:col-span-2', 'lg:rounded-none lg:border-0 lg:border-b lg:border-border/60 lg:bg-transparent lg:shadow-none', isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-4 space-y-3 lg:px-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{t.sectionAddress}</p>
                <p className="text-sm font-medium flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {fullAddress}
                </p>
                <AddressMap src={embedUrl} title={t.sectionAddress} className="h-48 w-full" />
                <div className="flex items-center gap-3">
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg border px-3 py-2 min-h-[44px] text-xs font-medium transition-all hover:bg-accent active:scale-[0.98]"
                  >
                    <img src="/icons/google-maps.png" alt="Google Maps" className="h-5 w-5 object-contain" />
                    {t.openGoogleMaps}
                  </a>
                  <a
                    href={wazeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg border px-3 py-2 min-h-[44px] text-xs font-medium transition-all hover:bg-accent active:scale-[0.98]"
                  >
                    <img src="/icons/waze.png" alt="Waze" className="h-5 w-5 object-contain" />
                    {t.openWaze}
                  </a>
                </div>
              </CardContent></Card>
            );
          })()}
          {/* Contatos e destinatários */}
          <Card className={cn('sm:col-span-2', 'lg:rounded-none lg:border-0 lg:border-b lg:border-border/60 lg:bg-transparent lg:shadow-none', isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-4 space-y-3 lg:px-0">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <UserCircle className="h-3.5 w-3.5" />
                {t.sectionContacts}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                onClick={() => { setEditingContact(null); setContactFormOpen(true); }}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> {t.addContact}
              </Button>
            </div>
            {contacts.length === 0 ? (
              <EmptyState
                size="compact"
                icon={<UserCircle className="h-10 w-10" />}
                title={t.emptyContactsTitle}
                description={t.emptyContactsDesc}
                action={{ label: t.addContactAction, onClick: () => { setEditingContact(null); setContactFormOpen(true); } }}
              />
            ) : (
              <div className="space-y-2">
                {contacts.map((c) => {
                  const whatsappNumber = c.phone?.replace(/\D/g, '');
                  const whatsappUrl = whatsappNumber ? `https://wa.me/55${whatsappNumber}` : null;
                  const routeBadges = whatsappRouteBadgesForContact(customerWhatsappRoutes.routes, c.id);
                  return (
                    <div key={c.id} className={cn('flex items-start justify-between gap-3 rounded-lg border p-3 bg-muted/30', isMobile && 'rounded-2xl active:scale-[0.98] transition-transform duration-100')}>
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-medium">{c.name}</p>
                          {routeBadges.includes('service_order') && <Badge className="bg-blue-600 text-white">OS</Badge>}
                          {routeBadges.includes('billing') && <Badge className="bg-emerald-600 text-white">Financeiro</Badge>}
                        </div>
                        {c.position && (
                          <p className="text-xs text-muted-foreground">{c.position}</p>
                        )}
                        {c.phone && (
                          <a href={`tel:${c.phone}`} className="text-xs text-muted-foreground flex items-center gap-1 hover:text-primary transition-colors">
                            <Phone className="h-3 w-3" />{phoneMask(c.phone)}
                          </a>
                        )}
                        {c.email && (
                          <a href={`mailto:${c.email}`} className="text-xs text-muted-foreground flex items-center gap-1 hover:text-primary transition-colors">
                            <Mail className="h-3 w-3" />{c.email}
                          </a>
                        )}
                      </div>
                      <div className="shrink-0">
                        <RowActionsMenu
                          triggerClassName="h-7 w-7"
                          actions={[
                            {
                              label: t.whatsapp,
                              icon: Phone,
                              onClick: () => whatsappUrl && window.open(whatsappUrl, '_blank', 'noopener,noreferrer'),
                              hidden: !whatsappUrl,
                            },
                            {
                              label: t.editContact,
                              icon: Edit,
                              variant: 'edit',
                              onClick: () => { setEditingContact(c); setContactFormOpen(true); },
                            },
                            {
                              label: t.deleteContact,
                              icon: Trash2,
                              variant: 'delete',
                              onClick: () => setDeleteContactId(c.id),
                            },
                          ]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {hasWhatsapp && id && (
              <CustomerWhatsappRecipients
                customerId={id}
                primaryName={customer.name}
                primaryPhone={customer.celular?.trim() || customer.phone?.trim()}
                contacts={contacts}
                routes={customerWhatsappRoutes.routes}
                optedOutPhones={customerWhatsappRoutes.optedOutPhones}
                isLoading={customerWhatsappRoutes.isLoading}
                isError={customerWhatsappRoutes.isError}
                isSaving={customerWhatsappRoutes.saveRoute.isPending}
                customerAutomationEnabled={customer.whatsapp_notifications_enabled ?? true}
                canEditOperational={canEditCustomer}
                canViewFinancial={canViewCustomerFinancial}
                canEditFinancial={canManageFinance}
                onRetry={() => { void customerWhatsappRoutes.refetch(); }}
                onSave={(input) => customerWhatsappRoutes.saveRoute.mutateAsync(input)}
              />
            )}

            {hasCobrancas && canViewCustomerFinancial && id && (
              <CustomerEmailRecipients
                customerId={id}
                primaryName={customer.name}
                primaryEmail={customer.email}
                contacts={contacts}
                route={customerEmailRoute.route}
                isLoading={customerEmailRoute.isLoading || customerBillingEmails.isLoading}
                loadErrorSource={
                  customerEmailRoute.isError && customerBillingEmails.isError
                    ? 'both'
                    : customerEmailRoute.isError
                      ? 'recipients'
                      : customerBillingEmails.isError
                        ? 'channel'
                        : null
                }
                isSaving={customerEmailRoute.saveRoute.isPending}
                channelEnabled={customerBillingEmails.settings?.enabled ?? false}
                globallyEnabledEvents={globallyEnabledEmailEvents}
                canEdit={canManageFinance}
                onRetry={() => {
                  void Promise.all([
                    customerEmailRoute.refetch(),
                    customerBillingEmails.refetch(),
                  ]);
                }}
                onSave={(input) => customerEmailRoute.saveRoute.mutateAsync(input)}
              />
            )}
          </CardContent></Card>

          {customer.notes && (
            <Card className={cn('sm:col-span-2', isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">{t.sectionNotes}</p>
              <p className="text-sm mt-1 leading-relaxed">{customer.notes}</p>
            </CardContent></Card>
          )}
        </div>
      )}

      {activeTab === 'estoque' && id && (
        <CustomerStockTab customerId={id} customerName={customer.name} />
      )}

      {activeTab === 'equipamentos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70">
              {t.equipmentHeading}
            </h2>
            <Button className="hidden lg:flex bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => { setEditingEquipment(null); setEquipFormOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" />
              {t.newEquipment}
            </Button>
          </div>
          {customerEquipment.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<Package className="h-10 w-10" />}
              title={t.emptyEquipmentTitle}
              description={t.emptyEquipmentDesc}
              action={{ label: t.addEquipmentAction, onClick: () => { setEditingEquipment(null); setEquipFormOpen(true); } }}
            />
          ) : isMobile ? (
            <div className="rounded-xl border bg-card overflow-hidden">
              {customerEquipment.map((eq) => {
                const categoryColor = getCategoryColor(eq.category_id);
                const categoryName = getCategoryName(eq.category_id);
                const itemActions: ItemAction[] = [
                  {
                    key: 'edit',
                    label: tCustomers.edit,
                    icon: <Pencil className="h-4 w-4" />,
                    variant: 'edit' as const,
                    onClick: () => handleEditEquipment(eq),
                  },
                  {
                    key: 'delete',
                    label: tCustomers.delete,
                    icon: <Trash2 className="h-4 w-4" />,
                    variant: 'destructive' as const,
                    onClick: () => setEquipmentToDelete(eq),
                  },
                ];
                return (
                  <MobileListItem
                    key={eq.id}
                    onClick={() => navigate(`/equipamentos/${eq.id}`, { state: { from: 'customer', customerId: id } })}
                    actions={itemActions}
                    leading={
                      eq.photo_url ? (
                        <img src={eq.photo_url} alt={eq.name} className="h-10 w-10 rounded-lg object-cover" />
                      ) : (
                        <div
                          className="h-10 w-10 rounded-lg flex items-center justify-center text-white"
                          style={{ backgroundColor: categoryColor || 'hsl(var(--muted))' }}
                        >
                          <Package className={cn('h-5 w-5', !categoryColor && 'text-muted-foreground')} />
                        </div>
                      )
                    }
                    title={
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate">
                          {eq.name}
                          {eq.model && <span className="text-muted-foreground font-normal"> · {eq.model}</span>}
                        </span>
                        <PartyLabelBadges labels={equipmentLabelsFor('equipment', eq.id)} mode="summary" />
                      </span>
                    }
                    subtitle={
                      <span className="inline-flex items-center gap-1.5 flex-wrap">
                        {categoryName && (
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: categoryColor }} />
                            {categoryName}
                          </span>
                        )}
                        {!categoryName && (eq.identifier || '—')}
                      </span>
                    }
                    trailing={
                      <Badge variant={eq.status === 'active' ? 'default' : 'secondary'} className="text-[10px] px-2 py-0.5">
                        {eq.status === 'active' ? t.equipStatusActive : t.equipStatusInactive}
                      </Badge>
                    }
                  />
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableCell className="w-[60px] text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colEquipPhoto}</TableCell>
                        <TableCell className="text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colEquipName}</TableCell>
                        <TableCell className="hidden sm:table-cell text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colEquipLocation}</TableCell>
                        <TableCell className="hidden lg:table-cell text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colEquipCategory}</TableCell>
                        <TableCell className="hidden lg:table-cell text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colEquipStatus}</TableCell>
                        <TableCell className="w-[100px] text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colEquipActions}</TableCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {customerEquipment.map((eq) => (
                        <TableRow
                          key={eq.id}
                          className="cursor-pointer"
                          onClick={() => navigate(`/equipamentos/${eq.id}`, { state: { from: 'customer', customerId: id } })}
                        >
                          <TableCell>
                            {eq.photo_url ? (
                              <img src={eq.photo_url} alt={eq.name} className="h-10 w-10 rounded object-cover" />
                            ) : (
                              <div className="h-10 w-10 rounded bg-muted flex items-center justify-center">
                                <Package className="h-4 w-4 text-muted-foreground" />
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="flex min-w-0 items-center gap-2">
                                <p className="font-medium">{eq.name}</p>
                                <PartyLabelBadges labels={equipmentLabelsFor('equipment', eq.id)} mode="summary" />
                              </div>
                              {eq.identifier && (
                                <p className="text-xs text-muted-foreground font-mono">{eq.identifier}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <span className="text-sm">{eq.location || '-'}</span>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            {getCategoryName(eq.category_id) || '-'}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <Badge variant={eq.status === 'active' ? 'default' : 'secondary'}>
                              {eq.status === 'active' ? t.equipStatusActive : t.equipStatusInactive}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div onClick={(e) => e.stopPropagation()}>
                              <RowActionsMenu
                                actions={[
                                  { label: tCustomers.edit, icon: Pencil, variant: 'edit', onClick: () => handleEditEquipment(eq) },
                                  { label: tCustomers.delete, icon: Trash2, variant: 'delete', onClick: () => setEquipmentToDelete(eq) },
                                ]}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
          {isMobile && (
            <FABButton
              icon={<Plus className="h-5 w-5" />}
              label={t.newEquipment}
              onClick={() => { setEditingEquipment(null); setEquipFormOpen(true); }}
            />
          )}
        </div>
      )}

      {activeTab === 'historico' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70">{t.historyHeading}</h2>
            <Button className="hidden lg:flex bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setOsFormOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t.newOs}
            </Button>
          </div>
          {customerOrders.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<ClipboardList className="h-10 w-10" />}
              title={t.emptyHistoryTitle}
              description={t.emptyHistoryDesc}
              action={{ label: t.newOs, onClick: () => setOsFormOpen(true) }}
            />
          ) : (
            <Card className={cn(isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                     <TableRow>
                      <SortableTableHead sortKey="order_number" sortConfig={osSortConfig} onSort={handleOsSort}>{t.colOsNumber}</SortableTableHead>
                      <SortableTableHead sortKey="status" sortConfig={osSortConfig} onSort={handleOsSort}>{t.colOsStatus}</SortableTableHead>
                      <SortableTableHead sortKey="scheduled_date" sortConfig={osSortConfig} onSort={handleOsSort} className="hidden sm:table-cell">{t.colOsDate}</SortableTableHead>
                      <SortableTableHead sortKey="" sortConfig={osSortConfig} onSort={() => {}}>{t.colOsActions}</SortableTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ordersPagination.paginatedItems.map((os) => (
                      <TableRow key={os.id} className={cn(isMobile && 'active:bg-muted/50 transition-colors min-h-[44px]')}>
                         <TableCell><span className="font-mono font-medium">{formatOSNumber(os.order_number)}</span></TableCell>
                        <TableCell><Badge variant="outline">{osStatusLabels[os.status]}</Badge></TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {os.scheduled_date ? format(new Date(os.scheduled_date), 'dd/MM/yyyy', { locale: ptBR }) : '-'}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="min-h-[44px] min-w-[44px]" onClick={() => navigate(`/ordens-servico?os=${encodeURIComponent(os.id)}`)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <DataTablePagination page={ordersPagination.page} totalPages={ordersPagination.totalPages} totalItems={ordersPagination.totalItems} from={ordersPagination.from} to={ordersPagination.to} pageSize={ordersPagination.pageSize} onPageChange={ordersPagination.setPage} onPageSizeChange={ordersPagination.setPageSize} />
            </CardContent></Card>
          )}
          {isMobile && (
            <FABButton
              icon={<Plus className="h-5 w-5" />}
              label={t.newOs}
              onClick={() => setOsFormOpen(true)}
            />
          )}
        </div>
      )}

      {activeTab === 'tarefas' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70">{t.tasksHeading}</h2>
            <Button className="hidden lg:flex bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setTaskFormOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t.newTask}
            </Button>
          </div>
          {serviceOrdersLoading ? (
            <div className="space-y-3" role="status" aria-label="Carregando tarefas do cliente">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : serviceOrdersError ? (
            <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-destructive">Não foi possível carregar as tarefas.</p>
                  <p className="text-sm text-muted-foreground">Tente novamente para confirmar as tarefas deste cliente.</p>
                </div>
                <Button variant="outline" onClick={() => void refetchServiceOrders()}>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Tentar novamente
                </Button>
              </div>
            </div>
          ) : customerTasks.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<CheckSquare className="h-10 w-10" />}
              title={t.emptyTasksTitle}
              description={t.emptyTasksDesc}
              action={{ label: t.newTask, onClick: () => setTaskFormOpen(true) }}
            />
          ) : (
            <Card className={cn(isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead sortKey="task_title" sortConfig={taskSortConfig} onSort={handleTaskSort}>{t.colTaskTitle}</SortableTableHead>
                      <SortableTableHead sortKey="status" sortConfig={taskSortConfig} onSort={handleTaskSort}>{t.colTaskStatus}</SortableTableHead>
                      <SortableTableHead sortKey="scheduled_date" sortConfig={taskSortConfig} onSort={handleTaskSort} className="hidden sm:table-cell">{t.colTaskDate}</SortableTableHead>
                      <SortableTableHead sortKey="scheduled_time" sortConfig={taskSortConfig} onSort={handleTaskSort} className="hidden sm:table-cell">{t.colTaskTime}</SortableTableHead>
                      <TableCell className="w-12 text-right">{t.colTaskActions}</TableCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasksPagination.paginatedItems.map((task: any) => {
                      const isDone = task.status === 'finalizado' || task.status === 'concluido';
                      return (
                        <TableRow key={task.id} className={cn(isDone ? 'opacity-60' : '', isMobile && 'active:bg-muted/50 transition-colors min-h-[44px]')}>
                          <TableCell>
                            <div className="flex items-center gap-2 min-h-[44px]">
                              {isDone && <CheckCircle2 className="h-4 w-4 text-success shrink-0" />}
                              <span className={cn('font-medium leading-tight', isDone && 'line-through')}>{task.task_title || task.description || '-'}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={isDone ? 'default' : 'outline'}>
                              {isDone ? t.taskDone : task.status === 'em_andamento' ? t.taskInProgress : t.taskPending}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {task.scheduled_date ? format(new Date(task.scheduled_date), 'dd/MM/yyyy', { locale: ptBR }) : '-'}
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {task.scheduled_time ? task.scheduled_time.slice(0, 5) : '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            <RowActionsMenu
                              actions={[
                                {
                                  label: t.editTask,
                                  icon: Edit,
                                  variant: 'edit',
                                  onClick: () => handleEditTask(task),
                                },
                                {
                                  label: t.deleteTask,
                                  icon: Trash2,
                                  variant: 'delete',
                                  onClick: () => setTaskToDelete(task),
                                },
                              ]}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <DataTablePagination page={tasksPagination.page} totalPages={tasksPagination.totalPages} totalItems={tasksPagination.totalItems} from={tasksPagination.from} to={tasksPagination.to} pageSize={tasksPagination.pageSize} onPageChange={tasksPagination.setPage} onPageSizeChange={tasksPagination.setPageSize} />
            </CardContent></Card>
          )}
          {isMobile && (
            <FABButton
              icon={<Plus className="h-5 w-5" />}
              label={t.newTask}
              onClick={() => setTaskFormOpen(true)}
            />
          )}
        </div>
      )}

      {activeTab === 'chamados' && (
        <div className="space-y-4">
          <PortalCallsPanel
            calls={customerPortalCalls.calls}
            isLoading={customerPortalCalls.isLoading}
            isError={customerPortalCalls.isError}
            canManage={isAdminOrGestor() || hasPermission('fn:create_os')}
            isConverting={customerPortalCalls.convertCall.isPending}
            isClosing={customerPortalCalls.closeCall.isPending}
            onRetry={() => { void customerPortalCalls.refetch(); }}
            onConvert={(callId) => customerPortalCalls.convertCall.mutateAsync(callId)}
            onCloseWithoutOs={(callId) => customerPortalCalls.closeCall.mutateAsync(callId)}
            onOpenServiceOrder={(serviceOrderId) => navigate(`/ordens-servico?os=${encodeURIComponent(serviceOrderId)}`)}
          />
        </div>
      )}

      {activeTab === 'contratos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70">{t.contractsHeading}</h2>
            <Button className="hidden lg:flex bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setContractFormOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t.newContract}
            </Button>
          </div>
          {customerContracts.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<FileText className="h-10 w-10" />}
              title={t.emptyContractsTitle}
              description={t.emptyContractsDesc}
              action={{ label: t.addContractAction, onClick: () => setContractFormOpen(true) }}
            />
          ) : (
            <Card className={cn(isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                     <TableRow>
                      <SortableTableHead sortKey="name" sortConfig={contractSortConfig} onSort={handleContractSort}>{t.colContractName}</SortableTableHead>
                      <SortableTableHead sortKey="status" sortConfig={contractSortConfig} onSort={handleContractSort}>{t.colContractStatus}</SortableTableHead>
                      <SortableTableHead sortKey="frequency_type" sortConfig={contractSortConfig} onSort={handleContractSort} className="hidden sm:table-cell">{t.colContractFrequency}</SortableTableHead>
                      <SortableTableHead sortKey="start_date" sortConfig={contractSortConfig} onSort={handleContractSort} className="hidden sm:table-cell">{t.colContractStart}</SortableTableHead>
                      <SortableTableHead sortKey="" sortConfig={contractSortConfig} onSort={() => {}}>{t.colContractActions}</SortableTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contractsPagination.paginatedItems.map((c) => (
                      <TableRow key={c.id} className={cn(isMobile && 'active:bg-muted/50 transition-colors')}>
                        <TableCell><p className="font-medium truncate max-w-[200px] leading-tight">{c.name}</p></TableCell>
                        <TableCell>
                          <Badge variant={c.status === 'active' ? 'default' : 'secondary'}>
                            {c.status === 'active' ? t.contractStatusActive : c.status === 'paused' ? t.contractStatusPaused : t.contractStatusClosed}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-sm">
                          {getFrequencyLabel(c.frequency_type, c.frequency_value)}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-sm">
                          {format(new Date(c.start_date), 'dd/MM/yyyy', { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="min-h-[44px] min-w-[44px]" onClick={() => navigate(`/contratos/${c.id}`)}>
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <DataTablePagination page={contractsPagination.page} totalPages={contractsPagination.totalPages} totalItems={contractsPagination.totalItems} from={contractsPagination.from} to={contractsPagination.to} pageSize={contractsPagination.pageSize} onPageChange={contractsPagination.setPage} onPageSizeChange={contractsPagination.setPageSize} />
            </CardContent></Card>
          )}
          {isMobile && (
            <FABButton
              icon={<Plus className="h-5 w-5" />}
              label={t.newContract}
              onClick={() => setContractFormOpen(true)}
            />
          )}
        </div>
      )}

      {activeTab === 'documentos' && id && (
        <CustomerDocumentsTab customerId={id} canManage={canManageCustomerDocuments} />
      )}

      {activeTab === 'financeiro' && (
        <div className="space-y-4">
          {id && (
            <PartyAccountPanel
              partyType="customer"
              partyId={id}
              enabled={hasModule('pdv') && canViewCustomerFinancial}
              canManage={canManagePartyCredit}
            />
          )}
          {/* Cobrança alterada/excluída no gateway com o lançamento do
              Financeiro para trás: mesma faixa persistente da Central. */}
          <ChargeFinanceWarningBanner actions={chargeActions} />
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70">{t.financialHeading}</h2>
            <div className="hidden flex-wrap justify-end gap-2 lg:flex">
              {canManageFinance && (
                <>
                  <Button variant="outline" onClick={() => { setEditingTransaction(null); setTxnFormOpen(true); }}>
                    <DollarSign className="mr-2 h-4 w-4" />
                    Despesa da empresa
                  </Button>
                  <Button onClick={() => { setEditingCustomerExpense(null); setCustomerExpenseOpen(true); }}>
                    <Wallet className="mr-2 h-4 w-4" />
                    Gasto pago pelo cliente
                  </Button>
                </>
              )}
              {showCobrancasTab && (
                <Button variant="outline" onClick={() => setChargeDialogOpen(true)}>
                  <Wallet className="mr-2 h-4 w-4" />
                  {t.chargeNewButton}
                </Button>
              )}
            </div>
          </div>

          {isMobile && canManageFinance && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => { setEditingTransaction(null); setTxnFormOpen(true); }}>
                Despesa da empresa
              </Button>
              <Button className="h-auto min-h-11 whitespace-normal" onClick={() => { setEditingCustomerExpense(null); setCustomerExpenseOpen(true); }}>
                Pago pelo cliente
              </Button>
            </div>
          )}

          {customerPaidExpensesLoading && (
            <div className="space-y-2" aria-label="Carregando gastos pagos pelo cliente">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}

          {customerPaidExpensesIsError && (
            <div role="alert" className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                <div>
                  <p className="font-semibold text-foreground">Não foi possível carregar os gastos pagos pelo cliente</p>
                  <p className="text-sm text-muted-foreground">{getErrorMessage(customerPaidExpensesError)}</p>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void refetchCustomerPaidExpenses()}>
                Tentar novamente
              </Button>
            </div>
          )}

          {/* 3º nível (tela > ficha do cliente > recorte do Financeiro): botão
              segmentado, NÃO aba. Underline aqui ficaria igual à barra de abas
              da ficha logo acima — régua de profundidade do sistema. */}
          <MobilePillTabs
            className="mx-0"
            tabs={[
              { value: 'tudo', label: t.subTabAll },
              { value: 'a_vencer', label: t.subTabDue },
              { value: 'pagas', label: t.subTabPaid },
            ]}
            activeTab={financeSubTab}
            onTabChange={(v) => setFinanceSubTab(v as FinanceSubTab)}
          />

          {financeRows.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<DollarSign className="h-10 w-10" />}
              title={
                financeSubTab === 'a_vencer'
                  ? t.emptyFinancialDue
                  : financeSubTab === 'pagas'
                  ? t.emptyFinancialPaid
                  : t.emptyFinancialAll
              }
              description={
                financeSubTab === 'a_vencer'
                  ? t.emptyFinancialDueDesc
                  : financeSubTab === 'pagas'
                  ? t.emptyFinancialPaidDesc
                  : t.emptyFinancialAllDesc
              }
            />
          ) : (
            <Card className={cn(isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}><CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                     <TableRow>
                      <SortableTableHead sortKey="description" sortConfig={finSortConfig} onSort={handleFinSort}>{t.colTxnDesc}</SortableTableHead>
                      <SortableTableHead sortKey="amount" sortConfig={finSortConfig} onSort={handleFinSort}>{t.colTxnAmount}</SortableTableHead>
                      <SortableTableHead sortKey="transaction_date" sortConfig={finSortConfig} onSort={handleFinSort} className="hidden sm:table-cell">{t.colTxnDate}</SortableTableHead>
                      <SortableTableHead sortKey="is_paid" sortConfig={finSortConfig} onSort={handleFinSort}>{t.colTxnStatus}</SortableTableHead>
                      <SortableTableHead sortKey="" sortConfig={finSortConfig} onSort={() => {}}>{t.colTxnActions}</SortableTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactionsPagination.paginatedItems.map((row) => {
                      return (
                        <TableRow key={row.id} className={cn(isMobile && 'active:bg-muted/50 transition-colors')}>
                          <TableCell>
                            <p className="font-medium leading-tight">{row.description}</p>
                            {row.kind === 'charge' && (
                              <p className="text-[10px] uppercase tracking-wide text-muted-foreground mt-0.5">{t.financeChargeBadge}</p>
                            )}
                            {row.kind === 'customer_paid_expense' && (
                              <p className="text-[10px] uppercase tracking-wide text-muted-foreground mt-0.5">{t.expensePaidByCustomerBadge}</p>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className={row.kind === 'customer_paid_expense' ? 'text-foreground' : row.transaction_type === 'entrada' ? 'text-success' : 'text-destructive'}>
                              {row.kind === 'customer_paid_expense' ? '' : row.transaction_type === 'entrada' ? '+ ' : '- '}{formatCurrency(row.amount)}
                            </span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {format(parseLocalFinanceDate(row.transaction_date), 'dd/MM/yyyy', { locale: ptBR })}
                          </TableCell>
                          <TableCell>
                            {row.kind === 'charge' ? (
                              <span className={cn('inline-flex items-center text-xs px-2 py-0.5 rounded-full font-semibold', chargeStatusClass(row.charge!.status))}>
                                {chargeStatusLabel(row.charge!.status)}
                              </span>
                            ) : row.kind === 'customer_paid_expense' ? (
                              <Badge variant={row.customerExpense?.voided_at ? 'secondary' : 'default'}>
                                {row.customerExpense?.voided_at ? 'Cancelado' : t.expensePaidByCustomerBadge}
                              </Badge>
                            ) : (
                              <Badge variant={row.is_paid ? 'success' : 'warning'}>
                                {row.is_paid ? t.txnPaid : t.txnPending}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {row.kind === 'transaction' ? (
                              <RowActionsMenu
                                actions={[
                                  { label: t.viewDetails, icon: Eye, onClick: () => setViewingTxn(row.txn!) },
                                  { label: 'Gerar recibo', icon: FileDown, onClick: () => void paymentReceipt.download(row.txn!.id), hidden: !canDownloadPaymentReceipt(row.txn!) },
                                  { label: tCustomers.edit, icon: Edit, variant: 'edit', onClick: () => { setEditingTransaction(row.txn!); setTxnFormOpen(true); } },
                                  { label: tCustomers.delete, icon: Trash2, variant: 'delete', onClick: () => requestDeleteTxn(row.txn!), hidden: !canDeleteFinance },
                                ]}
                              />
                            ) : row.kind === 'charge' ? (
                              <RowActionsMenu actions={chargeMenuActions(row.charge!)} />
                            ) : (
                              <RowActionsMenu actions={[
                                {
                                  label: row.customerExpense?.voided_at || !canManageFinance ? 'Consultar' : tCustomers.edit,
                                  icon: row.customerExpense?.voided_at || !canManageFinance ? Eye : Edit,
                                  variant: row.customerExpense?.voided_at || !canManageFinance ? 'default' : 'edit',
                                  onClick: () => { setEditingCustomerExpense(row.customerExpense!); setCustomerExpenseOpen(true); },
                                },
                                {
                                  label: 'Cancelar registro',
                                  icon: Trash2,
                                  variant: 'delete',
                                  hidden: !canManageFinance || !!row.customerExpense?.voided_at,
                                  onClick: () => setVoidingCustomerExpense(row.customerExpense!),
                                },
                              ]} />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <DataTablePagination page={transactionsPagination.page} totalPages={transactionsPagination.totalPages} totalItems={transactionsPagination.totalItems} from={transactionsPagination.from} to={transactionsPagination.to} pageSize={transactionsPagination.pageSize} onPageChange={transactionsPagination.setPage} onPageSizeChange={transactionsPagination.setPageSize} />
            </CardContent></Card>
          )}
          {isMobile && showCobrancasTab && (
            <FABButton
              icon={<Wallet className="h-5 w-5" />}
              label={t.chargeNewButton}
              onClick={() => setChargeDialogOpen(true)}
            />
          )}
        </div>
      )}

      {activeTab === 'cobrancas' && showCobrancasTab && (() => {
        // chargeStatusLabel/chargeStatusClass e getChargeDescription vivem no
        // corpo do componente (acima) — reaproveitados aqui e na aba Financeiro,
        // que agora também lista cobranças.
        return (
          <div className="space-y-4">
            {/* Cobrança alterada/excluída no gateway com o lançamento do
                Financeiro para trás: mesma faixa persistente da Central. */}
            <ChargeFinanceWarningBanner actions={chargeActions} />
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-widest text-foreground/70">
                {t.chargesHeading}
              </h2>
              <Button
                className="hidden lg:flex"
                onClick={() => setChargeDialogOpen(true)}
              >
                <Wallet className="mr-2 h-4 w-4" />
                {t.chargeNewButton}
              </Button>
            </div>

            {/* Resumo: Em aberto / Recebido */}
            {customerCharges.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                <Card className="bg-card border-border">
                  <CardContent className="p-4 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">{t.chargesSummaryOpen}</span>
                    <span className="text-lg font-bold text-destructive">
                      R$ {formatBRL(chargesSummary.open)}
                    </span>
                  </CardContent>
                </Card>
                <Card className="bg-card border-border">
                  <CardContent className="p-4 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">{t.chargesSummaryReceived}</span>
                    <span className="text-lg font-bold text-success">
                      R$ {formatBRL(chargesSummary.received)}
                    </span>
                  </CardContent>
                </Card>
              </div>
            )}

            {chargesLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : customerCharges.length === 0 ? (
              <EmptyState
                size="compact"
                icon={<DollarSign className="h-10 w-10" />}
                title={t.chargesEmptyTitle}
                description={t.chargesEmptyDesc}
                action={{ label: t.chargeNewButton, onClick: () => setChargeDialogOpen(true) }}
              />
            ) : isMobile ? (
              <div className="rounded-xl border bg-card overflow-hidden">
                {customerCharges.map((charge) => {
                  return (
                    <MobileListItem
                      key={charge.id}
                      actions={chargeItemActions(charge)}
                      title={
                        <span className="truncate">
                          {getChargeDescription(charge)}
                        </span>
                      }
                      subtitle={
                        <span className="text-xs text-muted-foreground">
                          {charge.due_date ? format(new Date(charge.due_date), 'dd/MM/yyyy', { locale: ptBR }) : '-'}
                        </span>
                      }
                      trailing={
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-sm font-semibold">R$ {formatBRL(charge.value)}</span>
                          <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-semibold', chargeStatusClass(charge.status))}>
                            {chargeStatusLabel(charge.status)}
                          </span>
                        </div>
                      }
                    />
                  );
                })}
              </div>
            ) : (
              <Card className={cn(isMobile && 'rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.04)]')}>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableCell className="text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colChargeDesc}</TableCell>
                          <TableCell className="text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colChargeValue}</TableCell>
                          <TableCell className="hidden sm:table-cell text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colChargeDue}</TableCell>
                          <TableCell className="text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colChargeStatus}</TableCell>
                          <TableCell className="text-xs uppercase tracking-wider font-medium text-muted-foreground">{t.colChargeActions}</TableCell>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {customerCharges.map((charge) => {
                          return (
                            <TableRow key={charge.id}>
                              <TableCell>
                                <p className="text-sm font-medium truncate max-w-[180px] leading-tight">
                                  {getChargeDescription(charge)}
                                </p>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm font-semibold">R$ {formatBRL(charge.value)}</span>
                              </TableCell>
                              <TableCell className="hidden sm:table-cell text-sm">
                                {charge.due_date ? format(new Date(charge.due_date), 'dd/MM/yyyy', { locale: ptBR }) : '-'}
                              </TableCell>
                              <TableCell>
                                <span className={cn('inline-flex items-center text-xs px-2 py-0.5 rounded-full font-semibold', chargeStatusClass(charge.status))}>
                                  {chargeStatusLabel(charge.status)}
                                </span>
                              </TableCell>
                              <TableCell>
                                {/* Menu único (copiar link, WhatsApp, checkout,
                                    editar, excluir, estornar). A lista sai de
                                    `chargeMenuActions` — mesma trava da Central
                                    de Cobranças. */}
                                <RowActionsMenu actions={chargeMenuActions(charge)} />
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {isMobile && (
              <FABButton
                icon={<Wallet className="h-5 w-5" />}
                label={t.chargeNewButton}
                onClick={() => setChargeDialogOpen(true)}
              />
            )}
          </div>
        );
      })()}

      {/* Equipment Form Dialog */}
      <EquipmentFormDialog
        open={equipFormOpen}
        onOpenChange={(open) => { setEquipFormOpen(open); if (!open) setEditingEquipment(null); }}
        equipment={editingEquipment}
        onSubmit={async (data: any) => {
          if (editingEquipment) {
            const { data: updated, error } = await supabase.from('equipment').update(data).eq('id', editingEquipment.id).select('id').single();
            if (error) {
              toast({ variant: 'destructive', title: t.equipUpdateError, description: getErrorMessage(error) });
              return;
            }
            queryClient.invalidateQueries({ queryKey: ['equipment'] });
            toast({ title: t.equipUpdated });
            setEditingEquipment(null);
            return updated;
          } else {
            const created = await createEquipment.mutateAsync({ ...data, customer_id: id });
            setEditingEquipment(null);
            return created;
          }
        }}
        customers={customer ? [customer] : []}
        categories={categories}
        isLoading={createEquipment.isPending}
      />

      {/* Delete Equipment Confirmation */}
      <AlertDialog open={!!equipmentToDelete} onOpenChange={(open) => { if (!open) setEquipmentToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteEquipTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.deleteEquipConfirm.replace('{name}', equipmentToDelete?.name ?? '')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCustomers.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteEquipment}
            >
              {tCustomers.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* OS Form Dialog - pre-filled with this customer */}
      <ServiceOrderFormDialog
        open={osFormOpen}
        onOpenChange={setOsFormOpen}
        defaultCustomerId={id}
        onSubmit={async (data: any) => {
          await createServiceOrder.mutateAsync(data);
        }}
        isLoading={createServiceOrder.isPending}
      />

      {/* Task Form Dialog — criar (pré-preenchido com este cliente) ou editar.
          A edição reaproveita a mesma lógica "esta e as futuras" da agenda via
          useTaskSubmit, sem duplicar a regeneração de série. */}
      <TaskFormDialog
        open={taskFormOpen}
        onOpenChange={(open) => { setTaskFormOpen(open); if (!open) setEditingTask(null); }}
        defaultCustomerId={id}
        task={editingTask}
        isLoading={creatingTask}
        onSubmit={async (data: TaskFormData) => {
          setCreatingTask(true);
          try {
            // Em criação a partir da aba, o cliente atual é sempre o vínculo.
            const payload = editingTask ? data : { ...data, customer_id: id || data.customer_id };
            await submitTask(payload, editingTask);
          } finally {
            setCreatingTask(false);
          }
        }}
      />

      {/* Confirmação de exclusão de tarefa (só a ocorrência, não a série) */}
      <AlertDialog open={!!taskToDelete} onOpenChange={(open) => { if (!open) setTaskToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteTaskTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {taskToDelete?.recurrence_group_id ? t.deleteTaskSeries : t.deleteTaskSingle}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCustomers.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTask}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {tCustomers.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Contract Form Dialog - pre-filled with this customer */}
      <ContractFormDialog
        open={contractFormOpen}
        onOpenChange={setContractFormOpen}
        defaultCustomerId={id}
        onCreated={(contractId) => navigate(`/contratos/${contractId}`)}
      />

      {/* Edit Customer Dialog */}
      <CustomerFormDialog
        open={editCustomerOpen}
        onOpenChange={setEditCustomerOpen}
        customer={customer}
        onSubmit={async (data: any) => {
          return updateCustomer.mutateAsync({ id: customer.id, ...data });
        }}
        isLoading={updateCustomer.isPending}
        canManageCreditLimit={canManagePartyCredit}
      />

      {/* Create Opportunity Dialog — cliente da ficha vem travado (B1 do
          overhaul de CRM: formulário completo, não mais a versão reduzida). */}
      <LeadFormDialog
        open={opportunityOpen}
        onOpenChange={setOpportunityOpen}
        presetCustomerId={customer?.id ?? null}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteCustomerTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteCustomerConfirm.replace('{name}', customer.name)}</AlertDialogDescription>
          </AlertDialogHeader>
          {/* O MESMO aviso de fiado que a lista (`Customers.tsx`) já mostra:
              existem DOIS caminhos de exclusão de cliente (a lista e esta
              ficha) e avisar só num deles é pior que não avisar, porque passa
              a sensação de que "quando tem dívida o sistema avisa".
              Fora do `AlertDialogDescription` de propósito: aquele é um `<p>`
              e banner dentro de `<p>` é HTML inválido. `customerId` nulo com o
              diálogo fechado pra não consultar saldo à toa. Sem o módulo PDV o
              componente devolve `null` antes de qualquer consulta. */}
          <CustomerDeleteDebtNotice customerId={deleteConfirmOpen ? customer.id : null} />
          <AlertDialogFooter>
            <AlertDialogCancel>{tCustomers.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                await deleteCustomer.mutateAsync(customer.id);
                navigate('/clientes');
              }}
            >
              {tCustomers.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Contact Form Dialog */}
      <ContactFormDialog
        open={contactFormOpen}
        onOpenChange={(open) => { setContactFormOpen(open); if (!open) setEditingContact(null); }}
        contact={editingContact}
        onSubmit={async (data) => {
          if (editingContact) {
            await updateContact.mutateAsync({ ...data, id: editingContact.id });
          } else {
            await createContact.mutateAsync({ customer_id: id!, ...data });
          }
        }}
        isLoading={createContact.isPending || updateContact.isPending}
      />

      {/* Delete Contact Confirmation */}
      <AlertDialog open={!!deleteContactId} onOpenChange={(open) => { if (!open) setDeleteContactId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteContactTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteContactConfirm}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCustomers.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (deleteContactId) {
                  await deleteContact.mutateAsync(deleteContactId);
                  setDeleteContactId(null);
                }
              }}
            >
              {tCustomers.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Preview da foto do cliente */}
      <ImagePreviewModal
        src={previewImage || ''}
        alt={customer.name}
        open={!!previewImage}
        onClose={() => setPreviewImage(null)}
      />

      {/* Editar cobrança + confirmar exclusão: MESMOS diálogos da Central de
          Cobranças (`useChargeActions`), com as mesmas travas. */}
      <ChargeActionDialogs actions={chargeActions} />

      <Dialog open={!!whatsappRecipientPicker} onOpenChange={(open) => { if (!open) setWhatsappRecipientPicker(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Escolher destinatário financeiro</DialogTitle>
            <DialogDescription>
              Esta cobrança possui mais de um destinatário autorizado. Escolha para quem abrir a mensagem.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {whatsappRecipientPicker?.recipients.map((recipient) => (
              <Button
                key={`${recipient.kind}:${recipient.contactId ?? 'primary'}`}
                variant="outline"
                className="h-auto min-h-12 w-full justify-start px-3 py-2 text-left"
                onClick={async () => {
                  let currentRecipient = recipient;
                  if (hasWhatsapp) {
                    try {
                      const [routeSnapshot, contactsSnapshot] = await Promise.all([
                        customerWhatsappRoutes.refetch(),
                        refetchCustomerContacts(),
                      ]);
                      if (contactsSnapshot.error) throw contactsSnapshot.error;
                      const current = resolveCustomerWhatsappRecipients(
                        routeSnapshot.routes.find((route) => route.category === 'billing'),
                        {
                          name: customer.name,
                          phone: customer.celular?.trim() || customer.phone?.trim(),
                        },
                        contactsSnapshot.data ?? [],
                        routeSnapshot.optedOutPhones,
                        countryCode,
                      ).recipients.find((candidate) => candidate.kind === recipient.kind
                        && candidate.contactId === recipient.contactId);
                      if (!current) {
                        toast({
                          variant: 'destructive',
                          title: 'Destinatário não está mais disponível',
                          description: 'A configuração mudou. Abra novamente o envio para escolher um destinatário atual.',
                        });
                        setWhatsappRecipientPicker(null);
                        return;
                      }
                      currentRecipient = current;
                    } catch {
                      toast({
                        variant: 'destructive',
                        title: 'Não foi possível confirmar o destinatário financeiro',
                        description: 'Tente novamente antes de abrir a mensagem para evitar o envio ao contato errado.',
                      });
                      return;
                    }
                  }
                  const link = buildWhatsAppLink(currentRecipient.phone, whatsappRecipientPicker.message, countryCode);
                  if (link) {
                    window.open(link, '_blank', 'noopener,noreferrer');
                  } else {
                    toast({
                      variant: 'destructive',
                      title: 'Telefone do destinatário inválido',
                      description: 'Revise o número configurado na ficha do cliente.',
                    });
                  }
                  setWhatsappRecipientPicker(null);
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{recipient.name}</span>
                  <span className="block text-xs text-muted-foreground">{formatCustomerPhone(recipient.phone)}</span>
                </span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <CustomerTransactionDetailModal
        open={!!viewingTxn}
        onOpenChange={(open) => { if (!open) setViewingTxn(null); }}
        transaction={viewingTxn}
      />

      {/* Editar lançamento — mesmo formulário do Financeiro geral (src/pages/Finance.tsx) */}
      <TransactionFormDialog
        open={txnFormOpen}
        onOpenChange={(open) => { setTxnFormOpen(open); if (!open) setEditingTransaction(null); }}
        transaction={editingTransaction}
        onSubmit={handleTxnSubmit}
        isLoading={createTransaction.isPending || updateTransaction.isPending || deleteTransaction.isPending}
        defaultType={editingTransaction?.transaction_type ?? 'saida'}
        prefill={!editingTransaction && id ? { customer_id: id, transaction_type: 'saida' } : undefined}
        lockCustomer={!editingTransaction}
      />

      <CustomerExpenseDialog
        open={customerExpenseOpen}
        onOpenChange={(open) => {
          setCustomerExpenseOpen(open);
          if (!open) setEditingCustomerExpense(null);
        }}
        expense={editingCustomerExpense}
        readOnly={!!editingCustomerExpense && (!canManageFinance || !!editingCustomerExpense.voided_at)}
        onSubmit={handleCustomerExpenseSubmit}
        isLoading={createCustomerPaidExpense.isPending || updateCustomerPaidExpense.isPending}
      />

      <AlertDialog open={!!voidingCustomerExpense} onOpenChange={(open) => { if (!open) setVoidingCustomerExpense(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar este gasto?</AlertDialogTitle>
            <AlertDialogDescription>
              O registro continuará visível no histórico como cancelado e não poderá ser reativado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={voidCustomerPaidExpense.isPending}
              onClick={async () => {
                if (!voidingCustomerExpense) return;
                await voidCustomerPaidExpense.mutateAsync(voidingCustomerExpense.id);
                setVoidingCustomerExpense(null);
              }}
            >
              {voidCustomerPaidExpense.isPending ? 'Cancelando...' : 'Cancelar registro'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Excluir lançamento — mesma checagem de relacionados do Financeiro geral */}
      <RelatedTransactionsDialog
        open={!!pendingDeleteTxn}
        onOpenChange={(open) => { if (!open) { setPendingDeleteTxn(null); setPendingDeleteRelated([]); setPendingDeleteQuote(null); } }}
        transaction={pendingDeleteTxn}
        related={pendingDeleteRelated}
        linkedQuote={pendingDeleteQuote}
        mode="delete"
        onConfirm={confirmDeleteTxn}
        isProcessing={isDeletingTxn}
      />

      {showCobrancasTab && (
        <ChargeDialog
          open={chargeDialogOpen}
          onOpenChange={setChargeDialogOpen}
          presetCustomerId={id}
          lockCustomer
        />
      )}

      {/* AlertDialog de confirmação de estorno */}
      <AlertDialog
        open={!!refundConfirmChargeId}
        onOpenChange={(open) => { if (!open) setRefundConfirmChargeId(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.chargeRefundDialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.chargeRefundDialogDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={refundCharge.isPending}>{t.chargeRefundCancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={refundCharge.isPending}
              onClick={handleConfirmRefund}
            >
              {refundCharge.isPending ? (
                <RotateCcw className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              {t.chargeRefundConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Rota `/clientes/:id` no CELULAR: a ficha ocupa a tela inteira. */
export default function CustomerDetail() {
  return <CustomerDetailContent />;
}
