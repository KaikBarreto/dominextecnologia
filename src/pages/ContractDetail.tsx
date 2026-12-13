import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BrandedQRCode } from '@/components/BrandedQRCode';
import { useBrandedQrConfig } from '@/hooks/useBrandedQrConfig';
import { ChevronLeft, ScrollText, Calendar, CheckCircle, Clock, ExternalLink, SkipForward, Repeat, DollarSign, Plus, Loader2, Pencil, Trash2, MoreVertical, RefreshCw, MoreHorizontal, Check, Eye, EyeOff, Copy, ShieldCheck, Printer, Info, FileText, Wrench, ClipboardCheck, XCircle, CreditCard, AlertTriangle, Megaphone, Link2, Files } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useContractPublicToken, useRegeneratePmocToken, useResolveContractId } from '@/hooks/usePmocPortal';
import { buildPmocPortalUrl } from '@/utils/pmocPortalApi';
import { ContractPortalSectionsCard } from '@/components/contracts/ContractPortalSectionsCard';
import type { Json } from '@/integrations/supabase/types';
import {
  parseContractPortalSections,
  type ContractPortalSectionKey,
  type ContractPortalSections,
  type ContractPortalSectionState,
} from '@/lib/contractPortalSections';
import { useCustomerPortalSettings } from '@/hooks/useCustomerPortalSettings';
import { isUuid, buildSlugSegment } from '@/utils/prettyLinks';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { useTableSort } from '@/hooks/useTableSort';
import { getErrorMessage } from '@/utils/errorMessages';
import { SortableTableHead } from '@/components/ui/SortableTableHead';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/DatePicker';
import { Textarea } from '@/components/ui/textarea';
import { NumericInput } from '@/components/ui/numeric-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ContractFormDialog } from '@/components/contracts/ContractFormDialog';
import { ContractEnvironmentsTab } from '@/components/contracts/ContractEnvironmentsTab';
import { ContractMaintenancePlanDocument } from '@/components/contracts/ContractMaintenancePlanDocument';
import { ContractVisitsReport } from '@/components/contracts/ContractVisitsReport';
import { ContractAttachmentsSection } from '@/components/contracts/ContractAttachmentsSection';
import { SettingsSidebarLayout, type SettingsTab } from '@/components/SettingsSidebarLayout';
import { PmocContractDocsTab } from '@/components/pmoc/PmocContractDocsTab';
import { PmocContractCronogramaTab } from '@/components/pmoc/PmocContractCronogramaTab';
import { PmocExecutionHistoryTab } from '@/components/pmoc/PmocExecutionHistoryTab';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { useContractDetail, isActiveContractOS } from '@/hooks/useContractDetail';
import { useContracts, getFrequencyLabel, type ContractServiceOrder } from '@/hooks/useContracts';
import { useServiceOrderActivities, freqCodeShortLabel } from '@/hooks/useServiceOrderActivities';
import { osStatusLabels, type OsStatus, type ServiceOrder, type ServiceOrderScheduleSlot } from '@/types/database';
import { RowActionsMenu } from '@/components/ui/RowActionsMenu';
import { useFinancial } from '@/hooks/useFinancial';
import { useFinancialAccounts } from '@/hooks/useFinancialAccounts';
import { CategorySelectField } from '@/components/financial/CategorySelectField';
import { CostCenterSelect } from '@/components/financial/CostCenterSelect';
import { useCostCenters } from '@/hooks/useCostCenters';
import { filterAccountsForReceivable } from '@/lib/financial-account-filter';
import { useCompanyModules } from '@/hooks/useCompanyModules';
import { useTenantPaymentAccount } from '@/hooks/useTenantPaymentAccount';
import { useTenantSubscriptions, type TenantSubscription } from '@/hooks/useTenantSubscriptions';
import { SubscriptionDialog } from '@/components/financial/SubscriptionDialog';
import { ChargeDialog } from '@/components/financial/ChargeDialog';
import { buildCheckoutUrl } from '@/hooks/useTenantCharges';
import { useContractInstallmentCharges, type ContractInstallmentCharge } from '@/hooks/useContractInstallmentCharges';
import {
  getInstallmentChargeAvailability,
  getInstallmentValueEditPolicy,
  resolveChargeDueDate,
  splitInstallmentsByValueLock,
  type InstallmentChargeBlockReason,
} from '@/lib/contract-installment-charge';
import {
  CONSECUTIVE_FAILURES_TO_ABORT,
  MAX_CHARGES_PER_BATCH,
  batchFailureLabel,
  countSkipReasons,
  partitionInstallmentsForBatch,
  shouldAbortBatch,
  type BatchFailure,
  type BatchRunResult,
} from '@/lib/contractChargeBatch';
import { useTenantCharges } from '@/hooks/useTenantCharges';
import { contractFrequencyToCycle } from '@/utils/contractBillingCycle';
import { PortalCallsPanel } from '@/components/service-orders/PortalCallsPanel';
import { usePortalCalls } from '@/hooks/usePortalCalls';
import { ServiceOrderFormDialog, type ServiceOrderFormData } from '@/components/service-orders/ServiceOrderFormDialog';
import { OsPmocDocumentsDialog } from '@/components/service-orders/OsPmocDocumentsDialog';
import { canGenerateOsPmocDocuments } from '@/lib/osPmocDocuments';
import { LinkExistingServiceOrderDialog } from '@/components/service-orders/LinkExistingServiceOrderDialog';
import { ScheduleConflictDialog } from '@/components/schedule/ScheduleConflictDialog';
import { isScheduleConflictError, type ScheduleConflictError } from '@/lib/scheduleBooking';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { format, isBefore, parseISO, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { formatBRL } from '@/utils/currency';
import {
  buildRepetitionPlan,
  repetitionTotal,
  MAX_REPETITION_COUNT,
  MIN_TRANSACTION_YEAR,
  MAX_TRANSACTION_YEAR_AHEAD,
  isTransactionYearInRange,
} from '@/lib/finance-installments';
import {
  FINANCE_FREQUENCY_MONTHS,
  buildContractFinanceRule,
  resolveContractBillingRule,
  continuousInitialCount,
  continuousLastDueDate,
  contractInstallmentDescription,
  nextNonRetroactiveDue,
} from '@/lib/contract-billing';
import {
  buildContractNfseAutoRule,
  isValidNfseAutoDay,
  nfseAutoDayRequired,
  type ContractNfseAutoRule,
  type ContractNfseAutoTrigger,
} from '@/lib/contract-nfse-auto';
import {
  classifyContractNfseAutoReadiness,
  type NfseAutoReadinessSubscription,
  type NfseAutoReadinessTransaction,
} from '@/lib/nfse-auto-readiness';
import { useNfseAutoReadiness } from '@/hooks/useNfseAutoJobs';
import { useServiceTypes } from '@/hooks/useServiceTypes';
import { TaxCodeCombobox } from '@/components/fiscal/TaxCodeCombobox';
import { LabeledSwitch } from '@/components/ui/labeled-switch';
import { EmptyState } from '@/components/mobile/EmptyState';
import { todayInTz, dateInTz } from '@/lib/timezone';
import { formatCustomerAddress, type CustomerAddressParts } from '@/lib/customerAddress';
import { useDataPagination } from '@/hooks/useDataPagination';
import { DataTablePagination } from '@/components/ui/DataTablePagination';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { formatMoney } from '@/lib/format';
import { MESSAGES } from '@/lib/i18n/messages';
import { readPastedCents } from '@/lib/money-paste-mask';
import { useServiceOrders } from '@/hooks/useServiceOrders';
import { normalizeServiceOrderSchedulePlan } from '@/lib/serviceOrderSchedule';
import { assertRowsAffected } from '@/lib/supabaseMutation';

/** Parse a YYYY-MM-DD string as a local date (avoids UTC-offset shift) */
function parseLocalDate(dateStr: string): Date {
  return parseISO(dateStr + 'T12:00:00');
}

function occurrenceScheduleDates(order: ContractServiceOrder): string[] {
  return normalizeServiceOrderSchedulePlan({
    scheduled_date: order.scheduled_date,
    scheduled_time: order.scheduled_time ?? '08:00',
    duration_minutes: order.duration_minutes ?? 120,
    schedule_plan: order.schedule_plan ?? [],
  } as Pick<ServiceOrder, 'scheduled_date' | 'scheduled_time' | 'duration_minutes' | 'schedule_plan'>)
    .map(slot => slot.date);
}

/** Hoje em yyyy-mm-dd no fuso LOCAL (toISOString sozinho vira o dia no Brasil). */
function todayISODate(): string {
  const d = new Date();
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}

/**
 * Serialização ESTÁVEL da regra de NFS-e automática (sempre as mesmas 8
 * chaves, na mesma ordem — `ContractNfseAutoRule`). Usada tanto pro valor que
 * ACABOU de vir do banco (hidratação) quanto pro valor local (dirty-check do
 * autosave): comparar os dois JSON.stringify é o que decide "mudou de fato"
 * sem reimplementar a comparação campo a campo duas vezes.
 */
function nfseAutoSnapshot(rule: ContractNfseAutoRule): string {
  return JSON.stringify(rule);
}

const STATUS_VARIANTS: Record<string, 'success' | 'outline' | 'destructive' | 'secondary'> = {
  active: 'success',
  paused: 'outline',
  cancelled: 'destructive',
  expired: 'secondary',
};

// Variante de Badge por status REAL da OS. Labels vêm de `osStatusLabels`
// (fonte canônica compartilhada com a tela de Ordens de Serviço). Não há um
// mapa de variante de Badge compartilhado no codebase (DaySchedule usa
// variantes base; TechnicianOS usa semânticas), então fixamos aqui as cores
// semânticas coerentes com o resto do app.
const OS_STATUS_VARIANT: Record<OsStatus, 'success' | 'info' | 'warning' | 'destructive' | 'outline'> = {
  agendada: 'outline',
  pendente: 'outline',
  a_caminho: 'info',
  em_andamento: 'info',
  pausada: 'warning',
  concluida: 'success',
  cancelada: 'destructive',
};

// Labels traduzidas dentro do componente (hook-driven). Ver uso abaixo.
// O mapa em si mora em @/lib/contract-billing: é o MESMO da etapa Financeiro
// do wizard e o que alimenta a conta do lote inicial da cobrança contínua.
const FREQUENCY_MONTHS = FINANCE_FREQUENCY_MONTHS;

// Autosave da "Nota fiscal automática" (bloco NFS-e da aba Financeiro) — mesmo
// atraso e mesmo molde de guardas (loadedRef/hydratingRef/lastSavedRef) do
// autosave de Configurações → Regional (SettingsRegionalContent.tsx).
const NFSE_AUTO_SAVE_DELAY_MS = 700;

export default function ContractDetail() {
  const isMobile = useIsMobile();
  const { locale, currency, timezone } = useAppLocaleContext();
  const nfseAutoReadinessQuery = useNfseAutoReadiness(timezone);
  const money = (value: number) => formatMoney(value, currency, locale);
  const tContracts = MESSAGES[locale].app.pmoc.contracts;
  const td = MESSAGES[locale].app.pmoc.contractDetail;
  const fin = MESSAGES[locale].app.finance;
  // Copy da cobrança contínua: a MESMA da etapa Financeiro do wizard.
  const tCont = MESSAGES[locale].app.contracts.continuousBilling;
  // Copy do bloco "Nota fiscal automática" — mesmo namespace de continuousBilling
  // (conceito compartilhável, não exclusivo do wizard).
  const tNfseAuto = MESSAGES[locale].app.contracts.nfseAuto;

  const FREQUENCY_OPTIONS = useMemo(
    () => Object.entries(FREQUENCY_MONTHS).map(([value, months]) => ({
      value,
      months,
      label: (td.financial.frequencyOptions as Record<string, string>)[value] ?? value,
    })),
    [td.financial.frequencyOptions],
  );

  const STATUS_LABELS = {
    active: { label: tContracts.status.active, variant: STATUS_VARIANTS.active },
    paused: { label: tContracts.status.paused, variant: STATUS_VARIANTS.paused },
    cancelled: { label: tContracts.status.cancelled, variant: STATUS_VARIANTS.cancelled },
    expired: { label: tContracts.status.expired, variant: STATUS_VARIANTS.expired },
  } as const;
  // O param da rota pode ser UUID antigo OU `slug-do-nome-<codigo>` (link
  // amigável). `useResolveContractId` devolve sempre o id real do contrato.
  const { id: routeParam } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { id, isResolving: isResolvingId } = useResolveContractId(routeParam);
  const { contract, isLoading, cancelOccurrenceOs, linkExistingServiceOrder, stats, linkedTransactions, isLoadingTransactions } = useContractDetail(id);
  const contractPortalCalls = usePortalCalls({ contractId: id, enabled: Boolean(id) });
  const {
    serviceOrders,
    isLoading: isLoadingServiceOrders,
    error: serviceOrdersError,
    updateServiceOrder,
  } = useServiceOrders();
  const { createTransactionsBatch } = useFinancial();
  const { activeCostCenters } = useCostCenters();
  const { accounts } = useFinancialAccounts();
  const { settings: companySettings } = useCompanySettings();
  const qrConfig = useBrandedQrConfig();

  // Aba ativa do contrato. Chamados fica separado de Ocorrências: ocorrência é
  // visita prevista pelo contrato; chamado é solicitação reativa vinda do portal.
  const [pmocTab, setPmocTab] = useState<'overview' | 'equipamentos' | 'ocorrencias' | 'chamados' | 'historico' | 'financeiro' | 'documentos' | 'cronograma'>('overview');
  const [planningOccurrenceId, setPlanningOccurrenceId] = useState<string | null>(null);
  const [pmocDocumentsOsId, setPmocDocumentsOsId] = useState<string | null>(null);
  const [showLinkExistingOrder, setShowLinkExistingOrder] = useState(false);
  const planningOccurrence = useMemo<ServiceOrder | null>(
    () => serviceOrders.find(order => order.id === planningOccurrenceId) ?? null,
    [planningOccurrenceId, serviceOrders],
  );

  const { deleteContract, applyFinancialLinksToContractParcels, renewContract, updateContractFinanceRule, updateContractNfseAutoRule } = useContracts();
  // Tipos de serviço — só pra resolver a HERANÇA dos dados fiscais exibida no
  // bloco "Nota fiscal automática" (placeholder/texto de apoio). A resolução
  // real (qual valor a nota usa) é feita no banco por `nfse_auto_claim`, nunca
  // recalculada aqui.
  const { serviceTypes } = useServiceTypes();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [showReceivableModal, setShowReceivableModal] = useState(false);
  // Documento "Plano de Manutenção" (Fase C) — overlay de impressão. Só contrato
  // comum (PMOC tem a aba Documentos própria). Abre/fecha por estado local.
  const [showMaintenancePlan, setShowMaintenancePlan] = useState(false);
  // Documento "Relatório de Visitas" (retrospectivo) — overlay de impressão.
  // Só contrato comum. Abre/fecha por estado local.
  const [showVisitsReport, setShowVisitsReport] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showRenewDialog, setShowRenewDialog] = useState(false);
  // Quantos meses estender no clique de "Renovar / Estender" (default 12).
  const [renewExtraMonths, setRenewExtraMonths] = useState(12);
  const [showEditForm, setShowEditForm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);
  const [renewalConflict, setRenewalConflict] = useState<ScheduleConflictError | null>(null);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [recDescription, setRecDescription] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDueDate, setRecDueDate] = useState('');
  const [recFrequency, setRecFrequency] = useState('unica');
  const [recInstallments, setRecInstallments] = useState('1');
  const [recAccountId, setRecAccountId] = useState('');
  const [recCategory, setRecCategory] = useState('');
  const [recCostCenterId, setRecCostCenterId] = useState<string | null>(null);
  const [recSaving, setRecSaving] = useState(false);
  // Cobrança CONTÍNUA (janela rolante) no contrato que JÁ existe. É a saída do
  // buraco de produção: a etapa Financeiro só roda na CRIAÇÃO, então quem não
  // marcou "gerar cobrança" na hora ficava sem parcela e sem caminho.
  const [recContinuous, setRecContinuous] = useState(false);
  const [showContinuousEdit, setShowContinuousEdit] = useState(false);
  const [showContinuousOff, setShowContinuousOff] = useState(false);
  const [contEditFrequency, setContEditFrequency] = useState('mensal');
  const [contEditAnchor, setContEditAnchor] = useState('');
  const [contSaving, setContSaving] = useState(false);

  // ── Nota fiscal automática (NFS-e por contrato) — bloco próprio da aba
  // Financeiro, autosave com debounce (decisão do Tech Lead: aqui é o único
  // lugar que configura isto, porque a automação nasce DESLIGADA por lei e só
  // faz sentido ligar com o contrato já existindo e o tipo de serviço já
  // escolhido). Mesmo molde de guardas do autosave de Configurações → Regional
  // (SettingsRegionalContent.tsx): loadedRef/hydratingRef/lastSavedRef evitam
  // que o refetch automático da tela (refetchOnWindowFocus/refetchOnMount)
  // apague uma edição em andamento.
  const [nfseEnabled, setNfseEnabled] = useState(false);
  const [nfseTrigger, setNfseTrigger] = useState<ContractNfseAutoTrigger>('dia_fixo');
  const [nfseDay, setNfseDay] = useState('');
  const [nfseDescription, setNfseDescription] = useState('');
  const [nfseCodigoServico, setNfseCodigoServico] = useState('');
  const [nfseCodigoTribMun, setNfseCodigoTribMun] = useState('');
  const [nfseCodigoNbs, setNfseCodigoNbs] = useState('');
  const [nfseIssAliquota, setNfseIssAliquota] = useState('');
  const [nfseDirty, setNfseDirty] = useState(false);
  const nfseLoadedRef = useRef(false);
  const nfseHydratingRef = useRef(false);
  const nfseLastSavedRef = useRef<string>('');
  const nfseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "Aplicar conta/categoria a todas as parcelas" (contratos antigos sem vínculo).
  const [showApplyLinksModal, setShowApplyLinksModal] = useState(false);
  const [applyAccountId, setApplyAccountId] = useState('');
  const [applyCategory, setApplyCategory] = useState('');
  const [applySaving, setApplySaving] = useState(false);
  const [editingRecTransaction, setEditingRecTransaction] = useState<any>(null);
  const [showEditRecModal, setShowEditRecModal] = useState(false);
  const [editRecDescription, setEditRecDescription] = useState('');
  const [editRecAmount, setEditRecAmount] = useState('');
  const [editRecDueDate, setEditRecDueDate] = useState('');
  const [editRecSaving, setEditRecSaving] = useState(false);
  const [showBulkEditPrompt, setShowBulkEditPrompt] = useState(false);
  const [pendingEditData, setPendingEditData] = useState<any>(null);
  const [deletingRecId, setDeletingRecId] = useState<string | null>(null);
  // ── Seleção múltipla das parcelas (excluir / editar em massa) ──
  // Guarda IDS, nunca índices: a seleção precisa sobreviver à paginação (o
  // contrato de 48 parcelas não cabe numa página) e a qualquer reordenação.
  const [selectedRecIds, setSelectedRecIds] = useState<Set<string>>(new Set());
  const [showBulkDeleteRec, setShowBulkDeleteRec] = useState(false);
  // Aceite explícito exigido quando a seleção tem parcela JÁ RECEBIDA.
  const [bulkDeletePaidAck, setBulkDeletePaidAck] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [showBulkEditRec, setShowBulkEditRec] = useState(false);
  const [bulkEditAmount, setBulkEditAmount] = useState('');
  const [bulkEditAccountId, setBulkEditAccountId] = useState('');
  const [bulkEditCategory, setBulkEditCategory] = useState('');
  const [bulkEditSaving, setBulkEditSaving] = useState(false);
  // OS (visita) que o gestor pediu pra cancelar via botão "Pular".
  // Guarda o id da OS até a confirmação no AlertDialog.
  const [cancelingOsId, setCancelingOsId] = useState<string | null>(null);

  // Portal do Contrato — aparece em TODO contrato (PMOC ou não). O token público
  // é gerado pra todo contrato e nunca nulado. PMOC ganha extras (liberação de
  // documentos via aba Documentos); contrato comum tem só QR + link + toggle.
  // ── Módulo Cobranças + conta de recebimento ────────────────────────────────
  const { hasModule } = useCompanyModules();
  const hasCobrancas = hasModule('cobrancas');
  const { isActive: isPaymentActive } = useTenantPaymentAccount();

  // ── Assinatura recorrente vinculada ao contrato ───────────────────────────
  // Filtra diretamente por source_type='contract' + source_id=contract.id.
  // Habilitado só quando o contrato já estiver carregado.
  const contractSubscriptions = useTenantSubscriptions(
    id ? { sourceType: 'contract', sourceId: id } : undefined,
  );
  // Assinatura "viva" = qualquer status diferente de 'cancelled'.
  const activeContractSubscription = useMemo<TenantSubscription | null>(() => {
    return contractSubscriptions.subscriptions.find(
      (s) => s.status !== 'cancelled',
    ) ?? null;
  }, [contractSubscriptions.subscriptions]);

  // Estado local — dialog de ativar faturamento e confirm de cancelamento.
  const [showBillingDialog, setShowBillingDialog] = useState(false);
  const [billingCancelTarget, setBillingCancelTarget] = useState<TenantSubscription | null>(null);

  const { hasRole, hasPermission, isAdminOrGestor, hasPermissionRecord } = useAuth();
  const canPlanOccurrences = isAdminOrGestor() || hasPermission('fn:edit_os');
  const canLinkExistingOrder = isAdminOrGestor()
    || hasRole('super_admin')
    || hasPermission('fn:manage_contracts');
  // Excluir parcela/recebível é DELETE em financial_transactions → mesma
  // permissão da tela de Financeiro (`fn:delete_finance`).
  // Espelha `public.can_delete_finance` (RLS de DELETE em financial_transactions):
  // admin/gestor sempre; para os demais, SÓ com registro em user_permissions
  // contendo a permissão (ou o curinga '*'). O fallback legado do
  // `hasPermission` (sem registro => libera por ter qualquer role) NÃO vale
  // aqui: mostraria o botão pra quem o banco recusa. UX; a trava é a RLS.
  const canDeleteFinance = isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:delete_finance'));
  const canGeneratePmocDocuments = (order: Pick<ServiceOrder, 'status' | 'entry_type'>) =>
    canGenerateOsPmocDocuments(order, companySettings?.segments, companySettings?.segment);
  const isPmoc = (contract as any)?.is_pmoc === true;
  const canRegenerateToken =
    hasRole('admin' as any) || hasRole('gestor' as any) || hasRole('super_admin' as any);
  const { data: publicToken } = useContractPublicToken(id);
  const regenerateToken = useRegeneratePmocToken();
  const [showRegenerateDialog, setShowRegenerateDialog] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  // Link amigável do portal: `…/contrato/unidade/<slug>-<codigo>`. Fallback pro
  // token antigo (32hex) quando o código curto ainda não estiver disponível.
  const portalUrl = publicToken?.shortCode
    ? buildPmocPortalUrl({ shortCode: publicToken.shortCode, name: publicToken.name })
    : publicToken?.token
      ? buildPmocPortalUrl(publicToken.token)
      : null;

  // Auto-canonical: assim que o contrato carrega, se a URL interna não estiver
  // no formato bonito (`slug-<codigo>`), reescreve a barra de endereço sem
  // recarregar. Faz QUALQUER link antigo (UUID) virar bonito, sem caçar todos
  // os navigate() espalhados. Links antigos continuam ABRINDO — só normalizamos.
  useEffect(() => {
    const shortCode = (contract as any)?.public_short_code as string | undefined;
    if (!contract || !shortCode || isResolvingId) return;
    const pretty = buildSlugSegment([(contract as any)?.name], shortCode, 'contrato');
    if (routeParam !== pretty) {
      navigate(`/contratos/${pretty}`, { replace: true });
    }
  }, [contract, routeParam, isResolvingId, navigate]);

  // Toggle "Portal Público" (público/privado) — espelha o CustomerDetail.
  // Lê/grava contracts.portal_is_public (cast `as any`: types.ts não regenerado).
  // Default ligado (true) quando ausente/null.
  const [portalIsPublic, setPortalIsPublic] = useState(true);
  const [updatingPortalVisibility, setUpdatingPortalVisibility] = useState(false);
  useEffect(() => {
    if (contract) {
      setPortalIsPublic((contract as any).portal_is_public !== false);
    }
  }, [contract]);

  const handleTogglePortalPublic = async (next: boolean) => {
    if (!id) return;
    const prev = portalIsPublic;
    setPortalIsPublic(next); // otimista
    setUpdatingPortalVisibility(true);
    let error: unknown = null;
    try {
      assertRowsAffected(
        await supabase
          .from('contracts')
          .update({ portal_is_public: next } as any, { count: 'exact' })
          .eq('id', id),
        'update',
      );
    } catch (e) {
      error = e;
    }
    setUpdatingPortalVisibility(false);
    if (error) {
      setPortalIsPublic(prev); // rollback
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(error) });
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['contract-detail', id] });
    toast({ title: next ? td.overview.portalActivated : td.overview.portalRequiresLogin });
  };

  // ── Seções do portal (3 estados por seção) ────────────────────────────────
  // Grava direto em `contracts.portal_sections` por UPDATE, exatamente como o
  // `portal_is_public` acima: a RLS de `contracts` é tenant-scoped e cobre.
  // Sem RPC nova. Auto-save por clique (otimista + rollback), sem botão salvar.
  const [portalSections, setPortalSections] = useState<ContractPortalSections>({});
  const [savingPortalSections, setSavingPortalSections] = useState(false);
  useEffect(() => {
    if (contract) {
      setPortalSections(
        parseContractPortalSections((contract as { portal_sections?: unknown }).portal_sections),
      );
    }
  }, [contract]);

  // A senha deste portal é a do Portal do Cliente DONO do contrato. Sem senha
  // configurada lá, "Com senha" fica desabilitado (senão o tenant tranca a
  // seção e ninguém consegue abrir).
  const { settings: ownerPortalSettings, isLoading: ownerPortalLoading } =
    useCustomerPortalSettings(contract?.customer_id ?? null, !!contract?.customer_id);

  const handleChangePortalSection = async (
    key: ContractPortalSectionKey,
    state: ContractPortalSectionState,
  ) => {
    if (!id) return;
    const prev = portalSections;
    // Chave AUSENTE = 'free': guardamos o jsonb enxuto, sem lixo, e um contrato
    // "todo livre" volta a ser literalmente `{}` (o default da coluna).
    const next: ContractPortalSections = { ...prev };
    if (state === 'free') delete next[key];
    else next[key] = state;
    setPortalSections(next); // otimista
    setSavingPortalSections(true);
    let error: unknown = null;
    try {
      assertRowsAffected(
        await supabase
          .from('contracts')
          // `portal_sections` já está no types.ts (migration 20261021160000), então
          // aqui não precisa do `as any` que o `portal_is_public` acima ainda usa.
          .update({ portal_sections: next as unknown as Json }, { count: 'exact' })
          .eq('id', id),
        'update',
      );
    } catch (e) {
      error = e;
    }
    setSavingPortalSections(false);
    if (error) {
      setPortalSections(prev); // rollback
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(error) });
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['contract-detail', id] });
  };

  const handleCopyPortalLink = async () => {
    if (!portalUrl) return;
    try {
      await navigator.clipboard.writeText(portalUrl);
      toast({ title: td.overview.portalCopied, description: td.overview.portalCopiedDesc });
    } catch {
      toast({
        variant: 'destructive',
        title: td.overview.portalCopyFailed,
        description: td.overview.portalCopyFailedDesc,
      });
    }
  };

  const handlePrintQrCode = async () => {
    if (!id) return;
    setDownloadingQr(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const accessToken = session.session?.access_token;
      if (!accessToken) throw new Error(td.toasts.sessionExpired);

      const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
      if (!supabaseUrl) throw new Error(td.toasts.envNotConfigured);

      const res = await fetch(
        `${supabaseUrl}/functions/v1/generate-pmoc-qr-pdf?contract_id=${encodeURIComponent(id)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (!res.ok) {
        // Edge function pode ainda não existir (Onda B em fase de Database).
        // Mensagem amigável ao gestor enquanto isso.
        if (res.status === 404) {
          throw new Error(td.toasts.qrPending);
        }
        throw new Error(td.toasts.qrFailed);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pmoc-qr-${contract?.name ?? 'contrato'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: td.toasts.qrError,
        description: getErrorMessage(err),
      });
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleRegenerateToken = async () => {
    if (!id) return;
    try {
      await regenerateToken.mutateAsync(id);
      setShowRegenerateDialog(false);
    } catch {
      // Toast já exibido pelo hook.
    }
  };

  // Sticky bar mobile: aparece quando o header da tela sai do viewport.
  // Sensação de navigation bar nativa iOS (mantém contexto ao rolar).
  const headerSentinelRef = useRef<HTMLDivElement | null>(null);
  const [headerOffscreen, setHeaderOffscreen] = useState(false);
  useEffect(() => {
    if (!isMobile) {
      setHeaderOffscreen(false);
      return;
    }
    const sentinel = headerSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setHeaderOffscreen(!entry.isIntersecting),
      { rootMargin: '0px', threshold: 0 },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [isMobile]);

  // Visitas do contrato = OSs reais ordenadas pela referencia contratual.
  // "#N" é DERIVADO (index + 1) — não existe occurrence_number em service_orders.
  // Anexamos `occurrence_number` derivado a cada OS pra preservar a UI/sort/print
  // existentes sem reescrever a coluna "#".
  const sortedOccurrences = useMemo<(ContractServiceOrder & { occurrence_number: number })[]>(() => {
    const orders = (contract?.service_orders || []).filter(order =>
      order.origin === 'contract'
      || (!!order.contract_reference_date && !!order.contract_visit_customized_at)
    ).sort((a, b) => {
      const referenceA = a.contract_reference_date ?? a.scheduled_date;
      const referenceB = b.contract_reference_date ?? b.scheduled_date;
      const da = referenceA ? parseISO(referenceA).getTime() : 0;
      const db = referenceB ? parseISO(referenceB).getTime() : 0;
      return da - db || (a.order_number - b.order_number);
    });
    return orders.map((o, i) => ({ ...o, occurrence_number: i + 1 }));
  }, [contract]);
  const { sortedItems: sortedOcc, sortConfig: occSortConfig, handleSort: handleOccSort } = useTableSort(sortedOccurrences);
  const occPagination = useDataPagination(sortedOcc);
  const recPagination = useDataPagination(linkedTransactions || []);

  // ── Cobrança online da parcela (Asaas BYO) ─────────────────────────────────
  // Só a parcela-mãe a receber vira cobrança; o resto (saída, filha de
  // recebimento parcial) nem entra na consulta. A cobrança NÃO cria lançamento
  // novo: ela se liga à parcela que já existe, e a baixa vem sozinha no
  // pagamento. Por isso a tela nunca oferece "lançar no financeiro" aqui.
  const chargeableInstallmentIds = useMemo(
    () =>
      (linkedTransactions || [])
        .filter((t: any) => t.transaction_type === 'entrada' && !t.parent_transaction_id)
        .map((t: any) => t.id as string),
    [linkedTransactions],
  );
  const { liveChargeByInstallment } = useContractInstallmentCharges(id, chargeableInstallmentIds);
  // Parcela escolhida pra gerar a cobrança (abre o ChargeDialog).
  const [chargeInstallment, setChargeInstallment] = useState<any | null>(null);
  // ── Cobrança em LOTE das parcelas selecionadas ────────────────────────────
  // Confirmação antes de tocar o gateway, progresso durante e resumo honesto
  // depois. Nada disso é enfeite: cada volta do laço cria cobrança de verdade.
  const [showBatchChargeConfirm, setShowBatchChargeConfirm] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchResult, setBatchResult] = useState<BatchRunResult | null>(null);
  // Mesmo gate do faturamento recorrente: módulo de cobranças ligado + conta de
  // recebimento ativa. Sem isso, cobrar online nem aparece.
  const showOnlineCharge = hasCobrancas && isPaymentActive;
  /**
   * Parcela com cobrança online viva. Usado tanto pra oferecer "ver cobrança"
   * quanto pra TRAVAR a mudança de valor: a baixa automática marca o recebível
   * como recebido sem comparar valor, então editar de R$ 480 pra R$ 1.000 e
   * receber os R$ 480 do link antigo quitaria a parcela inteira e sumiria com
   * R$ 520 do financeiro, em silêncio. Vale pros três caminhos de edição
   * (uma parcela, "aplicar a todas" e edição em massa).
   */
  const hasLiveChargeFor = (t: { id: string }) => liveChargeByInstallment.has(t.id);
  const tCharge = td.financial.onlineCharge;
  // Parcela que já tem cobrança viva: abre o link de pagamento que existe, em
  // vez de mandar o usuário gerar de novo (a edge devolveria a mesma cobrança,
  // e ele acharia que gerou uma segunda).
  const handleViewInstallmentCharge = (charge: ContractInstallmentCharge) => {
    const url = charge.publicShortCode ? buildCheckoutUrl(charge.publicShortCode) : charge.invoiceUrl;
    if (!url) {
      toast({ variant: 'destructive', title: tCharge.noLink });
      return;
    }
    window.open(url, '_blank', 'noopener');
  };

  // Atividades (serviços que cada visita carrega) — só das OSs visíveis na
  // página atual de ocorrências, pra não buscar o contrato inteiro de uma vez.
  // Hook próprio (escopo = OSs deste contrato), nunca via query de useContracts.
  const occVisibleOsIds = useMemo(
    () => occPagination.paginatedItems.map((os) => os.id),
    [occPagination.paginatedItems],
  );
  const { activitiesByOrderId } = useServiceOrderActivities(occVisibleOsIds);

  const { markAsPaid: markTxPaid, deleteTransaction, updateTransaction, updateTransactionsBatch, deleteTransactionsBatch } = useFinancial();

  // Seleção resolvida contra a lista viva: id de parcela já excluída some
  // sozinho da contagem, sem deixar "3 selecionadas" fantasma na barra.
  const selectedRecTransactions = useMemo(
    () => (linkedTransactions || []).filter((t) => selectedRecIds.has(t.id)),
    [linkedTransactions, selectedRecIds],
  );
  const selectedRecCount = selectedRecTransactions.length;
  // Parcela paga é dinheiro que JÁ entrou no caixa. Excluir em massa sem avisar
  // apagaria o recebimento junto, então a contagem alimenta o aviso do dialog.
  const selectedPaidCount = selectedRecTransactions.filter((t) => t.is_paid).length;
  // Parcela com cobrança online viva não aceita mudança de VALOR (a baixa
  // automática quitaria a parcela inteira pelo valor novo quando o cliente
  // pagasse o link antigo). Conta e categoria seguem liberadas pra todas.
  const bulkValueLockedCount = useMemo(
    () => splitInstallmentsByValueLock(selectedRecTransactions, hasLiveChargeFor).valueLocked.length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedRecTransactions, liveChargeByInstallment],
  );
  // Cobrança em LOTE: só as mutations, sem a LISTAGEM de tenant_charges da
  // empresa inteira (`enabled: false`). Quem já sabe quais parcelas têm
  // cobrança viva é `useContractInstallmentCharges`, escopado neste contrato.
  const { create: createTenantCharge } = useTenantCharges({ enabled: false });

  /**
   * Quem entra na rodada de cobrança e quem fica de fora, com o motivo.
   *
   * A elegibilidade NÃO é decidida aqui: vem inteira de
   * `getInstallmentChargeAvailability` (espelho das validações da edge), via
   * `partitionInstallmentsForBatch`. Os números desta partição são os MESMOS
   * que a confirmação mostra e que a execução percorre, de propósito: contar
   * num lugar e executar noutro é como a tela promete 12 e o gateway cria 9.
   */
  const batchChargePartition = useMemo(
    () =>
      partitionInstallmentsForBatch(selectedRecTransactions as any[], {
        contractCustomerId: contract?.customer_id ?? null,
        hasLiveCharge: (t: any) => liveChargeByInstallment.has(t.id),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedRecTransactions, liveChargeByInstallment, contract?.customer_id],
  );

  const allRecSelected =
    (linkedTransactions || []).length > 0 && selectedRecCount === (linkedTransactions || []).length;

  const toggleRecSelected = (txId: string) => {
    setSelectedRecIds((prev) => {
      const next = new Set(prev);
      if (next.has(txId)) next.delete(txId); else next.add(txId);
      return next;
    });
  };

  // "Selecionar todas" pega TODAS as parcelas do contrato, não só a página
  // visível: o pedido do cliente é justamente apagar as 48 de uma vez.
  const toggleAllRecSelected = () => {
    setSelectedRecIds(allRecSelected ? new Set() : new Set((linkedTransactions || []).map((t) => t.id)));
  };

  const clearRecSelection = () => setSelectedRecIds(new Set());

  const handleBulkDeleteRec = async () => {
    if (selectedRecCount === 0) return;
    setBulkDeleting(true);
    try {
      const ids = selectedRecTransactions.map((t) => t.id);
      await deleteTransactionsBatch.mutateAsync(ids);
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      toast({
        title: ids.length === 1
          ? td.financial.selection.toastDeletedSingle
          : td.financial.selection.toastDeleted.replace('{n}', String(ids.length)),
      });
      clearRecSelection();
      setShowBulkDeleteRec(false);
      setBulkDeletePaidAck(false);
    } catch (err: unknown) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleBulkEditRec = async () => {
    if (selectedRecCount === 0) return;
    const parsedAmount = bulkEditAmount ? parseFloat(bulkEditAmount.replace(',', '.')) : undefined;
    const changes: { amount?: number; account_id?: string; category?: string } = {};
    // Seleção com parcela de cobrança viva: o campo de valor já vem
    // desabilitado, e aqui o valor nem chega a entrar no lote. Conta e
    // categoria continuam valendo pra todas.
    if (bulkValueLockedCount === 0 && typeof parsedAmount === 'number' && !Number.isNaN(parsedAmount) && parsedAmount > 0) changes.amount = parsedAmount;
    if (bulkEditAccountId) changes.account_id = bulkEditAccountId;
    if (bulkEditCategory) changes.category = bulkEditCategory;
    if (Object.keys(changes).length === 0) return;

    setBulkEditSaving(true);
    try {
      const ids = selectedRecTransactions.map((t) => t.id);
      await updateTransactionsBatch.mutateAsync({ ids, changes });
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      toast({
        title: ids.length === 1
          ? td.financial.selection.toastUpdatedSingle
          : td.financial.selection.toastUpdated.replace('{n}', String(ids.length)),
      });
      setShowBulkEditRec(false);
      setBulkEditAmount('');
      setBulkEditAccountId('');
      setBulkEditCategory('');
      clearRecSelection();
    } catch (err: unknown) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    } finally {
      setBulkEditSaving(false);
    }
  };

  const handleOpenEditRec = (t: any) => {
    setEditRecDescription(t.description);
    setEditRecAmount(String(t.amount));
    setEditRecDueDate(t.due_date || '');
    setPendingEditData({
      id: t.id,
      contract_id: id,
      // Cobrança viva nesta parcela trava SÓ o valor (descrição e vencimento
      // seguem livres). Guardado aqui pra o modal e o salvar enxergarem juntos.
      valueLocked: !getInstallmentValueEditPolicy({ hasLiveCharge: hasLiveChargeFor(t) }).canEditValue,
    });
    setShowEditRecModal(true);
  };

  const handleSaveEditRec = async (applyToAll: boolean) => {
    if (!pendingEditData) return;
    // O campo de valor já vem desabilitado quando há cobrança viva; esta é a
    // trava de verdade, pra estado velho não virar gravação de valor.
    const editValueLocked = pendingEditData.valueLocked === true;
    setEditRecSaving(true);
    try {
      let keptValueCount = 0;
      if (applyToAll) {
        const unpaidTxs = (linkedTransactions || []).filter((t: any) => !t.is_paid && t.id !== pendingEditData.id);
        // "Aplicar a todas" também escreve VALOR nas outras parcelas: as que
        // têm cobrança viva ficam de fora do valor e recebem só a descrição.
        const { editable, valueLocked } = splitInstallmentsByValueLock(unpaidTxs, hasLiveChargeFor);
        keptValueCount = valueLocked.length;
        for (const tx of editable) {
          await updateTransaction.mutateAsync({ id: tx.id, description: editRecDescription, amount: Number(editRecAmount) } as any);
        }
        for (const tx of valueLocked) {
          await updateTransaction.mutateAsync({ id: tx.id, description: editRecDescription } as any);
        }
      }
      await updateTransaction.mutateAsync({
        id: pendingEditData.id,
        description: editRecDescription,
        ...(editValueLocked ? {} : { amount: Number(editRecAmount) }),
        due_date: editRecDueDate || undefined,
      } as any);
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      setShowEditRecModal(false);
      setShowBulkEditPrompt(false);
      toast({
        title: applyToAll ? td.toasts.allAccountsUpdated : td.toasts.accountUpdated,
        // Nada silencioso: se alguma parcela manteve o valor por ter cobrança
        // gerada, o usuário fica sabendo na hora.
        description: keptValueCount > 0
          ? (keptValueCount === 1
              ? tCharge.valueLocked.applyAllSkippedSingle
              : tCharge.valueLocked.applyAllSkipped.replace('{n}', String(keptValueCount)))
          : undefined,
      });
    } catch (err: any) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    } finally { setEditRecSaving(false); }
  };

  const handleDeleteRecTransaction = async () => {
    if (!deletingRecId) return;
    try {
      await deleteTransaction.mutateAsync(deletingRecId);
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      setDeletingRecId(null);
    } catch (err: any) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    }
  };

  // Máscara de dinheiro (centavos), igual ChargeDialog/TransactionFormDialog:
  // digita só dígitos, os 2 últimos são os centavos. NUNCA usar
  // `<input type="number">` aqui — bug real (2026-09-17, "PMOC - Daluz
  // Freguesia"): o input nativo aceita colar "4.550" como texto válido
  // (ponto = separador decimal do HTML), e o estado guardava a string
  // "4.550" literal. Rio abaixo, `parseFloat("4.550")` e `Number("4.550")`
  // leem ponto como decimal e devolvem 4.55 — 72 parcelas nasceram de
  // R$ 4,55 em vez de R$ 4.550,00. `recAmount`/`editRecAmount`/
  // `bulkEditAmount` continuam strings, só que agora são SEMPRE
  // canônicas ("4550.00", nunca "4.550"), pra não exigir mudar quem já
  // consome via `parseFloat`/`Number`.
  //
  // `onPaste` cobre o residual: sem ele, colar um valor pronto (ex. "4.550")
  // ainda cai na regra de dígitos comum (2 últimos = centavos) e vira
  // R$ 45,50 — 100x menor. `readPastedCents` lê o texto colado como valor de
  // verdade (ver `src/lib/money-paste-mask.ts`), não como sequência de
  // dígitos a empurrar da direita.
  const handleRecAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const cents = parseInt(raw || '0', 10);
    setRecAmount(cents ? (cents / 100).toFixed(2) : '');
  };
  const handleRecAmountPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const cents = readPastedCents(e);
    if (cents == null) return;
    setRecAmount(cents ? (cents / 100).toFixed(2) : '');
  };
  const recAmountDisplay = recAmount
    ? Number(recAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';
  const handleEditRecAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const cents = parseInt(raw || '0', 10);
    setEditRecAmount(cents ? (cents / 100).toFixed(2) : '');
  };
  const handleEditRecAmountPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const cents = readPastedCents(e);
    if (cents == null) return;
    setEditRecAmount(cents ? (cents / 100).toFixed(2) : '');
  };
  const editRecAmountDisplay = editRecAmount
    ? Number(editRecAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';
  const handleBulkEditAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const cents = parseInt(raw || '0', 10);
    setBulkEditAmount(cents ? (cents / 100).toFixed(2) : '');
  };
  const handleBulkEditAmountPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const cents = readPastedCents(e);
    if (cents == null) return;
    setBulkEditAmount(cents ? (cents / 100).toFixed(2) : '');
  };
  const bulkEditAmountDisplay = bulkEditAmount
    ? Number(bulkEditAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';

  // Opções de conta bancária / caixa de RECEBIMENTO. Exclui cartão de
  // crédito: é conta de saída (fatura que a empresa paga), nunca destino de
  // uma receita — senão o saldo fica como se o dinheiro do cliente tivesse
  // caído dentro do cartão.
  const accountOptions = useMemo(
    () => filterAccountsForReceivable(accounts).map((a: any) => ({
      value: a.id,
      label: a.name,
      sublabel: a.bank_name || a.institution_name || undefined,
    })),
    [accounts],
  );

  // Trava a quantidade de lançamentos ANTES de chegar no motor. Sem isso o
  // botão chegou a prometer "Criar 14444 Parcelas" (print do sócio): o motor
  // (`buildRepetitionPlan`) tem uma rede de segurança em MAX_REPETITION_COUNT,
  // mas se a tela não travasse aqui o botão continuaria anunciando um número
  // que o banco nunca ia gravar — a mesma divergência tela x banco que o
  // preview inteiro deste modal existe pra evitar.
  const recInstallmentsExceedsMax = recFrequency !== 'unica'
    && (parseInt(recInstallments, 10) || 0) > MAX_REPETITION_COUNT;

  // Mesma lógica do TransactionFormDialog: ano fora de uma faixa razoável é
  // dedo errado no calendário nativo (print do sócio: 01/02/2123), não uma
  // data real.
  const recDueDateYearInvalid = !!recDueDate
    && !isTransactionYearInRange(recDueDate, new Date().getFullYear());
  // Dica visual do calendário nativo (o bloqueio de verdade é o `refine`/check
  // acima, não o `min`/`max` do input, que dá pra digitar por fora).
  const recDueDateMin = `${MIN_TRANSACTION_YEAR}-01-01`;
  const recDueDateMax = `${new Date().getFullYear() + MAX_TRANSACTION_YEAR_AHEAD}-12-31`;

  // ── Cobrança contínua: regra atual do contrato e estado do modal ─────────
  const financeIndeterminate = (contract as any)?.finance_indeterminate === true;
  const financeIntervalMonths = Number((contract as any)?.finance_interval_months) || 0;
  const financeAnchorDate = ((contract as any)?.finance_anchor_date as string | null) || null;

  // Até onde já EXISTE parcela criada. É MAX(due_date), o mesmo ponto de
  // continuação que o cron usa — não uma coluna-cache que poderia dessincronizar
  // se o gestor apagasse ou adicionasse parcela pela lista abaixo.
  const continuousLastGenerated = useMemo(() => {
    const dates = (linkedTransactions || [])
      .filter((t: any) => t.transaction_type === 'entrada' && t.due_date)
      .map((t: any) => t.due_date as string);
    return dates.length > 0 ? dates.reduce((a, b) => (a > b ? a : b)) : null;
  }, [linkedTransactions]);
  const nfseReadiness = useMemo(() => {
    if (!contract) return null;
    const centralizedReadiness = nfseAutoReadinessQuery.readiness.find(
      (item) => item.contract.id === contract.id,
    );
    // Só o resumo central enxerga cobrança do Asaas que falhou ao sincronizar.
    if (centralizedReadiness?.state === 'sync_error') return centralizedReadiness;
    // A "próxima nota" segue a regra que está NA TELA (modo e dia), para o aviso
    // responder ao que o gestor está escolhendo. O dia em que a automação ligou
    // vem do que está salvo; ainda desligada, vale hoje ("se eu ligar agora").
    const today = todayInTz(timezone);
    const savedRule = contract as unknown as { nfse_auto_enabled?: boolean | null; nfse_auto_enabled_at?: string | null };
    const savedEnabledAt = savedRule.nfse_auto_enabled === true ? savedRule.nfse_auto_enabled_at ?? null : null;
    const dayNumber = nfseDay.trim() === '' ? null : parseInt(nfseDay, 10);
    return classifyContractNfseAutoReadiness(
      { id: contract.id, name: contract.name },
      (linkedTransactions || []) as NfseAutoReadinessTransaction[],
      contractSubscriptions.subscriptions.map((subscription) => ({
        id: subscription.id,
        source_id: subscription.source_id ?? null,
        status: subscription.status,
        next_due_date: subscription.next_due_date ?? null,
        value: Number(subscription.value),
      } satisfies NfseAutoReadinessSubscription)),
      today,
      {
        rule: {
          trigger: nfseTrigger,
          day: Number.isFinite(dayNumber) ? dayNumber : null,
          // Mesmo fuso que o servidor usa para contar o dia em que ligou.
          activationDate: savedEnabledAt ? dateInTz(savedEnabledAt, 'America/Sao_Paulo') : today,
        },
        invoicedTransactionIds: nfseAutoReadinessQuery.invoicedTransactionIds,
      },
    );
  }, [
    contract,
    linkedTransactions,
    contractSubscriptions.subscriptions,
    nfseAutoReadinessQuery.readiness,
    nfseAutoReadinessQuery.invoicedTransactionIds,
    nfseTrigger,
    nfseDay,
    timezone,
  ]);

  const recIntervalMonths = FREQUENCY_MONTHS[recFrequency] ?? 0;
  // "Única" não repete, então não há o que renovar: o interruptor fica
  // desabilitado e o estado é forçado a false na gravação. Sem isso a tela
  // tentaria mandar a flag com passo 0 e o CHECK do banco recusaria.
  const recContinuousAvailable = recFrequency !== 'unica';
  const recIsContinuous = recContinuous && recContinuousAvailable;
  // Com contínuo a quantidade não é do usuário: é floor(24/passo)+1, a conta
  // que faz a tela e o cron diário concordarem já no primeiro dia.
  const recEffectiveCount = recIsContinuous
    ? continuousInitialCount(recIntervalMonths)
    : recFrequency === 'unica'
      ? 1
      : Math.max(1, parseInt(recInstallments) || 1);
  const recFirstDue = recDueDate || todayInTz(timezone);
  // Ligar a cobrança num contrato antigo com a data de início dele geraria N
  // parcelas já vencidas de uma vez. O default da tela nunca faz isso; se o
  // usuário escolher uma data passada de propósito, avisamos mas deixamos.
  const recIsRetroactive = recFirstDue < todayInTz(timezone);

  // Plano da série (data + valor de cada lançamento). MESMA fonte pro preview
  // do modal e pra gravação: quando as duas contas divergiam, o cliente via um
  // número na tela e outro no extrato.
  const recReceivablePlan = useMemo(() => {
    const amount = parseFloat(recAmount);
    if (!recAmount || Number.isNaN(amount)) return [];
    return buildRepetitionPlan({
      // Sem data escolhida, a 1a vence HOJE no fuso da empresa (`new Date()` às
      // 21h gravava amanhã).
      firstDate: recFirstDue,
      amount,
      count: recEffectiveCount,
      intervalMonths: recIntervalMonths,
    });
  }, [recAmount, recFirstDue, recEffectiveCount, recIntervalMonths]);

  // Trocar pra "única" desliga o contínuo (senão o estado ficaria ligado
  // escondido e voltaria sozinho ao trocar de frequência de novo).
  useEffect(() => {
    if (!recContinuousAvailable && recContinuous) setRecContinuous(false);
  }, [recContinuousAvailable, recContinuous]);

  /**
   * Abre o modal já configurado pra COBRANÇA DO CONTRATO (e não pra uma
   * receita avulsa): mensal, quantidade igual ao horizonte e primeiro
   * vencimento no dia combinado do contrato, já rolado pra frente até hoje.
   * Este é o caminho que faltava pros contratos criados sem a etapa Financeiro.
   */
  const openBillingSetup = () => {
    if (!contract) return;
    const today = todayInTz(timezone);
    setRecDescription(`${td.financial.defaultDescriptionPrefix} - ${contract.name}`);
    setRecFrequency('mensal');
    setRecInstallments(String(Math.max(1, Math.min(MAX_REPETITION_COUNT, contract.horizon_months || 12))));
    setRecDueDate(nextNonRetroactiveDue({
      startDate: contract.start_date,
      intervalMonths: 1,
      today,
    }));
    setRecContinuous(false);
    setShowReceivableModal(true);
  };

  const handleCreateReceivable = async () => {
    if (!recDescription || !recAmount || !contract) return;
    // Guarda redundante ao botão desabilitado: o clique só pode acontecer com
    // os dois campos dentro da faixa aceita.
    if (recInstallmentsExceedsMax || recDueDateYearInvalid) return;
    setRecSaving(true);
    try {
      // REPETIÇÃO, não parcelamento. 48 mensalidades de R$ 180 são 48
      // lançamentos de R$ 180 (R$ 8.640 no total) — o motor de parcelamento
      // fatiaria os R$ 180 em 48 pedaços de R$ 3,75. O passo de mês vem do
      // mesmo utilitário com clamp de fim de mês (31/01 → 28/02, nunca 03/03).
      const plan = recReceivablePlan;
      if (plan.length === 0) return;

      // UM insert só pras N linhas. Antes era um `await` por parcela dentro do
      // laço: 48 idas ao servidor em série, 48 toasts, e falha na 30a deixava o
      // contrato com metade das parcelas gravadas.
      await createTransactionsBatch.mutateAsync(
        plan.map((row) => {
          // Grava conta + categoria em TODAS as parcelas (além de
          // cliente/contrato), pra já sair validado no financeiro.
          return {
            transaction_type: 'entrada' as const,
            // Com cobrança contínua NÃO vai "(n/total)": o total não existe, e
            // o cron que continua a série também não saberia numerar. Formato
            // único em @/lib/contract-billing, igual ao que o Postgres escreve.
            description: contractInstallmentDescription({
              base: recDescription,
              date: row.date,
              number: row.number,
              total: plan.length,
              continuous: recIsContinuous,
            }),
            amount: row.amount,
            // transaction_date = mês da parcela (não a data da geração), pra a
            // receita realizada cair no mês certo em Movimentações.
            transaction_date: row.date,
            due_date: row.date,
            is_paid: false,
            customer_id: contract.customer_id,
            account_id: recAccountId || null,
            category: recCategory || undefined,
            cost_center_id: recCostCenterId,
            notes: `Vinculado ao contrato: ${contract.name}`,
            contract_id: id,
          };
        })
      );

      // A REGRA da cobrança contínua é gravada DEPOIS das parcelas, de
      // propósito: o cron molda cada parcela nova na última existente, então
      // marcar o contrato como contínuo sem nenhuma parcela só produziria
      // `no_installments` no log. Se o lote falhar, o contrato nem chega a ser
      // marcado.
      //
      // try/catch PRÓPRIO: as parcelas já estão gravadas: um erro aqui não
      // pode virar "erro ao criar as parcelas". O usuário é avisado e liga o
      // contínuo de novo pelo painel da própria aba.
      if (recIsContinuous) {
        try {
          await updateContractFinanceRule.mutateAsync({
            contractId: id!,
            rule: resolveContractBillingRule({
              generate: true,
              continuous: recContinuous,
              frequency: recFrequency,
              firstDue: plan[0].date,
            }),
          });
          toast({ title: tCont.toastOn });
        } catch (ruleErr: unknown) {
          toast({
            variant: 'destructive',
            title: td.toasts.error,
            description: getErrorMessage(ruleErr),
          });
        }
      }

      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      toast({
        title: plan.length > 1
          ? td.financial.toastCreated.replace('{n}', String(plan.length))
          : td.financial.toastCreatedSingle,
      });

      setShowReceivableModal(false);
      setRecDescription('');
      setRecAmount('');
      setRecDueDate('');
      setRecFrequency('unica');
      setRecInstallments('1');
      setRecContinuous(false);
      // Conta/categoria/centro de custo escolhidos ficam memorizados pro próximo lançamento.
    } catch (err: unknown) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    } finally {
      setRecSaving(false);
    }
  };

  /**
   * Salva a REGRA da cobrança contínua (passo + âncora) de um contrato que já
   * é contínuo. Mudar o dia de vencimento é mudar a ÂNCORA: editar uma parcela
   * resolve só aquela, e as próximas voltariam pro dia antigo.
   *
   * Não cria nem apaga parcela: quem materializa é o cron diário.
   */
  const handleSaveContinuousRule = async () => {
    if (!id) return;
    setContSaving(true);
    try {
      await updateContractFinanceRule.mutateAsync({
        contractId: id,
        rule: buildContractFinanceRule({
          indeterminate: true,
          intervalMonths: FREQUENCY_MONTHS[contEditFrequency] ?? 1,
          anchorDate: contEditAnchor,
        }),
      });
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      setShowContinuousEdit(false);
      toast({ title: tCont.toastOn });
    } catch (err: unknown) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    } finally {
      setContSaving(false);
    }
  };

  /** Desliga a renovação. Nenhuma parcela existente é tocada. */
  const handleTurnOffContinuous = async () => {
    if (!id) return;
    setContSaving(true);
    try {
      await updateContractFinanceRule.mutateAsync({
        contractId: id,
        rule: buildContractFinanceRule({ indeterminate: false }),
      });
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      setShowContinuousOff(false);
      toast({ title: tCont.toastOff });
    } catch (err: unknown) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    } finally {
      setContSaving(false);
    }
  };

  // ── Nota fiscal automática: hidratação, dirty-check e autosave ────────────
  // Dia só é OBRIGATÓRIO quando ligado + modo dia_fixo (espelha o CHECK
  // `contracts_nfse_auto_day_required` do banco). Fora disso, dia vazio é
  // estado normal (configurando o modo antes de ligar).
  const nfseDayNum = nfseDay.trim() === '' ? null : parseInt(nfseDay, 10);
  const nfseDayBlocking = nfseAutoDayRequired(nfseEnabled, nfseTrigger) && !isValidNfseAutoDay(nfseDayNum);
  const nfseSelectedServiceType = useMemo(
    () => serviceTypes.find(st => st.id === (contract as any)?.service_type_id) ?? null,
    [serviceTypes, contract],
  );

  // Hidrata do contrato. Guard anti-eco: não re-hidrata o payload que
  // acabamos de salvar (evita engolir uma edição em voo quando a tela refaz a
  // busca em segundo plano — refetchOnWindowFocus/refetchOnMount: 'always').
  useEffect(() => {
    if (!contract) return;
    const c = contract as any;
    const serverRule: ContractNfseAutoRule = {
      nfse_auto_enabled: !!c.nfse_auto_enabled,
      nfse_auto_trigger: (c.nfse_auto_trigger as ContractNfseAutoTrigger) || 'dia_fixo',
      nfse_auto_day: c.nfse_auto_day ?? null,
      nfse_auto_description: c.nfse_auto_description ?? null,
      nfse_codigo_servico: c.nfse_codigo_servico ?? null,
      nfse_codigo_tributacao_municipal: c.nfse_codigo_tributacao_municipal ?? null,
      nfse_codigo_nbs: c.nfse_codigo_nbs ?? null,
      nfse_iss_aliquota: c.nfse_iss_aliquota ?? null,
    };
    const snapshot = nfseAutoSnapshot(serverRule);
    if (nfseLoadedRef.current && snapshot === nfseLastSavedRef.current) return;
    nfseHydratingRef.current = true;
    setNfseEnabled(serverRule.nfse_auto_enabled);
    setNfseTrigger(serverRule.nfse_auto_trigger);
    setNfseDay(serverRule.nfse_auto_day != null ? String(serverRule.nfse_auto_day) : '');
    setNfseDescription(serverRule.nfse_auto_description || '');
    setNfseCodigoServico(serverRule.nfse_codigo_servico || '');
    setNfseCodigoTribMun(serverRule.nfse_codigo_tributacao_municipal || '');
    setNfseCodigoNbs(serverRule.nfse_codigo_nbs || '');
    setNfseIssAliquota(serverRule.nfse_iss_aliquota != null ? String(serverRule.nfse_iss_aliquota) : '');
    nfseLastSavedRef.current = snapshot;
    nfseLoadedRef.current = true;
    requestAnimationFrame(() => { nfseHydratingRef.current = false; });
  }, [contract]);

  const buildNfseSnapshot = useCallback((): ContractNfseAutoRule => ({
    nfse_auto_enabled: nfseEnabled,
    nfse_auto_trigger: nfseTrigger,
    nfse_auto_day: nfseDayNum,
    nfse_auto_description: nfseDescription.trim() || null,
    nfse_codigo_servico: nfseCodigoServico.trim() || null,
    nfse_codigo_tributacao_municipal: nfseCodigoTribMun.trim() || null,
    nfse_codigo_nbs: nfseCodigoNbs.trim() || null,
    nfse_iss_aliquota: nfseIssAliquota.trim() === '' ? null : Number(nfseIssAliquota.replace(',', '.')),
  }), [nfseEnabled, nfseTrigger, nfseDayNum, nfseDescription, nfseCodigoServico, nfseCodigoTribMun, nfseCodigoNbs, nfseIssAliquota]);

  // Monta o patch validado, ou `null` + toast quando o CHECK do banco
  // recusaria (defesa redundante: `nfseDayBlocking` já impede o autosave de
  // chamar isto fora do caso válido).
  const buildNfseRuleSafe = useCallback((): ContractNfseAutoRule | null => {
    try {
      return buildContractNfseAutoRule({
        enabled: nfseEnabled,
        trigger: nfseTrigger,
        day: nfseDayNum,
        description: nfseDescription,
        codigoServico: nfseCodigoServico,
        codigoTributacaoMunicipal: nfseCodigoTribMun,
        codigoNbs: nfseCodigoNbs,
        issAliquota: nfseIssAliquota.trim() === '' ? null : Number(nfseIssAliquota.replace(',', '.')),
      });
    } catch (err: unknown) {
      toast({ variant: 'destructive', title: tNfseAuto.errorToastTitle, description: getErrorMessage(err) });
      return null;
    }
  }, [nfseEnabled, nfseTrigger, nfseDayNum, nfseDescription, nfseCodigoServico, nfseCodigoTribMun, nfseCodigoNbs, nfseIssAliquota, toast, tNfseAuto.errorToastTitle]);

  // Auto-save com debounce. Enquanto `nfseDayBlocking` (ligado + dia_fixo sem
  // dia válido), NÃO dispara rede — o CHECK do banco recusaria, e estourar
  // isso como erro técnico é pior do que simplesmente esperar o usuário
  // escolher o dia (a mensagem em PT-BR já está no campo).
  useEffect(() => {
    if (!nfseLoadedRef.current || nfseHydratingRef.current || !id) return;
    const snapshot = nfseAutoSnapshot(buildNfseSnapshot());
    const dirty = snapshot !== nfseLastSavedRef.current;
    setNfseDirty(dirty);
    if (nfseTimerRef.current) clearTimeout(nfseTimerRef.current);
    if (!dirty || nfseDayBlocking) return;
    nfseTimerRef.current = setTimeout(() => {
      const rule = buildNfseRuleSafe();
      if (!rule) return;
      nfseLastSavedRef.current = snapshot;
      setNfseDirty(false);
      updateContractNfseAutoRule.mutate(
        { contractId: id, rule },
        {
          onError: (e: unknown) =>
            toast({ variant: 'destructive', title: tNfseAuto.errorToastTitle, description: getErrorMessage(e) }),
        },
      );
    }, NFSE_AUTO_SAVE_DELAY_MS);
    return () => { if (nfseTimerRef.current) clearTimeout(nfseTimerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildNfseSnapshot, nfseDayBlocking, id]);

  // Flush no unmount (troca de aba / saída) — mesmo padrão do autosave de
  // Configurações → Regional, pra não perder a última edição digitada bem na
  // hora de navegar pra outro contrato.
  const flushNfseRef = useRef<() => void>(() => {});
  flushNfseRef.current = () => {
    if (!nfseLoadedRef.current || nfseHydratingRef.current || !id || nfseDayBlocking) return;
    if (nfseTimerRef.current) clearTimeout(nfseTimerRef.current);
    const snapshot = nfseAutoSnapshot(buildNfseSnapshot());
    if (snapshot === nfseLastSavedRef.current) return;
    const rule = buildNfseRuleSafe();
    if (!rule) return;
    nfseLastSavedRef.current = snapshot;
    setNfseDirty(false);
    updateContractNfseAutoRule.mutate({ contractId: id, rule });
  };
  useEffect(() => () => { flushNfseRef.current?.(); }, []);

  /**
   * Executa a rodada de cobrança em lote.
   *
   * SEQUENCIAL, um `await` por vez. N chamadas em paralelo (`Promise.all`)
   * contra um gateway são o jeito de tomar rate limit no meio de uma operação
   * IRREVERSÍVEL, e aí metade das cobranças existe e a outra metade não, sem
   * ninguém saber quais.
   *
   * FALHA NO MEIO: CONTINUA. Cada parcela é uma cobrança independente; parar
   * na 7a deixa 6 criadas e 6 não, que é o mesmo estado parcial de continuar,
   * só que sem o trabalho feito. Continuando, uma rodada devolve o quadro
   * inteiro e o botão pode ser clicado de novo (o dedupe por `source_id` na
   * edge pula as que já existem). A exceção é `shouldAbortBatch`: três falhas
   * SEGUIDAS não são três parcelas ruins, é a conta ou a Asaas.
   *
   * A forma de pagamento vai `UNDEFINED`: o cliente escolhe Pix, boleto ou
   * cartão no próprio link. Nada fica fechado antes de ele decidir, e ele pode
   * pagar um mês no Pix e o outro no cartão.
   */
  const handleRunBatchCharge = async () => {
    const queue = batchChargePartition.queue;
    if (queue.length === 0) return;
    setShowBatchChargeConfirm(false);
    setBatchProgress({ done: 0, total: queue.length });

    const today = todayISODate();
    const failures: BatchFailure[] = [];
    let created = 0;
    let orphans = 0;
    let consecutiveFailures = 0;
    let aborted = false;
    let attempted = 0;

    for (const entry of queue) {
      const t = entry.installment as any;
      try {
        const result = await createTenantCharge.mutateAsync({
          customer_id: entry.customerId,
          // Valor da PARCELA, travado: a edge recusa valor diferente, e cobrar
          // a menos daria baixa na parcela inteira quando o cliente pagasse.
          value: entry.value,
          // Vencimento da parcela, ou hoje se já venceu (a Asaas recusa data
          // no passado). Mesma função do caminho individual.
          due_date: resolveChargeDueDate(t.due_date, today),
          billing_type: 'UNDEFINED',
          description: t.description ?? undefined,
          // Liga a cobrança à parcela que já existe (nenhum lançamento novo) e
          // ativa o dedupe: clicar de novo devolve a mesma, não cria outra.
          source_type: 'contract_installment',
          source_id: t.id,
        });
        attempted += 1;
        if (result.orphan) orphans += 1; else created += 1;
        consecutiveFailures = 0;
      } catch (err: unknown) {
        attempted += 1;
        failures.push({
          installmentId: t.id,
          label: batchFailureLabel(t, td.financial.descLabel),
          // Mensagem da Asaas/edge sem reescrever: "não foi possível" genérico
          // esconde justamente o que o gestor precisa pra resolver.
          message: getErrorMessage(err),
        });
        consecutiveFailures += 1;
        if (shouldAbortBatch(consecutiveFailures)) {
          aborted = true;
          break;
        }
      }
      setBatchProgress({ done: attempted, total: queue.length });
    }

    setBatchProgress(null);
    setBatchResult({
      created,
      orphans,
      failures,
      aborted,
      notAttempted: queue.length - attempted,
    });
    // O selo "Cobrança gerada" e a trava de valor já se atualizam sozinhos: o
    // `create` invalida o prefixo ['tenant-charges', companyId], que é onde a
    // query de `useContractInstallmentCharges` vive. Aqui só falta a aba em si.
    queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
    queryClient.invalidateQueries({ queryKey: ['contract-transactions'] });
  };

  const handleApplyLinksToAllParcels = async () => {
    if (!contract || !id) return;
    if (!applyAccountId && !applyCategory) return;
    setApplySaving(true);
    try {
      await applyFinancialLinksToContractParcels.mutateAsync({
        contractId: id,
        customerId: contract.customer_id,
        accountId: applyAccountId || null,
        category: applyCategory || null,
      });
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      setShowApplyLinksModal(false);
      setApplyAccountId('');
      setApplyCategory('');
    } finally {
      setApplySaving(false);
    }
  };

  const handleToggleBillingInSchedule = async () => {
    if (!contract || !id) return;
    const newValue = !(contract as any).show_billing_in_schedule;
    try {
      assertRowsAffected(
        await supabase.from('contracts').update({ show_billing_in_schedule: newValue } as any, { count: 'exact' }).eq('id', id),
        'update',
      );
      queryClient.invalidateQueries({ queryKey: ['contract-detail'] });
      queryClient.invalidateQueries({ queryKey: ['contracts-billing-hidden'] });
      toast({ title: newValue ? td.toasts.billingVisible : td.toasts.billingHidden });
    } catch (err: any) {
      toast({ variant: 'destructive', title: td.toasts.error, description: getErrorMessage(err) });
    }
  };

  const handleDeleteContract = () => {
    if (!contract || !id) return;
    setShowDeleteDialog(false);
    setDeleteConfirmed(false);
    deleteContract.mutate(id);
    navigate('/contratos');
  };

  const handleRenewContract = async (overrideReason?: string) => {
    if (!contract || !id || isRenewing) return;
    setIsRenewing(true);
    try {
      // Renovação assistida: estende o MESMO contrato e gera só o tail novo de
      // visitas (datas após a última existente). Não cria contrato novo nem
      // duplica visitas. O hook centraliza a regra (motor único + idempotência).
      await renewContract.mutateAsync({ id, extraMonths: renewExtraMonths, overrideReason });
      queryClient.invalidateQueries({ queryKey: ['contract-detail', id] });
      setRenewalConflict(null);
      setShowRenewDialog(false);
    } catch (error) {
      if (isScheduleConflictError(error)) {
        setRenewalConflict(error);
      }
      // Erros sem recuperação já exibem toast no hook. Em conflito, o diálogo
      // abaixo mantém a escolha de meses e explica o próximo passo.
    } finally {
      setIsRenewing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {/* Esqueleto no formato dos cards finais — header + 2 cards principais + side. */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-1.5 min-w-0">
            <Skeleton className="h-5 w-2/3 max-w-[260px]" />
            <Skeleton className="h-3 w-1/3 max-w-[180px]" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-48 rounded-2xl lg:rounded-lg" />
            <Skeleton className="h-64 rounded-2xl lg:rounded-lg" />
          </div>
          <Skeleton className="h-64 rounded-2xl lg:rounded-lg" />
        </div>
      </div>
    );
  }

  if (!contract) {
    return (
      <div
        className="flex flex-col items-center justify-center px-6 text-center min-h-[60vh] lg:min-h-[40vh]"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground mb-4">
          <ScrollText className="h-8 w-8" aria-hidden="true" />
        </div>
        <p className="text-muted-foreground mb-4">{td.notFound}</p>
        <Button
          variant="outline"
          className="min-h-11 active:scale-95 transition-transform rounded-xl"
          onClick={() => navigate('/contratos')}
        >
          <ChevronLeft className="h-4 w-4 mr-1" /> {td.back}
        </Button>
      </div>
    );
  }

  const statusCfg = STATUS_LABELS[contract.status] || STATUS_LABELS.active;
  const occurrences = sortedOccurrences;
  const openOccurrencePlanning = (serviceOrderId: string) => {
    if (!serviceOrders.some(order => order.id === serviceOrderId)) {
      toast({
        variant: 'destructive',
        title: td.occurrences.loadErrorTitle,
        description: td.occurrences.loadErrorDescription,
      });
      return;
    }
    setPlanningOccurrenceId(serviceOrderId);
  };

  const handleOccurrencePlanningSubmit = async (data: ServiceOrderFormData) => {
    if (!planningOccurrenceId) return;
    const schedulePlan: ServiceOrderScheduleSlot[] = data.schedule_plan.map(slot => ({
      date: slot.date,
      time: slot.time,
      duration_minutes: slot.duration_minutes,
    }));
    await updateServiceOrder.mutateAsync({ ...data, schedule_plan: schedulePlan, id: planningOccurrenceId });
    setPlanningOccurrenceId(null);
  };
  const items = contract.contract_items || [];

  // "Contrato acabando": ativo e a ÚLTIMA visita (maior scheduled_date) está a
  // ≤30 dias de hoje OU já passou sem nenhuma visita futura. Sinal discreto pra
  // o gestor renovar antes de ficar sem agenda. Comparação por data (Brasil),
  // sem hora, pra não oscilar com fuso.
  const isEndingSoon = (() => {
    if (contract.status !== 'active') return false;
    const lastDated = occurrences
      .filter(o => !!o.scheduled_date)
      .map(o => o.scheduled_date as string)
      .sort()
      .pop();
    if (!lastDated) return false;
    const last = parseLocalDate(lastDated);
    last.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in30 = addDays(today, 30);
    return last <= in30;
  })();
  const showBillingInSchedule = (contract as any).show_billing_in_schedule !== false;

  const totalReceivable = (linkedTransactions || []).reduce((sum, t) => sum + Number(t.amount), 0);
  const totalPaid = (linkedTransactions || []).filter(t => t.is_paid).reduce((sum, t) => sum + Number(t.amount), 0);
  // Pendente = previsto - recebido. Atrasado = parcelas NÃO pagas cujo
  // vencimento já passou (timezone Brasil: comparamos só a data, sem hora).
  const totalPending = totalReceivable - totalPaid;
  const todayLocal = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
  // "Hoje" no fuso da empresa como YYYY-MM-DD (mesmo formato de scheduled_date),
  // pra comparar atraso por DIA — uma visita só atrasa a partir do dia seguinte.
  const todaySP = todayInTz(timezone);
  const overdueTransactions = (linkedTransactions || []).filter(
    t => !t.is_paid && t.due_date && isBefore(parseLocalDate(t.due_date), todayLocal),
  );
  const totalOverdue = overdueTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
  const overdueCount = overdueTransactions.length;

  // Onda C — contexto pra pré-preencher templates rich dos docs PMOC.
  // Os campos abaixo vivem em colunas adicionadas pela Onda A/B (RT) — usamos
  // narrowing defensivo via Record genérico até types.ts ser regenerado.
  type RtRelation = { full_name?: string; modality?: string; cft_crea?: string };
  type CustomerExtra = CustomerAddressParts & { document?: string };
  // PostgREST join `responsible_technicians:responsible_technician_id (...)` no useContracts
  // resulta no alias PLURAL `responsible_technicians` (não singular). Bug histórico: lia
  // singular → contractRt sempre undefined → banner pintava RT como faltando mesmo
  // existindo no banco. Fix: usar plural (alias real do PostgREST).
  const contractRt = (contract as unknown as { responsible_technicians?: RtRelation }).responsible_technicians;
  const customerExtra = (contract.customers ?? {}) as unknown as CustomerExtra & { name?: string };
  // Onda H+ — endereço completo da empresa em uma string única (espelha o
  // empresaEnderecoFull montado nas edge functions de PDF, pra que o badge
  // [Endereço da Empresa] no editor mostre EXATAMENTE o que sai no PDF).
  const empresaEnderecoFull = [
    companySettings?.address,
    companySettings?.address_number,
    companySettings?.neighborhood,
    companySettings?.complement,
  ]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => s.length > 0)
    .join(', ');

  const pmocTemplateContext = isPmoc
    ? {
        empresa_razao_social: companySettings?.name ?? '',
        empresa_cnpj: companySettings?.document ?? '',
        empresa_endereco: empresaEnderecoFull,
        rt_nome: contractRt?.full_name ?? '',
        rt_modalidade: contractRt?.modality ?? '',
        rt_cft_crea: contractRt?.cft_crea ?? '',
        cidade: companySettings?.city ?? '',
        customer_name: customerExtra.name ?? '',
        customer_document: customerExtra.document ?? '',
        customer_address: formatCustomerAddress(customerExtra),
        contract_frequency_label: getFrequencyLabel(contract.frequency_type, contract.frequency_value),
        contract_start_date_extenso: format(parseLocalDate(contract.start_date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR }),
        // ISO bruto de contracts.created_at — o PmocContractDocsTab deriva
        // dia/mês/ano em PT-BR pras variáveis contrato.criado_{dia,mes,ano}.
        // Cai em string vazia quando o contrato é novo / created_at ausente,
        // o que vira badge vermelho no editor (sinal de "cadastre antes de gerar").
        contract_created_at_iso: (contract as { created_at?: string }).created_at ?? '',
        generated_at_extenso: format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR }),
      }
    : undefined;

  return (
    <div className="space-y-6 overflow-hidden max-w-full w-full">
      {/* Sticky bar mobile-only com nome + status. Aparece quando o header da
          tela (sentinel logo abaixo) sai do viewport. Posicionada `top-16` pra
          ficar logo abaixo do header global do AppLayout (h-16). Visual de
          navigation bar nativa iOS com backdrop blur. */}
      <div
        aria-hidden={!headerOffscreen}
        className={cn(
          'fixed inset-x-0 top-16 z-30 border-b border-border/60 bg-background/80 backdrop-blur-md lg:hidden',
          'transition-all duration-200 ease-out',
          headerOffscreen ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-full opacity-0',
        )}
      >
        <div className="flex items-center gap-2 px-4 py-2 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 min-h-11 min-w-11 active:scale-95 transition-transform rounded-xl"
            onClick={() => navigate('/contratos')}
            aria-label={td.backAriaLabel}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold leading-tight">
            {contract.name}
          </p>
          <Badge variant={statusCfg.variant} className="shrink-0">{statusCfg.label}</Badge>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 min-h-11 min-w-11 sm:h-9 sm:w-9 sm:min-h-9 sm:min-w-9 active:scale-95 transition-transform rounded-xl"
          onClick={() => navigate('/contratos')}
          aria-label={td.backAriaLabel}
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-2xl font-bold truncate leading-tight">{contract.name}</h1>
            <Badge variant={statusCfg.variant} className="shrink-0">{statusCfg.label}</Badge>
          </div>
          <p className="text-muted-foreground text-xs sm:text-sm truncate">{contract.customers?.name || td.customerFallback}</p>
        </div>
        {/* Ações do contrato. Desktop (lg+): botões inline visíveis (tem espaço,
            melhora descoberta). Mobile: kebab de 3 pontinhos (espaço curto).
            Mesmos handlers nos dois — só muda a apresentação por breakpoint.
            Cores semânticas por variante do design system: editar=laranja
            (edit-ghost), excluir=vermelho (destructive-ghost). */}
        <div className="shrink-0">
          {/* Desktop: botões inline */}
          <div className="hidden lg:flex items-center gap-2">
            <Button
              variant="edit-ghost"
              size="sm"
              className="active:scale-95 transition-transform"
              onClick={() => setShowEditForm(true)}
            >
              <Pencil className="h-4 w-4 mr-1" />
              {td.editContract}
            </Button>
            <Button
              variant="destructive-ghost"
              size="sm"
              className="active:scale-95 transition-transform"
              onClick={() => { setDeleteConfirmed(false); setShowDeleteDialog(true); }}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              {td.deleteContract}
            </Button>
          </div>
          {/* Mobile: kebab de 3 pontinhos */}
          <div className="lg:hidden">
            <RowActionsMenu
              actions={[
                { label: td.editContract, icon: Pencil, variant: 'edit', onClick: () => setShowEditForm(true) },
                { label: td.deleteContract, icon: Trash2, variant: 'delete', onClick: () => { setDeleteConfirmed(false); setShowDeleteDialog(true); } },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Sentinel pro IntersectionObserver da sticky bar mobile. Quando esse
          div sai do viewport, a mini bar acima aparece. Altura zero (não
          impacta layout). */}
      <div ref={headerSentinelRef} aria-hidden="true" className="h-px -mt-3 lg:hidden" />

      {/*
        Navegação do contrato: usa o componente canônico SettingsSidebarLayout
        (mesmo de Settings, Quotes e ServiceOrders), com abas underline
        horizontais e roláveis. Contratos comuns e PMOC compartilham a casca,
        variando apenas as abas disponíveis.
      */}
      {(() => {
        // Abas PMOC: Chamados é separado de Ocorrências (visitas planejadas).
        const pmocSidebarTabs: SettingsTab[] = [
          { value: 'overview', label: td.tabs.overview, icon: Info },
          { value: 'ocorrencias', label: td.tabs.ocorrencias, icon: Repeat },
          { value: 'chamados', label: MESSAGES[locale].app.os.tabs.calls, icon: Megaphone },
          { value: 'equipamentos', label: td.tabs.equipamentos, icon: Wrench },
          { value: 'historico', label: td.tabs.historico, icon: ClipboardCheck },
          { value: 'financeiro', label: td.tabs.financeiro, icon: DollarSign },
          { value: 'documentos', label: td.tabs.documentos, icon: FileText },
          { value: 'cronograma', label: td.tabs.cronograma, icon: Calendar },
        ];

        // Abas de contrato comum: mesma separação entre Chamados e Ocorrências.
        const commonSidebarTabs: SettingsTab[] = [
          { value: 'overview', label: td.tabs.overview, icon: Info },
          { value: 'ocorrencias', label: td.tabs.ocorrencias, icon: Repeat },
          { value: 'chamados', label: MESSAGES[locale].app.os.tabs.calls, icon: Megaphone },
          { value: 'equipamentos', label: td.tabs.equipamentos, icon: Wrench },
          { value: 'financeiro', label: td.tabs.financeiro, icon: DollarSign },
          { value: 'documentos', label: td.tabs.documentos, icon: FileText },
        ];

        const overviewContent = (
          <div className="space-y-6 min-w-0 w-full">
          {/* Aviso "Contrato acabando" — discreto, cor warning por token. Atalho
              direto pro diálogo de renovação. Só quando ativo e ≤30 dias do fim. */}
          {isEndingSoon && (
            <button
              type="button"
              onClick={() => setShowRenewDialog(true)}
              className="flex w-full items-center gap-3 rounded-2xl bg-warning p-3 text-left text-white transition-colors hover:bg-warning/90 active:scale-[0.99] lg:rounded-lg"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
                <Clock className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{td.overview.endingSoonTitle}</p>
                <p className="text-xs text-white/80 break-words">{td.overview.endingSoonDesc}</p>
              </div>
              <RefreshCw className="h-4 w-4 shrink-0 text-white" />
            </button>
          )}
          <div className="grid gap-6 lg:grid-cols-3 min-w-0 w-full">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6 min-w-0 w-full">
          {/* Info card */}
          <Card className="w-full min-w-0 max-w-full overflow-hidden border-0 bg-transparent shadow-none">
            <CardHeader>
              <CardTitle className="flex min-w-0 items-center gap-2 break-words">
                <ScrollText className="h-5 w-5 shrink-0" />
                <span className="min-w-0 break-words">{td.overview.cardInfoTitle}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="min-w-0 space-y-5">
              <div className="grid min-w-0 grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{td.overview.fieldCustomer}</p>
                  <p className="mt-0.5 break-words font-medium">{(contract.customers as any)?.name || '-'}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{td.overview.fieldFrequency}</p>
                  <p className="mt-0.5 break-words font-medium">{getFrequencyLabel(contract.frequency_type, contract.frequency_value)}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{td.overview.fieldStart}</p>
                  <p className="mt-0.5 break-words font-medium">{format(parseLocalDate(contract.start_date), 'dd/MM/yyyy')}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{td.overview.fieldHorizon}</p>
                  <p className="mt-0.5 break-words font-medium">{contract.horizon_months} {td.overview.fieldHorizonSuffix}</p>
                </div>
                {contract.notes && (
                  <div className="min-w-0 sm:col-span-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">{td.overview.fieldNotes}</p>
                    <p className="mt-0.5 break-words">{contract.notes}</p>
                  </div>
                )}
              </div>

              {/* Portal do Contrato — subseção dentro de Informações, separada por linha fina.
                  Aparece em TODO contrato (PMOC ou não), enquanto houver token público. */}
              {publicToken && (
                <section className="min-w-0 space-y-4 rounded-xl border border-border bg-muted/15 p-4">
                  <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-2 text-base font-semibold break-words">
                        <ShieldCheck className="h-4 w-4 text-info shrink-0" />
                        {td.overview.portalTitle}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground break-words">
                        {td.overview.portalDesc}
                      </p>
                    </div>

                    {/* Toggle público/privado (espelha o Portal do Cliente). */}
                    <div className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 sm:w-[19rem] sm:shrink-0">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">{td.overview.portalPublicTitle}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {portalIsPublic
                            ? td.overview.portalPublicOnDesc
                            : td.overview.portalPublicOffDesc}
                        </p>
                      </div>
                      <Switch
                        checked={portalIsPublic}
                        disabled={updatingPortalVisibility}
                        onCheckedChange={handleTogglePortalPublic}
                        aria-label={td.overview.portalPublicTitle}
                        className="shrink-0"
                      />
                    </div>
                  </div>

                  {/* Quem vê o quê: 8 seções em Oculto / Sem senha / Com senha.
                      Nada configurado = tudo "Sem senha" = o portal de sempre. */}
                  <ContractPortalSectionsCard
                    locale={locale}
                    sections={portalSections}
                    onChange={handleChangePortalSection}
                    passwordConfigured={ownerPortalSettings?.passwordConfigured === true}
                    passwordStatusLoading={ownerPortalLoading}
                    saving={savingPortalSections}
                    onOpenCustomer={
                      contract.customer_id
                        ? () => navigate(`/clientes/${contract.customer_id}`)
                        : undefined
                    }
                  />

                  {portalUrl ? (
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={portalUrl}
                      className="flex min-w-0 items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-mono transition-colors hover:bg-muted hover:text-info"
                    >
                      <span className="min-w-0 flex-1 truncate">{portalUrl}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                  ) : (
                    <div className="rounded-lg border bg-background p-3 text-xs text-muted-foreground">
                      {td.overview.portalLinkPending}
                    </div>
                  )}

                  {/* QR e ações no mesmo bloco de acesso. Mobile empilha tudo. */}
                  {portalUrl && (
                    <div className="flex min-w-0 flex-col gap-3 rounded-lg border bg-background p-3 sm:flex-row sm:items-center">
                      <div className="inline-flex shrink-0 items-center justify-center self-center rounded-lg border bg-white p-2 sm:self-auto">
                        <BrandedQRCode
                          value={portalUrl}
                          size={isMobile ? 120 : 112}
                          logoUrl={qrConfig.logoUrl}
                          dotStyle={qrConfig.dotStyle}
                          cornerStyle={qrConfig.cornerStyle}
                          color={qrConfig.color}
                        />
                      </div>

                      <div className="grid w-full gap-2 sm:flex-1 sm:grid-cols-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCopyPortalLink}
                          disabled={!portalUrl}
                          className="min-h-10 w-full justify-center rounded-lg active:scale-[0.98] transition-transform"
                        >
                          <Copy className="h-3.5 w-3.5 mr-1" />
                          {td.overview.portalCopyLink}
                        </Button>
                        {/* Imprimir QR Code: PDF com layout PMOC (capa legal). Só PMOC. */}
                        {isPmoc && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handlePrintQrCode}
                            disabled={!portalUrl || downloadingQr}
                            className="min-h-10 w-full justify-center rounded-lg active:scale-[0.98] transition-transform"
                          >
                            {downloadingQr ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                            ) : (
                              <Printer className="h-3.5 w-3.5 mr-1" />
                            )}
                            {td.overview.portalPrintQr}
                          </Button>
                        )}
                        {canRegenerateToken && (
                          <Button
                            variant="destructive-ghost"
                            size="sm"
                            onClick={() => setShowRegenerateDialog(true)}
                            disabled={!publicToken || regenerateToken.isPending}
                            className="min-h-10 w-full justify-center rounded-lg active:scale-[0.98] transition-transform sm:col-span-2"
                          >
                            <RefreshCw className="h-3.5 w-3.5 mr-1" />
                            {td.overview.portalRegenerateToken}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Right column */}
        <div className="space-y-6 min-w-0 w-full">
          <Card className="w-full min-w-0 max-w-full overflow-hidden border-0 bg-muted/25 shadow-none">
            <CardHeader><CardTitle className="text-base break-words">{td.overview.cardSummaryTitle}</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm min-w-0">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <span className="text-muted-foreground">{td.overview.summaryFrequency}</span>
                <span className="min-w-0 break-words text-right font-medium">{getFrequencyLabel(contract.frequency_type, contract.frequency_value)}</span>
              </div>
              <div className="flex min-w-0 items-start justify-between gap-3">
                <span className="text-muted-foreground">{td.overview.summaryStart}</span>
                <span className="min-w-0 break-words text-right font-medium">{format(parseLocalDate(contract.start_date), 'dd/MM/yyyy')}</span>
              </div>
              <div className="flex min-w-0 items-start justify-between gap-3">
                <span className="text-muted-foreground">{td.overview.summaryHorizon}</span>
                <span className="min-w-0 break-words text-right font-medium">{contract.horizon_months} {td.overview.fieldHorizonSuffix}</span>
              </div>
              <div className="flex min-w-0 items-start justify-between gap-3">
                <span className="text-muted-foreground">{td.overview.summaryTotalOcc}</span>
                <span className="min-w-0 break-words text-right font-medium">{stats.totalOccurrences}</span>
              </div>
              {stats.nextOccurrence && (
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <span className="text-muted-foreground">{td.overview.summaryNextOs}</span>
                  <span className="min-w-0 break-words text-right font-medium">{format(parseLocalDate(stats.nextOccurrence.scheduled_date), 'dd/MM/yyyy')}</span>
                </div>
              )}
              <Button variant="outline" className="mt-2 w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl" onClick={() => setShowRenewDialog(true)}>
                <RefreshCw className="mr-2 h-4 w-4" /> {td.overview.btnRenew}
              </Button>
              {/* Documento "Plano de Manutenção" (imprimir/PDF). Disponível no
                  contrato comum E no PMOC. No PMOC ganha a cara da norma (título +
                  campos de identificação por ambiente) — é documento ADICIONAL, não
                  substitui a Planilha-da-norma da aba Documentos. */}
              <Button variant="outline" className="w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl" onClick={() => setShowMaintenancePlan(true)}>
                <Printer className="mr-2 h-4 w-4" /> {td.overview.btnMaintenancePlan}
              </Button>
              {/* Documento "Relatório de Visitas" (retrospectivo — comprovante das
                  manutenções do período). Só contrato comum; PMOC usa o Dossiê. */}
              {!isPmoc && (
                <Button variant="outline" className="w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl" onClick={() => setShowVisitsReport(true)}>
                  <ClipboardCheck className="mr-2 h-4 w-4" /> {td.overview.btnVisitsReport}
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="w-full min-w-0 max-w-full overflow-hidden border-0 bg-muted/25 shadow-none">
            <CardHeader><CardTitle className="text-base break-words">{td.overview.cardProgressTitle}</CardTitle></CardHeader>
            <CardContent className="space-y-3 min-w-0">
              <Progress value={stats.progressPercent} className="h-3" />
              <p className="text-center text-sm text-muted-foreground break-words">
                {td.overview.progressDesc
                  .replace('{completed}', String(stats.completedOccurrences))
                  .replace('{total}', String(stats.totalOccurrences))
                  .replace('{pct}', String(stats.progressPercent))}
              </p>
            </CardContent>
          </Card>

        </div>
          </div>
          </div>
        );

        // Aba "Ocorrências" (própria, em todo contrato). Clicar na linha abre o
        // DETALHE da OS vinculada na MESMA aba. Status/atrasada derivam da OS real.
        const occurrencesContent = (
          <Card className="w-full min-w-0 max-w-full overflow-hidden border-0 bg-transparent shadow-none">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle className="min-w-0 text-base sm:text-lg break-words">{td.occurrences.cardTitle.replace('{count}', String(occurrences.length))}</CardTitle>
              {canLinkExistingOrder && contract.status === 'active' && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 gap-2 rounded-xl"
                  onClick={() => setShowLinkExistingOrder(true)}
                  disabled={isLoadingServiceOrders || !!serviceOrdersError}
                >
                  {isLoadingServiceOrders ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                  {td.occurrences.linkAction}
                </Button>
              )}
            </CardHeader>
            <CardContent className={cn(isMobile ? 'p-3 min-w-0' : 'p-0 min-w-0')}>
              {serviceOrdersError && canPlanOccurrences && (
                <div className="mx-3 mb-3 flex items-start gap-3 rounded-lg border bg-background p-3" role="alert">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{td.occurrences.planningUnavailableTitle}</p>
                    <p className="text-xs text-muted-foreground">{td.occurrences.planningUnavailableDescription}</p>
                  </div>
                </div>
              )}
              {occurrences.length === 0 ? (
                <EmptyState
                  icon={<Calendar className="h-10 w-10" />}
                  title={td.occurrences.emptyTitle}
                  description={td.occurrences.emptyDescription}
                  size="compact"
                />
              ) : isMobile ? (
                <div className="space-y-2 min-w-0">
                  {occPagination.paginatedItems.map(os => {
                    // Status REAL da OS (fonte única). Label canônico + variante semântica.
                    const osStatus = os.status as OsStatus;
                    const statusLabel = osStatusLabels[osStatus] ?? os.status;
                    const statusVariant = OS_STATUS_VARIANT[osStatus] ?? 'outline';
                    // "Atrasada" = OS ativa (não concluída/cancelada) com data já passada.
                    // Atrasada só a partir do DIA SEGUINTE: scheduled_date estritamente
                    // antes de hoje (fuso Brasil), comparando por dia (YYYY-MM-DD).
                    const isActive = isActiveContractOS(os);
                    const showPlanOccurrence = canPlanOccurrences && ['agendada', 'pendente'].includes(os.status);
                    const scheduleDates = occurrenceScheduleDates(os);
                    const isLate = isActive && scheduleDates.length > 0 && scheduleDates.every(date => date < todaySP);
                    const referenceDate = os.contract_reference_date ?? os.scheduled_date;
                    const goToOs = () => navigate(`/os-tecnico/${os.id}`);
                    return (
                      <div
                        key={os.id}
                        role="button"
                        tabIndex={0}
                        onClick={goToOs}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToOs(); }
                        }}
                        className={cn(
                          'min-w-0 space-y-2 rounded-xl border p-3 transition-colors',
                          isLate && 'border-warning/50 bg-warning/5',
                          'cursor-pointer active:scale-[0.99] hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted-foreground">#{os.occurrence_number}</span>
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {isLate && <Badge variant="warning" className="shrink-0">{td.occurrences.late}</Badge>}
                            {os.contract_visit_customized_at && (
                              <Badge variant="info" className="shrink-0">
                                {os.origin === 'contract' ? td.occurrences.plannedBadge : td.occurrences.linkedBadge}
                              </Badge>
                            )}
                            <Badge variant={statusVariant} className="shrink-0">{statusLabel}</Badge>
                          </div>
                        </div>
                        <div className="flex min-w-0 flex-col items-start gap-2 text-sm sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs text-muted-foreground">{td.occurrences.referenceLabel}</p>
                            <span className="font-medium break-words">
                              {referenceDate ? format(parseLocalDate(referenceDate), 'dd/MM/yyyy') : td.occurrences.noDate}
                            </span>
                            <p className="pt-1 text-xs text-muted-foreground">{td.occurrences.scheduledLabel}</p>
                            <div className="flex flex-wrap gap-1">
                              {scheduleDates.length > 0 ? scheduleDates.map(date => (
                                <Badge key={date} variant="outline" className={cn('font-normal', date < todaySP && isActive && 'border-warning text-warning')}>
                                  {format(parseLocalDate(date), 'dd/MM')} · {format(parseLocalDate(date), 'EEE', { locale: ptBR })}
                                </Badge>
                              )) : <span>{td.occurrences.noDate}</span>}
                            </div>
                          </div>
                          <Badge variant="secondary" className="shrink-0 self-start text-xs">OS #{os.order_number}</Badge>
                        </div>
                        {os.contract_visit_customized_at && os.description && (
                          <div className="flex min-w-0 items-start gap-2 border-t pt-2 text-sm">
                            <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span className="min-w-0 break-words">{os.description}</span>
                          </div>
                        )}
                        {(() => {
                          const acts = activitiesByOrderId.get(os.id) ?? [];
                          if (acts.length === 0) return null;
                          const shown = acts.slice(0, 4);
                          const extra = acts.length - shown.length;
                          return (
                            <div className="min-w-0 space-y-1.5 border-t pt-2">
                              <span className="text-[11px] font-medium text-muted-foreground">
                                {acts.length === 1
                                  ? td.occurrences.servicesInVisit_one.replace('{count}', String(acts.length))
                                  : td.occurrences.servicesInVisit_other.replace('{count}', String(acts.length))}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {shown.map((a) => {
                                  const freq = freqCodeShortLabel(a.freq_code);
                                  return (
                                    <Badge key={a.id} variant="secondary" className="max-w-full gap-1 text-[10px] font-normal">
                                      <span className="truncate">{a.description}</span>
                                      {freq && <span className="shrink-0 text-primary">· {freq}</span>}
                                    </Badge>
                                  );
                                })}
                                {extra > 0 && (
                                  <Badge variant="outline" className="text-[10px] font-normal">+{extra}</Badge>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                        {(isActive || canGeneratePmocDocuments(os as unknown as ServiceOrder)) && (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {canGeneratePmocDocuments(os as unknown as ServiceOrder) && (
                              <Button
                                variant="outline" size="sm" className="min-h-11 gap-2 rounded-xl"
                                onClick={(e) => { e.stopPropagation(); setPmocDocumentsOsId(os.id); }}
                              >
                                <Files className="h-4 w-4" />
                                Gerar documentos PMOC
                              </Button>
                            )}
                            {showPlanOccurrence && (
                              <Button
                                variant="outline" size="sm" className="min-h-11 gap-2 rounded-xl"
                                title={serviceOrdersError ? td.occurrences.planningUnavailableTitle : td.occurrences.planAction}
                                disabled={isLoadingServiceOrders || !!serviceOrdersError}
                                onClick={(e) => { e.stopPropagation(); openOccurrencePlanning(os.id); }}
                              >
                                {isLoadingServiceOrders ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                                {isLoadingServiceOrders ? td.occurrences.loadingAction : td.occurrences.planAction}
                              </Button>
                            )}
                            <Button
                              variant="destructive-ghost" size="icon" className="min-h-11 min-w-11 active:scale-90 transition-transform rounded-xl"
                              title={td.occurrences.skipTitle}
                              onClick={(e) => { e.stopPropagation(); setCancelingOsId(os.id); }}
                            >
                              <SkipForward className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div className="min-w-0 overflow-x-auto">
                    <DataTablePagination page={occPagination.page} totalPages={occPagination.totalPages} totalItems={occPagination.totalItems} from={occPagination.from} to={occPagination.to} pageSize={occPagination.pageSize} onPageChange={occPagination.setPage} onPageSizeChange={occPagination.setPageSize} />
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableTableHead sortKey="occurrence_number" sortConfig={occSortConfig} onSort={handleOccSort} className="w-12">{td.occurrences.colNum}</SortableTableHead>
                        <SortableTableHead sortKey="occurrence_number" sortConfig={occSortConfig} onSort={handleOccSort}>{td.occurrences.colReference}</SortableTableHead>
                        <SortableTableHead sortKey="scheduled_date" sortConfig={occSortConfig} onSort={handleOccSort}>{td.occurrences.colSchedule}</SortableTableHead>
                        <SortableTableHead sortKey="order_number" sortConfig={occSortConfig} onSort={handleOccSort}>{td.occurrences.colOs}</SortableTableHead>
                        <SortableTableHead sortKey="" sortConfig={occSortConfig} onSort={() => {}}>{td.occurrences.colServices}</SortableTableHead>
                        <SortableTableHead sortKey="status" sortConfig={occSortConfig} onSort={handleOccSort}>{td.occurrences.colStatus}</SortableTableHead>
                        <SortableTableHead sortKey="" sortConfig={occSortConfig} onSort={() => {}} className="w-[260px]">{td.occurrences.colActions}</SortableTableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {occPagination.paginatedItems.map(os => {
                        const osStatus = os.status as OsStatus;
                        const statusLabel = osStatusLabels[osStatus] ?? os.status;
                        const statusVariant = OS_STATUS_VARIANT[osStatus] ?? 'outline';
                        const isActive = isActiveContractOS(os);
                        const showPlanOccurrence = canPlanOccurrences && ['agendada', 'pendente'].includes(os.status);
                        const scheduleDates = occurrenceScheduleDates(os);
                        const referenceDate = os.contract_reference_date ?? os.scheduled_date;
                        const isLate = isActive && scheduleDates.length > 0 && scheduleDates.every(date => date < todaySP);
                        const goToOs = () => navigate(`/os-tecnico/${os.id}`);

                        return (
                          <TableRow
                            key={os.id}
                            role="button"
                            tabIndex={0}
                            onClick={goToOs}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToOs(); }
                            }}
                            className={cn(
                              isLate && 'bg-warning/5',
                              'cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                            )}
                          >
                            <TableCell className="font-mono text-xs text-muted-foreground">{os.occurrence_number}</TableCell>
                            <TableCell>
                              {referenceDate ? format(parseLocalDate(referenceDate), 'dd/MM/yyyy') : '—'}
                            </TableCell>
                            <TableCell className="min-w-[150px]">
                              <div className="flex max-w-[240px] flex-wrap gap-1">
                                {scheduleDates.length > 0 ? scheduleDates.map(date => (
                                  <Badge key={date} variant="outline" className={cn('font-normal', isLate && 'border-warning text-warning')}>
                                    {format(parseLocalDate(date), 'dd/MM')} · {format(parseLocalDate(date), 'EEE', { locale: ptBR })}
                                  </Badge>
                                )) : <span className="text-sm text-muted-foreground">{td.occurrences.noDate}</span>}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">OS #{os.order_number}</Badge>
                            </TableCell>
                            <TableCell className="max-w-[320px]">
                              {(() => {
                                const acts = activitiesByOrderId.get(os.id) ?? [];
                                if (acts.length === 0 && !(os.contract_visit_customized_at && os.description)) {
                                  return <span className="text-muted-foreground text-sm">—</span>;
                                }
                                const shown = acts.slice(0, 3);
                                const extra = acts.length - shown.length;
                                return (
                                  <div className="space-y-1.5">
                                    {os.contract_visit_customized_at && os.description && (
                                      <p className="line-clamp-2 text-sm">{os.description}</p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-1">
                                      {shown.map((a) => {
                                        const freq = freqCodeShortLabel(a.freq_code);
                                        return (
                                          <Badge key={a.id} variant="secondary" className="max-w-full gap-1 text-[11px] font-normal">
                                            <span className="truncate">{a.description}</span>
                                            {freq && <span className="shrink-0 text-primary">· {freq}</span>}
                                          </Badge>
                                        );
                                      })}
                                      {extra > 0 && (
                                        <Badge variant="outline" className="text-[11px] font-normal">+{extra}</Badge>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isLate && <Badge variant="warning">{td.occurrences.late}</Badge>}
                                {os.contract_visit_customized_at && (
                                  <Badge variant="info">
                                    {os.origin === 'contract' ? td.occurrences.plannedBadge : td.occurrences.linkedBadge}
                                  </Badge>
                                )}
                                <Badge variant={statusVariant}>{statusLabel}</Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center justify-end gap-1">
                                {showPlanOccurrence && (
                                  <Button
                                    variant="outline" size="sm" className="min-h-10 gap-1.5"
                                    title={serviceOrdersError ? td.occurrences.planningUnavailableTitle : td.occurrences.planAction}
                                    disabled={isLoadingServiceOrders || !!serviceOrdersError}
                                    onClick={(e) => { e.stopPropagation(); openOccurrencePlanning(os.id); }}
                                  >
                                    {isLoadingServiceOrders ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}
                                    {isLoadingServiceOrders ? td.occurrences.loadingAction : td.occurrences.planAction}
                                  </Button>
                                )}
                                {canGeneratePmocDocuments(os as unknown as ServiceOrder) && (
                                  <Button
                                    variant="outline" size="sm" className="min-h-10 gap-1.5"
                                    onClick={(e) => { e.stopPropagation(); setPmocDocumentsOsId(os.id); }}
                                  >
                                    <Files className="h-3.5 w-3.5" />
                                    Gerar documentos PMOC
                                  </Button>
                                )}
                                {isActive && (
                                  <Button
                                    variant="destructive-ghost" size="icon" className="min-h-10 min-w-10"
                                    title={td.occurrences.skipTitle}
                                    onClick={(e) => { e.stopPropagation(); setCancelingOsId(os.id); }}
                                  >
                                    <SkipForward className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
              {!isMobile && occurrences.length > 0 && <DataTablePagination page={occPagination.page} totalPages={occPagination.totalPages} totalItems={occPagination.totalItems} from={occPagination.from} to={occPagination.to} pageSize={occPagination.pageSize} onPageChange={occPagination.setPage} onPageSizeChange={occPagination.setPageSize} />}
            </CardContent>
          </Card>
        );

        const callsContent = (
          <PortalCallsPanel
            calls={contractPortalCalls.calls}
            isLoading={contractPortalCalls.isLoading}
            isError={contractPortalCalls.isError}
            canManage={isAdminOrGestor() || hasPermission('fn:create_os')}
            isConverting={contractPortalCalls.convertCall.isPending}
            isClosing={contractPortalCalls.closeCall.isPending}
            onRetry={() => { void contractPortalCalls.refetch(); }}
            onConvert={(callId) => contractPortalCalls.convertCall.mutateAsync(callId)}
            onCloseWithoutOs={(callId) => contractPortalCalls.closeCall.mutateAsync(callId)}
            onOpenServiceOrder={(serviceOrderId) => navigate(`/ordens-servico?os=${encodeURIComponent(serviceOrderId)}`)}
          />
        );

        // Aba "Financeiro" (própria, em todo contrato). Recorte SÓ deste contrato
        // (financial_transactions filtradas por contract_id). Mini-resumo no topo
        // (previsto / recebido / pendente / atrasado) + lista das parcelas com
        // status (pago/pendente/atrasado) + ações Nova Receita e Aplicar a todas.
        // NÃO duplica a tela geral de Movimentações — é só o que toca o contrato.
        // ── Seção Faturamento Recorrente (Onda C) ─────────────────────────────
        // Gate: módulo 'cobrancas' ativo + conta de recebimento ativa + cliente vinculado.
        const tdBilling = td.billing;
        const showBillingSection =
          hasCobrancas && isPaymentActive && !!contract.customer_id;

        // Badge de status da assinatura (saturado, texto branco — regra CEO).
        function subStatusBadge(status: string) {
          const tSub = MESSAGES[locale].app.charges.subscriptions.status;
          const map: Record<string, { label: string; className: string }> = {
            active:    { label: tSub.active,    className: 'bg-emerald-500 text-white' },
            overdue:   { label: tSub.overdue,   className: 'bg-destructive text-white' },
            cancelled: { label: tSub.cancelled, className: 'bg-slate-500 text-white' },
            paused:    { label: tSub.paused,    className: 'bg-amber-500 text-white' },
            pending:   { label: tSub.pending,   className: 'bg-amber-500 text-white' },
          };
          const cfg = map[status] ?? { label: status, className: 'bg-muted text-muted-foreground' };
          return (
            <Badge className={cn('shrink-0 capitalize', cfg.className)}>
              {cfg.label}
            </Badge>
          );
        }

        const billingSection = showBillingSection ? (
          <Card className="w-full min-w-0 max-w-full overflow-hidden border-0 bg-muted/25 shadow-none">
            <CardHeader className="flex flex-col items-start justify-between space-y-2 sm:flex-row sm:items-center sm:space-y-0">
              <CardTitle className="flex min-w-0 items-center gap-2 text-base sm:text-lg">
                <RefreshCw className="h-5 w-5 shrink-0 text-emerald-500" />
                <span className="min-w-0 break-words">{tdBilling.sectionTitle}</span>
              </CardTitle>
              {!activeContractSubscription && (
                <Button
                  size="sm"
                  className="w-full sm:w-auto min-h-11 sm:min-h-9 active:scale-[0.98] transition-transform rounded-xl"
                  onClick={() => setShowBillingDialog(true)}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  {tdBilling.activateBtn}
                </Button>
              )}
            </CardHeader>
            <CardContent className="min-w-0 space-y-3">
              <p className="text-xs text-muted-foreground break-words">{tdBilling.sectionDesc}</p>

              {contractSubscriptions.isLoading ? (
                <div className="flex items-center gap-2 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">…</span>
                </div>
              ) : activeContractSubscription ? (
                <div className="rounded-xl bg-background/70 p-4 min-w-0 space-y-3">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm min-w-0">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{tdBilling.valueLabel}</p>
                      <p className="mt-0.5 font-semibold tabular-nums break-words">
                        {formatBRL(Number(activeContractSubscription.value))}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{tdBilling.cycleLabel}</p>
                      <p className="mt-0.5 font-medium break-words">
                        {MESSAGES[locale].app.charges.subscriptions.cycles[
                          activeContractSubscription.cycle as keyof typeof MESSAGES['pt-br']['app']['charges']['subscriptions']['cycles']
                        ] ?? activeContractSubscription.cycle}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{tdBilling.nextDueLabel}</p>
                      <p className="mt-0.5 font-medium break-words">
                        {activeContractSubscription.next_due_date
                          ? (() => {
                              const [y, m, d] = activeContractSubscription.next_due_date.split('-').map(Number);
                              return new Date(y, m - 1, d).toLocaleDateString('pt-BR', {
                                day: '2-digit', month: '2-digit', year: 'numeric',
                              });
                            })()
                          : '—'}
                      </p>
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{tdBilling.statusLabel}</p>
                      <div className="mt-0.5">{subStatusBadge(activeContractSubscription.status)}</div>
                    </div>
                  </div>
                  <NoticeBanner variant="neutral">
                    {tdBilling.activeSourceHint}
                  </NoticeBanner>
                  {financeIndeterminate && (
                    <NoticeBanner variant="warning" title={tdBilling.duplicateSourceTitle}>
                      {tdBilling.duplicateSourceDescription}
                    </NoticeBanner>
                  )}
                  <div className="border-t pt-3 flex justify-end">
                    <Button
                      variant="destructive-ghost"
                      size="sm"
                      className="min-h-11 sm:min-h-9 active:scale-[0.98] transition-transform rounded-xl"
                      onClick={() => setBillingCancelTarget(activeContractSubscription)}
                      disabled={contractSubscriptions.manageSubscription.isPending}
                    >
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      {tdBilling.cancelBtn}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center py-4">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full min-h-11 sm:min-h-9 active:scale-[0.98] transition-transform rounded-xl"
                    onClick={() => setShowBillingDialog(true)}
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    {tdBilling.activateBtn}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : null;

        const financialContent = (
          <div className="space-y-6 min-w-0 w-full">
            {/* Mini-resumo: 4 KPIs do contrato. Grid 2 colunas no mobile, 4 no desktop. */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Card className="min-w-0 border-0 bg-primary text-primary-foreground shadow-none">
                <CardContent className="p-3 sm:p-4 min-w-0">
                  <p className="text-xs text-primary-foreground/75 uppercase tracking-wider truncate">{td.financial.kpiPlanned}</p>
                  <p className="mt-1 text-base sm:text-lg font-bold break-words tabular-nums">{money(totalReceivable)}</p>
                </CardContent>
              </Card>
              <Card className="min-w-0 border-0 bg-success text-white shadow-none">
                <CardContent className="p-3 sm:p-4 min-w-0">
                  <p className="text-xs text-white/75 uppercase tracking-wider truncate">{td.financial.kpiReceived}</p>
                  <p className="mt-1 text-base sm:text-lg font-bold break-words tabular-nums">{money(totalPaid)}</p>
                </CardContent>
              </Card>
              <Card className="min-w-0 border-0 bg-warning text-white shadow-none">
                <CardContent className="p-3 sm:p-4 min-w-0">
                  <p className="text-xs text-white/75 uppercase tracking-wider truncate">{td.financial.kpiPending}</p>
                  <p className="mt-1 text-base sm:text-lg font-bold break-words tabular-nums">{money(totalPending)}</p>
                </CardContent>
              </Card>
              <Card className={cn(
                'min-w-0 border-0 bg-destructive text-white shadow-none',
              )}>
                <CardContent className="p-3 sm:p-4 min-w-0">
                  <p className="text-xs text-white/75 uppercase tracking-wider truncate">
                    {td.financial.kpiOverdue}{overdueCount > 0 ? ` (${overdueCount})` : ''}
                  </p>
                  <p className={cn(
                    'mt-1 text-base sm:text-lg font-bold break-words tabular-nums',
                    'text-white',
                  )}>{money(totalOverdue)}</p>
                </CardContent>
              </Card>
            </div>

            {/* Lista das parcelas (contas a receber) deste contrato + ações. */}
            <Card className="w-full min-w-0 max-w-full overflow-hidden border-0 bg-transparent shadow-none">
              <CardHeader className="flex flex-col items-start justify-between space-y-2 sm:flex-row sm:items-center sm:space-y-0">
                <CardTitle className="flex min-w-0 items-center gap-2 text-base sm:text-lg">
                  <DollarSign className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 break-words">{td.financial.cardReceivablesTitle}</span>
                </CardTitle>
                <div className="flex flex-col gap-2 w-full sm:w-auto sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={showBillingInSchedule}
                      onCheckedChange={handleToggleBillingInSchedule}
                      id="billing-schedule-toggle"
                    />
                    <Label htmlFor="billing-schedule-toggle" className="text-xs cursor-pointer whitespace-nowrap">
                      {showBillingInSchedule ? <Eye className="inline h-3.5 w-3.5 mr-1" /> : <EyeOff className="inline h-3.5 w-3.5 mr-1" />}
                      {td.financial.scheduleToggleLabel}
                    </Label>
                  </div>
                  {(linkedTransactions || []).length > 0 && selectedRecCount === 0 && (
                    <Button size="sm" variant="outline" className="w-full sm:w-auto min-h-11 sm:min-h-9 active:scale-[0.98] transition-transform rounded-xl" onClick={() => {
                      setApplyAccountId('');
                      setApplyCategory('');
                      setShowApplyLinksModal(true);
                    }}>
                      <RefreshCw className="mr-1 h-4 w-4" /> {td.financial.applyToAllBtn}
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="w-full sm:w-auto min-h-11 sm:min-h-9 active:scale-[0.98] transition-transform rounded-xl" onClick={() => {
                    setRecDescription(`${td.financial.defaultDescriptionPrefix} - ${contract.name}`);
                    setShowReceivableModal(true);
                  }}>
                    <Plus className="mr-1 h-4 w-4" /> {td.financial.newRevenueBtn}
                  </Button>
                  {/* "Nova assinatura" ao lado de "Nova receita": as duas são a
                      mesma decisão ("como esse contrato vira dinheiro"), e a
                      cobrança recorrente estava enterrada num card no fim da
                      aba, onde ninguém achava. Só aparece quando ainda NÃO há
                      assinatura ativa — com assinatura, o card abaixo é que
                      mostra status e ações dela. */}
                  {showBillingSection && !activeContractSubscription && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full sm:w-auto min-h-11 sm:min-h-9 active:scale-[0.98] transition-transform rounded-xl"
                      onClick={() => setShowBillingDialog(true)}
                    >
                      <RefreshCw className="mr-1 h-4 w-4" /> {tdBilling.activateBtn}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="min-w-0">
                {/* Painel da COBRANÇA CONTÍNUA. Só aparece quando está ligada:
                    quem não usa não vê ruído. Mostra a REGRA (a cada quanto e
                    em que dia), até onde já existe parcela criada, e as duas
                    ações honestas — alterar a regra e desligar a renovação.
                    Sem isto, ligar seria um caminho sem volta. */}
                {financeIndeterminate && (
                  <div className="mb-4 min-w-0 rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Selo SATURADO: fundo na cor + texto/ícone brancos. */}
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                        <RefreshCw className="h-3 w-3 shrink-0" />
                        {tCont.badge}
                      </span>
                      <div className="ml-auto flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="min-h-11 sm:min-h-9 rounded-xl text-warning active:scale-[0.98] transition-transform"
                          onClick={() => {
                            const entry = Object.entries(FREQUENCY_MONTHS)
                              .find(([, m]) => m === financeIntervalMonths);
                            setContEditFrequency(entry?.[0] ?? 'mensal');
                            setContEditAnchor(financeAnchorDate ?? contract.start_date);
                            setShowContinuousEdit(true);
                          }}
                        >
                          {tCont.editBtn}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="min-h-11 sm:min-h-9 rounded-xl text-destructive active:scale-[0.98] transition-transform"
                          onClick={() => setShowContinuousOff(true)}
                        >
                          {tCont.turnOffBtn}
                        </Button>
                      </div>
                    </div>
                    {financeAnchorDate && (
                      <p className="text-xs text-muted-foreground break-words">
                        {(financeIntervalMonths === 1 ? tCont.statusMonthly : tCont.statusEveryN)
                          .replace('{n}', String(financeIntervalMonths))
                          .replace('{day}', String(parseLocalDate(financeAnchorDate).getDate()))}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground break-words">
                      {continuousLastGenerated
                        ? tCont.statusCovered.replace(
                            '{last}',
                            format(parseLocalDate(continuousLastGenerated), 'MM/yyyy'),
                          )
                        : tCont.statusNoInstallments}
                    </p>
                  </div>
                )}
                {(linkedTransactions || []).length === 0 ? (
                  /* Saída pro buraco real: 19 dos 27 contratos ativos estavam
                     sem nenhuma parcela porque a etapa Financeiro só existe na
                     CRIAÇÃO. O estado vazio deixou de ser um texto morto e
                     virou o caminho. */
                  <EmptyState
                    size="compact"
                    icon={<DollarSign className="h-10 w-10" />}
                    title={td.financial.emptyTitle}
                    description={td.financial.emptyDesc}
                    action={{ label: td.financial.emptyBtn, onClick: openBillingSetup }}
                  />
                ) : (
                  <div className="space-y-2 min-w-0">
                    {/* Barra de seleção em massa. "Selecionar todas" abrange as
                        parcelas do contrato INTEIRO (não só a página visível) —
                        é o pedido: apagar as 48 de uma vez, com uma confirmação
                        só. As ações só aparecem com algo selecionado. */}
                    <div className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-2 sm:flex-row sm:items-center sm:justify-between">
                      {/* Checkbox e Label são IRMÃOS (htmlFor), nunca aninhados:
                          label envolvendo controle dispara o toque duas vezes no
                          mobile e a seleção "não pega". */}
                      <div className="flex min-h-11 items-center gap-2 text-sm sm:min-h-0">
                        <Checkbox
                          id="rec-select-all"
                          className="h-5 w-5 sm:h-4 sm:w-4"
                          checked={allRecSelected}
                          onCheckedChange={toggleAllRecSelected}
                        />
                        <Label htmlFor="rec-select-all" className="cursor-pointer font-medium">
                          {td.financial.selection.selectAll}
                        </Label>
                        {selectedRecCount > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {selectedRecCount === 1
                              ? td.financial.selection.selectedSingle
                              : td.financial.selection.selected.replace('{n}', String(selectedRecCount))}
                          </span>
                        )}
                      </div>
                      {selectedRecCount > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11 sm:min-h-9 rounded-xl active:scale-[0.98] transition-transform"
                            onClick={clearRecSelection}
                          >
                            {td.financial.selection.clear}
                          </Button>
                          <Button
                            size="sm"
                            className="min-h-11 sm:min-h-9 rounded-xl bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.98] transition-transform"
                            onClick={() => {
                              setBulkEditAmount('');
                              setBulkEditAccountId('');
                              setBulkEditCategory('');
                              setShowBulkEditRec(true);
                            }}
                            // Travado durante a rodada de cobrança: mudar o
                            // valor de uma parcela cuja cobrança está sendo
                            // criada neste instante é o furo que a trava de
                            // valor por cobrança viva existe pra impedir.
                            disabled={!!batchProgress}
                          >
                            <Pencil className="mr-1 h-4 w-4" />
                            {td.financial.selection.editBtn} ({selectedRecCount})
                          </Button>
                          {/* Cobrar em lote as parcelas selecionadas. Só
                              aparece com o módulo de cobranças ligado (mesmo
                              gate do botão individual) e quando ao menos uma
                              da seleção é cobrável: botão que não faz nada é
                              pior que botão ausente. A contagem é a da FILA,
                              não a da seleção, pra não prometer 12 e criar 9.
                              O `!!batchProgress ||` segura o botão na tela
                              durante a rodada: cada sucesso invalida as
                              cobranças, a fila encolhe, e sem isso o progresso
                              sumiria no meio da execução. */}
                          {showOnlineCharge && (!!batchProgress || batchChargePartition.queue.length > 0) && (
                            <Button
                              size="sm"
                              className="min-h-11 sm:min-h-9 rounded-xl active:scale-[0.98] transition-transform"
                              onClick={() => { setBatchResult(null); setShowBatchChargeConfirm(true); }}
                              disabled={!!batchProgress}
                            >
                              {batchProgress ? (
                                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                              ) : (
                                <CreditCard className="mr-1 h-4 w-4" />
                              )}
                              {batchProgress
                                ? tCharge.batch.progress
                                    .replace('{done}', String(batchProgress.done))
                                    .replace('{total}', String(batchProgress.total))
                                : `${tCharge.batch.action} (${batchChargePartition.queue.length})`}
                            </Button>
                          )}
                          {canDeleteFinance && (
                            <Button
                              size="sm"
                              variant="destructive"
                              className="min-h-11 sm:min-h-9 rounded-xl active:scale-[0.98] transition-transform"
                              onClick={() => { setBulkDeletePaidAck(false); setShowBulkDeleteRec(true); }}
                              // Mesma razão: apagar a parcela enquanto a
                              // cobrança dela nasce deixaria cobrança órfã na
                              // Asaas, cobrando um valor que não existe mais.
                              disabled={!!batchProgress}
                            >
                              <Trash2 className="mr-1 h-4 w-4" />
                              {td.financial.selection.deleteBtn} ({selectedRecCount})
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                    {/* Seleção inteira incobrável: o botão some (botão que não
                        faz nada é pior que botão ausente), mas o usuário fica
                        sem saber por quê. Esta linha responde, com o motivo de
                        cada uma, sem ocupar espaço quando não é o caso. */}
                    {showOnlineCharge
                      && selectedRecCount > 0
                      && !batchProgress
                      && batchChargePartition.queue.length === 0
                      && batchChargePartition.skipped.length > 0 && (
                      <p className="px-2 text-xs text-muted-foreground break-words">
                        {tCharge.batch.nothingTitle}
                        {': '}
                        {Object.entries(countSkipReasons(batchChargePartition.skipped))
                          .map(([reason, n]) =>
                            ((tCharge.batch.skip as Record<string, string>)[reason] ?? reason)
                              .replace('{n}', String(n))
                              .replace('{max}', String(MAX_CHARGES_PER_BATCH)))
                          .join(', ')}
                        .
                      </p>
                    )}
                    {recPagination.paginatedItems.map(t => {
                      // Status da parcela: pago (verde) > atrasado (vermelho) > pendente (neutro).
                      const isOverdue = !t.is_paid && t.due_date && isBefore(parseLocalDate(t.due_date), todayLocal);
                      // Cobrança online desta parcela: regra espelhada da edge
                      // (src/lib/contract-installment-charge.ts). Motivo de
                      // bloqueio que o card NÃO deixa óbvio vira texto visível
                      // (no toque não existe tooltip de `title`).
                      const liveCharge = liveChargeByInstallment.get(t.id) ?? null;
                      const chargeAvailability = getInstallmentChargeAvailability(t, {
                        contractCustomerId: contract.customer_id ?? null,
                        hasLiveCharge: !!liveCharge,
                      });
                      const chargeBlockedReason =
                        chargeAvailability.kind === 'blocked' && !chargeAvailability.silent
                          ? tCharge.blocked[chargeAvailability.reason as InstallmentChargeBlockReason]
                          : null;
                      return (
                      <div key={t.id} className={cn(
                        'space-y-2 rounded-xl border p-3 text-sm min-w-0',
                        isOverdue && 'border-destructive/40 bg-destructive/5',
                        selectedRecIds.has(t.id) && 'border-primary bg-primary/5',
                      )}>
                        <div className="flex min-w-0 items-start justify-between gap-2">
                          <Checkbox
                            className="mt-0.5 h-5 w-5 shrink-0 sm:h-4 sm:w-4"
                            checked={selectedRecIds.has(t.id)}
                            onCheckedChange={() => toggleRecSelected(t.id)}
                            aria-label={t.description}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{t.description}</p>
                            <p className={cn('break-words text-xs', isOverdue ? 'text-destructive' : 'text-muted-foreground')}>
                              {t.due_date ? `${td.financial.duePrefix} ${format(parseLocalDate(t.due_date), 'dd/MM/yyyy')}` : format(parseLocalDate(t.transaction_date), 'dd/MM/yyyy')}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <Badge variant={t.is_paid ? 'success' : isOverdue ? 'destructive' : 'outline'} className="shrink-0">
                              {t.is_paid ? td.financial.paidBadge : isOverdue ? td.financial.overdueBadge : td.financial.pendingBadge}
                            </Badge>
                            {/* Selo saturado (fundo + texto branco): esta parcela
                                já tem link de pagamento vivo. */}
                            {showOnlineCharge && chargeAvailability.kind === 'charged' && (
                              <Badge variant="info" className="shrink-0 gap-1 whitespace-nowrap">
                                <CreditCard className="h-3 w-3" />
                                {tCharge.chargedBadge}
                              </Badge>
                            )}
                          </div>
                        </div>
                        {/* Motivo de não dar pra cobrar online, quando o card não
                            deixa isso óbvio sozinho. */}
                        {showOnlineCharge && chargeBlockedReason && (
                          <NoticeBanner variant="warning">{chargeBlockedReason}</NoticeBanner>
                        )}
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <span className="font-semibold break-words">{money(Number(t.amount))}</span>
                          <div className="flex items-center gap-1 self-end sm:self-auto shrink-0">
                            {/* Cobrar online / ver a cobrança que já existe.
                                Gate: módulo de cobranças + conta de recebimento
                                ativa (mesmo gate do faturamento recorrente). */}
                            {showOnlineCharge && chargeAvailability.kind === 'charged' && liveCharge && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="min-h-11 min-w-11 sm:h-7 sm:w-7 sm:min-h-7 sm:min-w-7 text-info active:scale-90 transition-transform rounded-xl"
                                title={tCharge.viewAction}
                                aria-label={tCharge.viewAction}
                                onClick={() => handleViewInstallmentCharge(liveCharge)}
                              >
                                <CreditCard className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </Button>
                            )}
                            {showOnlineCharge && chargeAvailability.kind === 'chargeable' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="min-h-11 min-w-11 sm:h-7 sm:w-7 sm:min-h-7 sm:min-w-7 text-primary active:scale-90 transition-transform rounded-xl"
                                title={tCharge.action}
                                aria-label={tCharge.action}
                                onClick={() => setChargeInstallment(t)}
                              >
                                <CreditCard className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </Button>
                            )}
                            {showOnlineCharge && chargeBlockedReason && (
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled
                                className="min-h-11 min-w-11 sm:h-7 sm:w-7 sm:min-h-7 sm:min-w-7 rounded-xl"
                                title={chargeBlockedReason}
                                aria-label={tCharge.action}
                              >
                                <CreditCard className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </Button>
                            )}
                            {!t.is_paid && (
                              <Button variant="ghost" size="icon" className="min-h-11 min-w-11 sm:h-7 sm:w-7 sm:min-h-7 sm:min-w-7 text-success active:scale-90 transition-transform rounded-xl" title={td.financial.tooltipMarkPaid} onClick={() => { markTxPaid.mutateAsync(t.id).then(() => queryClient.invalidateQueries({ queryKey: ['contract-detail'] })); }}>
                                <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" className="min-h-11 min-w-11 sm:h-7 sm:w-7 sm:min-h-7 sm:min-w-7 text-warning active:scale-90 transition-transform rounded-xl" title={td.financial.tooltipEdit} onClick={() => handleOpenEditRec(t)}>
                              <Pencil className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                            </Button>
                            {canDeleteFinance && (
                              <Button variant="ghost" size="icon" className="min-h-11 min-w-11 sm:h-7 sm:w-7 sm:min-h-7 sm:min-w-7 text-destructive active:scale-90 transition-transform rounded-xl" title={td.financial.tooltipDelete} onClick={() => setDeletingRecId(t.id)}>
                                <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                      );
                    })}
                    <div className="flex flex-col gap-1 border-t pt-2 text-sm sm:flex-row sm:justify-between">
                      <span className="text-muted-foreground break-words">{td.financial.totalLabel}: {money(totalReceivable)}</span>
                      <span className="text-muted-foreground break-words">{td.financial.receivedLabel}: {money(totalPaid)}</span>
                    </div>
                    <div className="min-w-0 overflow-x-auto">
                      <DataTablePagination page={recPagination.page} totalPages={recPagination.totalPages} totalItems={recPagination.totalItems} from={recPagination.from} to={recPagination.to} pageSize={recPagination.pageSize} onPageChange={recPagination.setPage} onPageSizeChange={recPagination.setPageSize} />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Faturamento Recorrente — o card completo (status, valor, ciclo,
                ações) só entra quando JÁ existe assinatura. Sem assinatura, a
                entrada é o botão "Nova assinatura" lá em cima, ao lado de
                "Nova receita": o card vazio no fim da aba era invisível na
                prática. */}
            {activeContractSubscription && billingSection}

            {/* Nota fiscal automática (NFS-e por contrato) — só com o módulo
                NFS-e ativo: sem ele os campos fiscais não significam nada pra
                quem vê a tela. Autosave com debounce (decisão do Tech Lead):
                este é o ÚNICO lugar do app que liga a automação — ela nasce
                desligada por lei, então não há motivo pra repetir o bloco no
                wizard de criação. */}
            {hasModule('nfe') && (
              <Card className="w-full min-w-0 max-w-full overflow-hidden">
                <CardHeader className="flex flex-col items-start justify-between gap-2 space-y-0 sm:flex-row sm:items-center">
                  <CardTitle className="flex min-w-0 items-center gap-2 text-base sm:text-lg">
                    <FileText className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 break-words">{tNfseAuto.sectionLabel}</span>
                  </CardTitle>
                  {updateContractNfseAutoRule.isPending ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> {tNfseAuto.savingStatus}
                    </span>
                  ) : nfseDirty ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" /> {tNfseAuto.unsavedStatus}
                    </span>
                  ) : nfseLoadedRef.current ? (
                    <span className="flex items-center gap-1.5 text-xs text-success">
                      <CheckCircle className="h-3.5 w-3.5" /> {tNfseAuto.savedStatus}
                    </span>
                  ) : null}
                </CardHeader>
                <CardContent className="min-w-0 space-y-4">
                  <p className="text-xs text-muted-foreground break-words">{tNfseAuto.sectionHint}</p>

                  {/* Liga/desliga: escolha binária → LabeledSwitch. Wrapper
                      flex-col/items-start porque Label é inline e a raiz do
                      LabeledSwitch é inline-flex (com space-y as duas colam). */}
                  <div className="flex flex-col items-start gap-2">
                    <LabeledSwitch
                      value={nfseEnabled ? 'on' : 'off'}
                      onChange={(v) => setNfseEnabled(v === 'on')}
                      off={{ value: 'off', label: tNfseAuto.off }}
                      on={{ value: 'on', label: tNfseAuto.on }}
                      aria-label={tNfseAuto.sectionLabel}
                    />
                  </div>

                  {/* Sem dia definido no modo "dia fixo" a automação nem liga: o aviso
                      de "tudo certo" só aparece quando a regra já diz quando a nota sai. */}
                  {nfseEnabled && !nfseDayBlocking && !isLoadingTransactions && !contractSubscriptions.isLoading && nfseReadiness?.state === 'ready_installment' && (
                    <NoticeBanner variant="neutral" title={tNfseAuto.readyTitle}>
                      {(nfseReadiness.source === 'asaas'
                        ? tNfseAuto.readyAsaasDescription
                        : tNfseAuto.readyInstallmentDescription)
                        .replace('{date}', nfseReadiness.nextDate
                          ? format(parseLocalDate(nfseReadiness.nextDate), 'dd/MM/yyyy')
                          : '—')
                        .replace('{amount}', nfseReadiness.amount != null
                          ? money(nfseReadiness.amount)
                          : '—')}
                      {nfseTrigger === 'pagamento'
                        ? ` ${tNfseAuto.readyOnPaymentSuffix}`
                        : nfseReadiness.noteDate
                          ? ` ${tNfseAuto.readyNoteDateSuffix.replace('{date}', format(parseLocalDate(nfseReadiness.noteDate), 'dd/MM/yyyy'))}`
                          : ''}
                    </NoticeBanner>
                  )}

                  {nfseEnabled && !isLoadingTransactions && !contractSubscriptions.isLoading && nfseReadiness?.state === 'waiting_asaas_cycle' && (
                    <NoticeBanner variant="info" title={tNfseAuto.waitingAsaasTitle}>
                      {tNfseAuto.waitingAsaasDescription.replace(
                        '{date}',
                        nfseReadiness.nextDate
                          ? format(parseLocalDate(nfseReadiness.nextDate), 'dd/MM/yyyy')
                          : '—',
                      )}
                    </NoticeBanner>
                  )}

                  {nfseEnabled && !isLoadingTransactions && !contractSubscriptions.isLoading && nfseReadiness?.state === 'sync_error' && (
                    <NoticeBanner variant="warning" title={tNfseAuto.syncErrorTitle}>
                      {tNfseAuto.syncErrorDescription}
                    </NoticeBanner>
                  )}

                  {nfseEnabled && !isLoadingTransactions && !contractSubscriptions.isLoading && nfseReadiness?.state === 'missing_source' && (
                    <NoticeBanner
                      variant="warning"
                      title={tNfseAuto.missingSourceTitle}
                      action={tNfseAuto.missingSourceAction}
                      onClick={openBillingSetup}
                    >
                      {tNfseAuto.missingSourceDescription}
                    </NoticeBanner>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>{tNfseAuto.triggerLabel}</Label>
                      <Select value={nfseTrigger} onValueChange={(v) => setNfseTrigger(v as ContractNfseAutoTrigger)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="dia_fixo">{tNfseAuto.triggerFixedDay}</SelectItem>
                          <SelectItem value="vencimento">{tNfseAuto.triggerDueDate}</SelectItem>
                          <SelectItem value="pagamento">{tNfseAuto.triggerPayment}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {/* Dia do mês: só no modo dia_fixo, e obrigatório quando a
                        automação está ligada nesse modo (CHECK do banco). */}
                    {nfseTrigger === 'dia_fixo' && (
                      <div className="space-y-2">
                        <Label>{tNfseAuto.dayLabel}</Label>
                        <NumericInput
                          value={nfseDay}
                          onValueChange={setNfseDay}
                          placeholder={tNfseAuto.dayPlaceholder}
                        />
                        {nfseDayBlocking ? (
                          <p className="flex items-start gap-1.5 text-xs text-destructive break-words">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {tNfseAuto.dayRequiredHint}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground break-words">{tNfseAuto.dayClampHint}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>{tNfseAuto.descriptionLabel}</Label>
                    <Textarea
                      value={nfseDescription}
                      onChange={(e) => setNfseDescription(e.target.value)}
                      placeholder={tNfseAuto.descriptionPlaceholder}
                      rows={2}
                    />
                    <p className="text-xs text-muted-foreground break-words">{tNfseAuto.descriptionHint}</p>
                  </div>

                  {/* Dados fiscais: overrides opcionais, nulo = herda do tipo
                      de serviço do contrato (resolvido no banco, nunca aqui —
                      este bloco só EXIBE o valor herdado como apoio). */}
                  <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">{tNfseAuto.fiscalSectionLabel}</p>
                      <p className="text-xs text-muted-foreground break-words">{tNfseAuto.fiscalSectionHint}</p>
                    </div>
                    {!nfseSelectedServiceType && (
                      <NoticeBanner variant="info">{tNfseAuto.fiscalNoServiceTypeHint}</NoticeBanner>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">{tNfseAuto.codigoServicoLabel}</Label>
                        <TaxCodeCombobox
                          type="servico"
                          value={nfseCodigoServico}
                          onSelect={(codigo) => setNfseCodigoServico(codigo)}
                          placeholder={tNfseAuto.placeholderTaxSearch}
                        />
                        <p className="text-[11px] text-muted-foreground break-words">
                          {nfseSelectedServiceType?.codigo_servico
                            ? `${tNfseAuto.inheritedFromPrefix} ${nfseSelectedServiceType.codigo_servico}`
                            : tNfseAuto.inheritedNone}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">{tNfseAuto.codigoTribMunLabel}</Label>
                        <Input
                          value={nfseCodigoTribMun}
                          onChange={(e) => setNfseCodigoTribMun(e.target.value.replace(/\D/g, '').slice(0, 3))}
                          inputMode="numeric"
                          maxLength={3}
                        />
                        <p className="text-[11px] text-muted-foreground break-words">
                          {nfseSelectedServiceType?.codigo_tributacao_municipal
                            ? `${tNfseAuto.inheritedFromPrefix} ${nfseSelectedServiceType.codigo_tributacao_municipal}`
                            : tNfseAuto.inheritedNone}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">{tNfseAuto.codigoNbsLabel}</Label>
                        <TaxCodeCombobox
                          type="nbs"
                          value={nfseCodigoNbs}
                          onSelect={(codigo) => setNfseCodigoNbs(codigo)}
                          placeholder={tNfseAuto.placeholderTaxSearch}
                        />
                        <p className="text-[11px] text-muted-foreground break-words">
                          {nfseSelectedServiceType?.codigo_nbs
                            ? `${tNfseAuto.inheritedFromPrefix} ${nfseSelectedServiceType.codigo_nbs}`
                            : tNfseAuto.inheritedNone}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm font-medium">{tNfseAuto.issAliquotaLabel}</Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={nfseIssAliquota}
                          onChange={(e) => setNfseIssAliquota(e.target.value)}
                          placeholder="5"
                        />
                        <p className="text-[11px] text-muted-foreground break-words">
                          {nfseSelectedServiceType?.iss_aliquota != null
                            ? `${tNfseAuto.inheritedFromPrefix} ${nfseSelectedServiceType.iss_aliquota}%`
                            : tNfseAuto.inheritedNone}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        );

        // Ocorrências, Chamados e Financeiro são abas próprias em todo contrato.
        return (
          <SettingsSidebarLayout
            tabs={isPmoc ? pmocSidebarTabs : commonSidebarTabs}
            activeTab={pmocTab}
            onTabChange={(v) => setPmocTab(v as 'overview' | 'equipamentos' | 'ocorrencias' | 'chamados' | 'historico' | 'financeiro' | 'documentos' | 'cronograma')}
          >
            {pmocTab === 'overview' && overviewContent}
            {pmocTab === 'ocorrencias' && occurrencesContent}
            {pmocTab === 'chamados' && callsContent}
            {pmocTab === 'equipamentos' && (
              <ContractEnvironmentsTab contract={contract} />
            )}
            {isPmoc && pmocTab === 'historico' && id && (
              <PmocExecutionHistoryTab contractId={id} isPmoc={isPmoc} />
            )}
            {pmocTab === 'financeiro' && financialContent}
            {isPmoc && pmocTab === 'documentos' && id && (
              <PmocContractDocsTab
                contractId={id}
                customerId={contract.customer_id ?? null}
                templateContext={pmocTemplateContext}
                responsibleTechnicianId={
                  (contract as unknown as { responsible_technician_id?: string | null })
                    .responsible_technician_id ?? null
                }
                portalDocumentsReleased={
                  (contract as unknown as { portal_documents_released?: boolean | null })
                    .portal_documents_released ?? false
                }
              />
            )}
            {!isPmoc && pmocTab === 'documentos' && id && (
              <ContractAttachmentsSection
                contractId={id}
                showPortalToggle
                portalDocumentsReleased={
                  (contract as unknown as { portal_documents_released?: boolean | null })
                    .portal_documents_released ?? false
                }
              />
            )}
            {isPmoc && pmocTab === 'cronograma' && id && (
              <PmocContractCronogramaTab contractId={id} />
            )}
          </SettingsSidebarLayout>
        );
      })()}

      {/* Receivable modal */}
      <ResponsiveModal open={showReceivableModal} onOpenChange={setShowReceivableModal} title={td.financial.newRevenueTitle}>
        <div className="space-y-4 p-1">
          <div>
            <Label>{td.financial.descLabel}</Label>
            <Input value={recDescription} onChange={e => setRecDescription(e.target.value)} placeholder={td.financial.descPlaceholder} />
          </div>
          <div>
            <Label>{td.financial.amountLabel}</Label>
            {/* Dinheiro tem formatação própria: NÃO usa `type="number"` (colar
                "4.550" vira 4,55 — bug real do sócio, ver comentário no
                handler) nem `NumericInput`. */}
            <Input inputMode="numeric" value={recAmountDisplay} onChange={handleRecAmountChange} onPaste={handleRecAmountPaste} placeholder="0,00" />
          </div>
          <div>
            <Label>{td.financial.accountLabel}</Label>
            <SearchableSelect
              options={accountOptions}
              value={recAccountId}
              onValueChange={setRecAccountId}
              placeholder={td.financial.accountPlaceholder}
              searchPlaceholder={td.financial.accountSearch}
            />
            <p className="text-xs text-muted-foreground mt-1">{td.financial.accountHint}</p>
          </div>
          <div>
            <Label>{td.financial.categoryLabel}</Label>
            <CategorySelectField
              type="entrada"
              value={recCategory}
              onValueChange={setRecCategory}
              placeholder={td.financial.categoryPlaceholder}
              searchPlaceholder={td.financial.categorySearch}
            />
          </div>
          {/* Centro de custo — mesma régua do resto do domínio: sempre
              opcional, some da tela pra quem não usa (zero centros ativos
              cadastrados). Herdado por TODAS as parcelas da série, igual
              conta/categoria acima. */}
          {activeCostCenters.length > 0 && (
            <div>
              <Label>{fin.costCenters.fieldLabel}</Label>
              <CostCenterSelect value={recCostCenterId} onValueChange={setRecCostCenterId} />
            </div>
          )}
          <div>
            <Label>{td.financial.dueDateLabel}</Label>
            <DatePicker
              min={recDueDateMin}
              max={recDueDateMax}
              value={recDueDate}
              onValueChange={setRecDueDate}
              placeholder={MESSAGES[locale].app.common.datePicker.placeholder}
            />
            {recDueDateYearInvalid && (
              <p className="text-xs text-destructive mt-1">
                {td.financial.dueDateYearError.replace('{min}', String(MIN_TRANSACTION_YEAR)).replace('{max}', String(new Date().getFullYear() + MAX_TRANSACTION_YEAR_AHEAD))}
              </p>
            )}
            {/* Vencimento no passado é ESCOLHA, nunca default: o botão
                "Configurar cobrança" já abre com a próxima data válida. Quem
                escolhe uma data antiga de propósito é avisado do que vai
                acontecer, e segue. */}
            {recIsRetroactive && !recDueDateYearInvalid && (
              <p className="mt-1 flex items-start gap-1.5 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 break-words">{td.financial.retroWarning}</span>
              </p>
            )}
          </div>
          <div>
            <Label>{td.financial.recurrenceLabel}</Label>
            <Select value={recFrequency} onValueChange={setRecFrequency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCY_OPTIONS.map(f => (
                  <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* Duração da cobrança: escolha binária → LabeledSwitch. Fica
              DEPOIS da recorrência de propósito: só faz sentido depois de o
              usuário escolher uma frequência que se repita. Wrapper é
              flex-col/items-start porque Label é inline e a raiz do
              LabeledSwitch é inline-flex (com space-y as duas colam). */}
          <div className="flex flex-col items-start gap-2 rounded-xl border bg-muted/30 p-3">
            <Label>{tCont.sectionLabel}</Label>
            <LabeledSwitch
              value={recIsContinuous ? 'on' : 'off'}
              onChange={(v) => setRecContinuous(v === 'on')}
              off={{ value: 'off', label: tCont.off }}
              on={{ value: 'on', label: tCont.on }}
              disabled={!recContinuousAvailable}
              aria-label={tCont.sectionLabel}
            />
            {/* Desligado e disponível não ganha texto: quem explica a série
                 fechada é o campo "Quantidade de parcelas" logo abaixo. */}
            {(!recContinuousAvailable || recIsContinuous) && (
              <p className="text-xs text-muted-foreground break-words">
                {recContinuousAvailable ? tCont.hint : tCont.disabledHint}
              </p>
            )}
            {recIsContinuous && (
              <>
                <p className="text-xs text-muted-foreground break-words">{tCont.scopeNote}</p>
                <p className="text-xs text-muted-foreground break-words">{tCont.anchorNote}</p>
              </>
            )}
          </div>
          {recFrequency !== 'unica' && !recIsContinuous && (
            <div>
              <Label>{td.financial.installmentsLabel}</Label>
              <NumericInput
                value={recInstallments}
                onValueChange={(v) => {
                  // Trava aqui, não só no botão: sem isso o campo aceitava
                  // "14444" e o botão chegava a anunciar "Criar 14444 Parcelas"
                  // (print do sócio). Assim que ultrapassa o teto, volta pro teto.
                  if (v === '') { setRecInstallments(v); return; }
                  const n = parseInt(v, 10);
                  setRecInstallments(Number.isFinite(n) ? String(Math.min(n, MAX_REPETITION_COUNT)) : v);
                }}
                placeholder="12"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {td.financial.installmentsMaxHint.replace('{max}', String(MAX_REPETITION_COUNT))}
              </p>
            </div>
          )}
          {/* Preview da SÉRIE: deixa explícito que 48x R$ 180 são R$ 8.640 no
              total, e não R$ 180 fatiados em 48. Mesma fonte da gravação. */}
          {recReceivablePlan.length > 1 && (
            <div className="rounded-xl border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
              <p className="break-words">
                {td.financial.repetitionSummary
                  .replace('{count}', String(recReceivablePlan.length))
                  .replace('{amount}', money(recReceivablePlan[0].amount))
                  .replace('{total}', money(repetitionTotal(recReceivablePlan[0].amount, recReceivablePlan.length)))}
              </p>
              {/* Com contínuo, "somando X" é só o LOTE INICIAL. A tela tem que
                  dizer até quando as parcelas já estão criadas e que o resto
                  vem sozinho — nunca prometer infinito. */}
              {recIsContinuous && (
                <p className="break-words">
                  {tCont.summary
                    .replace('{count}', String(recReceivablePlan.length))
                    .replace(
                      '{last}',
                      format(
                        parseLocalDate(
                          continuousLastDueDate(recFirstDue, recIntervalMonths, recEffectiveCount),
                        ),
                        'MM/yyyy',
                      ),
                    )}
                </p>
              )}
            </div>
          )}
          <Button
            className="w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl"
            onClick={handleCreateReceivable}
            disabled={recSaving || !recDescription || !recAmount || recInstallmentsExceedsMax || recDueDateYearInvalid}
          >
            {recSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            {/* O botão anuncia a contagem REAL que vai ser gravada. Com
                contínuo quem manda é floor(24/passo)+1, não o campo. */}
            {recIsContinuous
              ? td.financial.createContinuous.replace('{n}', String(recEffectiveCount))
              : recFrequency !== 'unica'
                ? td.financial.createInstallments.replace('{n}', String(recEffectiveCount))
                : td.financial.createSingle}
          </Button>
        </div>
      </ResponsiveModal>

      {/* Aplicar conta/categoria a TODAS as parcelas deste contrato.
          Resolve contratos antigos cujas parcelas nasceram sem vínculo. */}
      <ResponsiveModal open={showApplyLinksModal} onOpenChange={setShowApplyLinksModal} title={td.financial.applyLinksTitle}>
        <div className="space-y-4 p-1">
          <p className="text-sm text-muted-foreground"
            dangerouslySetInnerHTML={{ __html: td.financial.applyLinksDesc.replace('{n}', String((linkedTransactions || []).length)) }}
          />
          <div>
            <Label>{td.financial.accountLabel}</Label>
            <SearchableSelect
              options={accountOptions}
              value={applyAccountId}
              onValueChange={setApplyAccountId}
              placeholder={td.financial.applyAccountPlaceholder}
              searchPlaceholder={td.financial.accountSearch}
            />
          </div>
          <div>
            <Label>{td.financial.categoryLabel}</Label>
            <CategorySelectField
              type="entrada"
              value={applyCategory}
              onValueChange={setApplyCategory}
              placeholder={td.financial.categoryPlaceholder}
              searchPlaceholder={td.financial.categorySearch}
            />
          </div>
          <Button
            className="w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl"
            onClick={handleApplyLinksToAllParcels}
            disabled={applySaving || (!applyAccountId && !applyCategory)}
          >
            {applySaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            {(linkedTransactions || []).length === 1
              ? td.financial.applyBtn.replace('{n}', String((linkedTransactions || []).length))
              : td.financial.applyBtnPlural.replace('{n}', String((linkedTransactions || []).length))}
          </Button>
        </div>
      </ResponsiveModal>

      {/* ── Cobrança em LOTE: confirmação ANTES de tocar o gateway ───────────
          Cada linha deste dialog vira cobrança de verdade na Asaas, sem
          desfazer em massa. Por isso a confirmação nomeia quantas e quanto, diz
          que o cliente escolhe a forma no link, e LISTA o que ficou de fora com
          o motivo: o usuário selecionou 12 e vai gerar 9, ele precisa saber por
          quê antes, não depois. */}
      <AlertDialog open={showBatchChargeConfirm} onOpenChange={setShowBatchChargeConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {batchChargePartition.queue.length === 1
                ? tCharge.batch.confirmTitleSingle
                : tCharge.batch.confirmTitle.replace('{n}', String(batchChargePartition.queue.length))}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-left">
                <p className="break-words">
                  {tCharge.batch.confirmTotal.replace('{total}', formatBRL(batchChargePartition.total))}
                </p>
                <p className="break-words">{tCharge.batch.confirmIrreversible}</p>
                {batchChargePartition.skipped.length > 0 && (
                  <div className="rounded-xl border bg-muted/40 p-2.5">
                    <p className="text-xs font-semibold">{tCharge.batch.confirmSkippedTitle}</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                      {Object.entries(countSkipReasons(batchChargePartition.skipped)).map(([reason, n]) => (
                        <li key={reason} className="break-words">
                          {((tCharge.batch.skip as Record<string, string>)[reason] ?? reason)
                            .replace('{n}', String(n))
                            .replace('{max}', String(MAX_CHARGES_PER_BATCH))}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCharge.batch.confirmCancel}</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void handleRunBatchCharge(); }}>
              {batchChargePartition.queue.length === 1
                ? tCharge.batch.confirmBtnSingle
                : tCharge.batch.confirmBtn.replace('{n}', String(batchChargePartition.queue.length))}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Resumo da rodada: o que entrou, o que falhou e por quê ────────────
          Toast não serve aqui: a informação é uma lista e some antes de ser
          lida. Falha em dinheiro nunca pode ser silenciosa, então o resumo
          nomeia QUAL parcela falhou com a mensagem que veio da Asaas, sem
          reescrever pra "não foi possível". */}
      <ResponsiveModal
        open={!!batchResult}
        onOpenChange={(v) => { if (!v) setBatchResult(null); }}
        title={tCharge.batch.resultTitle}
      >
        {batchResult && (
          <div className="space-y-3 p-1">
            <p className="text-sm break-words">
              {batchResult.created === 0
                ? tCharge.batch.resultNone
                : batchResult.created === 1
                  ? tCharge.batch.resultCreatedSingle
                  : tCharge.batch.resultCreated.replace('{n}', String(batchResult.created))}
            </p>
            {batchResult.orphans > 0 && (
              <p className="flex items-start gap-1.5 text-sm text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {tCharge.batch.resultOrphans.replace('{n}', String(batchResult.orphans))}
                </span>
              </p>
            )}
            {batchResult.aborted && (
              <p className="flex items-start gap-1.5 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {tCharge.batch.resultAborted
                    .replace('{n}', String(CONSECUTIVE_FAILURES_TO_ABORT))
                    .replace('{rest}', String(batchResult.notAttempted))}
                </span>
              </p>
            )}
            {batchResult.failures.length > 0 && (
              <NoticeBanner
                variant="destructive"
                title={tCharge.batch.resultFailuresTitle.replace('{n}', String(batchResult.failures.length))}
              >
                <ul className="mt-1 space-y-1.5 text-xs">
                  {batchResult.failures.map((f) => (
                    <li key={f.installmentId} className="min-w-0 break-words">
                      <strong>{f.label}</strong>
                      <span className="opacity-80"> {f.message}</span>
                    </li>
                  ))}
                </ul>
              </NoticeBanner>
            )}
            {(batchResult.failures.length > 0 || batchResult.notAttempted > 0) && (
              <p className="text-xs text-muted-foreground break-words">{tCharge.batch.resultRetryHint}</p>
            )}
            <Button
              className="w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl"
              onClick={() => setBatchResult(null)}
            >
              {tCharge.batch.close}
            </Button>
          </div>
        )}
      </ResponsiveModal>

      {/* ── Cobrança contínua: alterar a REGRA (passo + âncora) ──────────────
          Mudar o dia de vencimento é mudar a ÂNCORA, não editar uma parcela:
          editar uma parcela resolve aquela, e as PRÓXIMAS voltam pro dia
          antigo, porque a âncora é a regra. Este modal é o que evita que a
          única saída seja desligar e configurar tudo de novo. */}
      <ResponsiveModal open={showContinuousEdit} onOpenChange={setShowContinuousEdit} title={tCont.editTitle}>
        <div className="space-y-4 p-1">
          <p className="text-sm text-muted-foreground break-words">{tCont.editDesc}</p>
          <div>
            <Label>{tCont.editFrequencyLabel}</Label>
            <Select value={contEditFrequency} onValueChange={setContEditFrequency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCY_OPTIONS.filter(f => f.value !== 'unica').map(f => (
                  <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{tCont.editAnchorLabel}</Label>
            <DatePicker
              min={recDueDateMin}
              max={recDueDateMax}
              value={contEditAnchor}
              onValueChange={setContEditAnchor}
              placeholder={MESSAGES[locale].app.common.datePicker.placeholder}
            />
            <p className="mt-1 text-xs text-muted-foreground break-words">{tCont.editAnchorHint}</p>
          </div>
          <Button
            className="w-full min-h-11 active:scale-[0.98] transition-transform rounded-xl"
            onClick={handleSaveContinuousRule}
            disabled={contSaving || !contEditAnchor}
          >
            {contSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
            {tCont.editSave}
          </Button>
        </div>
      </ResponsiveModal>

      {/* Desligar a renovação. Nenhuma parcela existente é tocada. */}
      <AlertDialog open={showContinuousOff} onOpenChange={setShowContinuousOff}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tCont.turnOffTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tCont.turnOffDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={contSaving}>{tCont.turnOffCancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); void handleTurnOffContinuous(); }}
              disabled={contSaving}
            >
              {contSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {tCont.turnOffConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation dialog - requires typing contract name */}
      <AlertDialog open={showDeleteDialog} onOpenChange={(open) => { setShowDeleteDialog(open); if (!open) setDeleteConfirmed(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{td.deleteDialog.title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>{td.deleteDialog.confirmQuestion.replace('{name}', contract.name)}</p>
                <p className="text-sm">{td.deleteDialog.willDelete}</p>
                <ul className="text-sm list-disc pl-5 space-y-1">
                  <li>{td.deleteDialog.osCount.replace('{n}', String(occurrences.length))}</li>
                  <li>{td.deleteDialog.openBilling.replace('{n}', String((linkedTransactions || []).filter(t => !t.is_paid).length))}</li>
                  <li>{td.deleteDialog.itemsCount.replace('{n}', String(items.length))}</li>
                  <li>{td.deleteDialog.billingAlerts}</li>
                </ul>
                {(linkedTransactions || []).filter(t => t.is_paid).length > 0 && (
                  <p className="text-sm text-muted-foreground"
                    dangerouslySetInnerHTML={{ __html: (
                      (linkedTransactions || []).filter(t => t.is_paid).length === 1
                        ? td.deleteDialog.paidPreserved_one
                        : td.deleteDialog.paidPreserved_other
                    ).replace('{n}', String((linkedTransactions || []).filter(t => t.is_paid).length)) }}
                  />
                )}
                <p className="text-sm font-medium text-destructive">{td.deleteDialog.irreversible}</p>
                <div className="flex items-center gap-2 pt-2">
                  <Checkbox
                    id="delete-confirm"
                    checked={deleteConfirmed}
                    onCheckedChange={(v) => setDeleteConfirmed(!!v)}
                  />
                  <Label htmlFor="delete-confirm" className="text-sm cursor-pointer">{td.deleteDialog.checkLabel}</Label>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{td.deleteDialog.cancelBtn}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteContract}
              disabled={isDeleting || !deleteConfirmed}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
              {td.deleteDialog.deleteBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Renew / Estender — estende ESTE contrato e gera o próximo ciclo de
          visitas (sem criar contrato novo). Mobile = drawer de baixo via
          ResponsiveModal. Escolha de +6 / +12 meses (default 12). */}
      <ResponsiveModal
        open={showRenewDialog}
        onOpenChange={(open) => {
          if (isRenewing) return;
          setShowRenewDialog(open);
          if (!open) setRenewalConflict(null);
        }}
        title={td.renew.title}
      >
        <div className="space-y-4 p-1">
          <p className="text-sm text-muted-foreground break-words">
            {td.renew.desc}
          </p>
          <div className="space-y-2">
            <Label>{td.renew.extendBy}</Label>
            <div className="grid grid-cols-2 gap-2">
              {[6, 12].map((m) => (
                <Button
                  key={m}
                  type="button"
                  variant={renewExtraMonths === m ? 'default' : 'outline'}
                  className="min-h-11 active:scale-[0.98] transition-transform rounded-xl"
                  onClick={() => setRenewExtraMonths(m)}
                >
                  +{m} {td.renew.months}
                </Button>
              ))}
            </div>
          </div>
          <div className="rounded-xl border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
            <p>{td.renew.currentHorizon}: <strong>{contract.horizon_months} {td.renew.months}</strong> → {td.renew.newHorizon}: <strong>{contract.horizon_months + renewExtraMonths} {td.renew.months}</strong></p>
            <p>{td.renew.frequency}: {getFrequencyLabel(contract.frequency_type, contract.frequency_value)}</p>
          </div>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button variant="outline" className="min-h-11 active:scale-[0.98] transition-transform rounded-xl" onClick={() => setShowRenewDialog(false)} disabled={isRenewing}>
              {td.renew.cancelBtn}
            </Button>
            <Button className="min-h-11 active:scale-[0.98] transition-transform rounded-xl" onClick={() => handleRenewContract()} disabled={isRenewing}>
              {isRenewing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              {td.renew.renewBtn.replace('{n}', String(renewExtraMonths))}
            </Button>
          </div>
        </div>
      </ResponsiveModal>

      <ScheduleConflictDialog
        open={renewalConflict !== null}
        conflicts={renewalConflict?.conflicts ?? []}
        canOverride={companySettings?.allow_schedule_conflicts !== false}
        isLoading={isRenewing}
        onCancel={() => setRenewalConflict(null)}
        onOverride={(reason) => handleRenewContract(reason)}
      />

      {/* Edit contract */}
      <ContractFormDialog open={showEditForm} onOpenChange={setShowEditForm} editContract={contract} onCreated={(newId) => { if (newId !== id) navigate(`/contratos/${newId}`); else queryClient.invalidateQueries({ queryKey: ['contract-detail'] }); }} />

      {/* Edit receivable modal */}
      <ResponsiveModal open={showEditRecModal} onOpenChange={setShowEditRecModal} title={td.financial.editReceivableTitle}>
        <div className="space-y-4 p-1">
          <div><Label>{td.financial.descLabel}</Label><Input value={editRecDescription} onChange={e => setEditRecDescription(e.target.value)} /></div>
          <div>
            <Label>{td.financial.amountLabel}</Label>
            {/* Valor travado quando a parcela já tem cobrança online gerada:
                mudar aqui sumiria com dinheiro quando o cliente pagasse o link
                antigo. Descrição e vencimento continuam editáveis. */}
            <Input
              inputMode="numeric"
              value={editRecAmountDisplay}
              onChange={handleEditRecAmountChange}
              onPaste={handleEditRecAmountPaste}
              disabled={pendingEditData?.valueLocked === true}
            />
            {pendingEditData?.valueLocked === true && (
              <NoticeBanner variant="warning" className="mt-2">
                {tCharge.valueLocked.single}
              </NoticeBanner>
            )}
          </div>
          <div><Label>{td.financial.dueDateLabel}</Label><DatePicker value={editRecDueDate} onValueChange={setEditRecDueDate} placeholder={MESSAGES[locale].app.common.datePicker.placeholder} /></div>
          <div className="flex flex-col gap-2 pt-2">
            <Button className="min-h-11 active:scale-[0.98] transition-transform rounded-xl" onClick={() => setShowBulkEditPrompt(true)} disabled={editRecSaving}>
              {editRecSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />} {td.financial.saveBtn}
            </Button>
          </div>
        </div>
      </ResponsiveModal>

      {/* Bulk edit prompt */}
      <AlertDialog open={showBulkEditPrompt} onOpenChange={setShowBulkEditPrompt}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{td.financial.bulkEditTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {td.financial.bulkEditDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel disabled={editRecSaving}>{td.deleteDialog.cancelBtn}</AlertDialogCancel>
            <Button variant="outline" disabled={editRecSaving} onClick={() => handleSaveEditRec(false)}>
              {editRecSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />} {td.financial.bulkEditSingle}
            </Button>
            <Button disabled={editRecSaving} onClick={() => handleSaveEditRec(true)}>
              {editRecSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />} {td.financial.bulkEditAll}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Regenerate PMOC token (destrutivo: invalida QR Code físico antigo) */}
      <AlertDialog open={showRegenerateDialog} onOpenChange={setShowRegenerateDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{td.regenerateToken.title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p dangerouslySetInnerHTML={{ __html: td.regenerateToken.desc1 }} />
                <p className="text-sm">{td.regenerateToken.desc2}</p>
                <p className="text-sm font-medium text-destructive">{td.regenerateToken.desc3}</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={regenerateToken.isPending}>{td.regenerateToken.cancelBtn}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRegenerateToken}
              disabled={regenerateToken.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {regenerateToken.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              {td.regenerateToken.confirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Planejamento individual da visita: usa a OS real como fonte única e,
          neste contexto, qualquer mudança de data afeta somente esta visita. */}
      <ServiceOrderFormDialog
        open={!!planningOccurrence}
        onOpenChange={(open) => { if (!open) setPlanningOccurrenceId(null); }}
        serviceOrder={planningOccurrence}
        onSubmit={handleOccurrencePlanningSubmit}
        isLoading={updateServiceOrder.isPending}
        contractDateChangeScope="single"
        contractPlanningMode
        editTitle={td.occurrences.planDialogTitle}
        editDescription={td.occurrences.planDialogDescription}
      />

      <LinkExistingServiceOrderDialog
        open={showLinkExistingOrder}
        onOpenChange={setShowLinkExistingOrder}
        contractId={contract.id}
        customerId={contract.customer_id}
        serviceOrders={serviceOrders}
        occurrences={occurrences}
        isLoadingOrders={isLoadingServiceOrders}
        isSubmitting={linkExistingServiceOrder.isPending}
        onSubmit={(input) => linkExistingServiceOrder.mutateAsync(input)}
      />

      {/* Cancelar visita (botão "Pular") — agora cancela a OS daquela data. */}
      <AlertDialog open={!!cancelingOsId} onOpenChange={(open) => { if (!open) setCancelingOsId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{td.skipVisit.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {td.skipVisit.desc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelOccurrenceOs.isPending}>{td.skipVisit.backBtn}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (cancelingOsId) cancelOccurrenceOs.mutate(cancelingOsId, { onSuccess: () => setCancelingOsId(null) }); }}
              disabled={cancelOccurrenceOs.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelOccurrenceOs.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <SkipForward className="h-4 w-4 mr-2" />}
              {td.skipVisit.confirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete receivable confirmation */}
      <AlertDialog open={!!deletingRecId} onOpenChange={() => setDeletingRecId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{td.financial.deleteAccountTitle}</AlertDialogTitle>
            <AlertDialogDescription>{td.financial.deleteAccountDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{td.deleteDialog.cancelBtn}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteRecTransaction} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{tContracts.actions.delete}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Exclusão EM MASSA das parcelas selecionadas. Uma confirmação só, com a
          quantidade na cara. Parcela JÁ RECEBIDA é dinheiro que entrou no caixa:
          quando há alguma na seleção, o botão só libera com aceite explícito. */}
      <AlertDialog
        open={showBulkDeleteRec}
        onOpenChange={(open) => { setShowBulkDeleteRec(open); if (!open) setBulkDeletePaidAck(false); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedRecCount === 1
                ? td.financial.selection.deleteTitleSingle
                : td.financial.selection.deleteTitle.replace('{n}', String(selectedRecCount))}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  {selectedRecCount === 1
                    ? td.financial.selection.deleteDescSingle
                    : td.financial.selection.deleteDesc.replace('{n}', String(selectedRecCount))}
                </p>
                {selectedPaidCount > 0 && (
                  <NoticeBanner variant="warning" title={td.financial.selection.paidWarnTitle}>
                    <div className="space-y-2">
                      <p>
                        {td.financial.selection.paidWarnDesc.replace('{n}', String(selectedPaidCount))}
                      </p>
                      <div className="flex items-start gap-2 pt-1">
                        <Checkbox
                          id="bulk-delete-paid-ack"
                          className="mt-0.5"
                          checked={bulkDeletePaidAck}
                          onCheckedChange={(v) => setBulkDeletePaidAck(!!v)}
                        />
                        <Label htmlFor="bulk-delete-paid-ack" className="cursor-pointer text-sm leading-snug">
                          {td.financial.selection.paidAck.replace('{n}', String(selectedPaidCount))}
                        </Label>
                      </div>
                    </div>
                  </NoticeBanner>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkDeleting}>{td.deleteDialog.cancelBtn}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleBulkDeleteRec(); }}
              disabled={bulkDeleting || selectedRecCount === 0 || (selectedPaidCount > 0 && !bulkDeletePaidAck)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {bulkDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
              {td.financial.selection.deleteConfirm.replace('{n}', String(selectedRecCount))}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edição EM MASSA das parcelas selecionadas (valor / conta / categoria).
          Campo em branco NÃO altera nada — não vira null. */}
      <ResponsiveModal
        open={showBulkEditRec}
        onOpenChange={setShowBulkEditRec}
        title={selectedRecCount === 1
          ? td.financial.selection.editTitleSingle
          : td.financial.selection.editTitle.replace('{n}', String(selectedRecCount))}
      >
        <div className="space-y-4 p-1">
          <p className="text-sm text-muted-foreground">{td.financial.selection.editDesc}</p>
          {selectedPaidCount > 0 && (
            <NoticeBanner variant="warning">
              {td.financial.selection.editPaidWarn.replace('{n}', String(selectedPaidCount))}
            </NoticeBanner>
          )}
          <div>
            <Label>{td.financial.amountLabel}</Label>
            {/* Dinheiro tem formatação própria: NÃO usa `type="number"` (é
                justo este campo, "Editar N parcelas", que o sócio tentou usar
                pra corrigir o valor e teria repetido o mesmo bug) nem
                `NumericInput`. */}
            <Input
              inputMode="numeric"
              value={bulkEditAmountDisplay}
              onChange={handleBulkEditAmountChange}
              onPaste={handleBulkEditAmountPaste}
              placeholder="0,00"
              disabled={bulkValueLockedCount > 0}
            />
            {/* Alguma parcela da seleção já tem cobrança online: o valor do lote
                inteiro fica travado (aplicar em algumas e pular outras seria
                surpresa silenciosa). Conta e categoria seguem valendo. */}
            {bulkValueLockedCount > 0 && (
              <NoticeBanner variant="warning" className="mt-2">
                {bulkValueLockedCount === 1
                  ? tCharge.valueLocked.bulkSingle
                  : tCharge.valueLocked.bulk.replace('{n}', String(bulkValueLockedCount))}
              </NoticeBanner>
            )}
          </div>
          <div>
            <Label>{td.financial.accountLabel}</Label>
            <SearchableSelect
              options={accountOptions}
              value={bulkEditAccountId}
              onValueChange={setBulkEditAccountId}
              placeholder={td.financial.applyAccountPlaceholder}
              searchPlaceholder={td.financial.accountSearch}
            />
          </div>
          <div>
            <Label>{td.financial.categoryLabel}</Label>
            <CategorySelectField
              type="entrada"
              value={bulkEditCategory}
              onValueChange={setBulkEditCategory}
              placeholder={td.financial.categoryPlaceholder}
              searchPlaceholder={td.financial.categorySearch}
            />
          </div>
          <Button
            className="w-full min-h-11 rounded-xl bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.98] transition-transform"
            onClick={handleBulkEditRec}
            // Com valor travado, só conta/categoria contam como mudança real —
            // sem isso o botão ficaria ativo prometendo um valor que não grava.
            disabled={
              bulkEditSaving ||
              ((bulkValueLockedCount > 0 || !bulkEditAmount) && !bulkEditAccountId && !bulkEditCategory)
            }
          >
            {bulkEditSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Pencil className="h-4 w-4 mr-2" />}
            {selectedRecCount === 1
              ? td.financial.selection.editApplySingle
              : td.financial.selection.editApply.replace('{n}', String(selectedRecCount))}
          </Button>
        </div>
      </ResponsiveModal>

      {/* Documento "Plano de Manutenção" — overlay de impressão (contrato comum). */}
      {pmocDocumentsOsId && (
        <OsPmocDocumentsDialog
          open
          onOpenChange={(open) => { if (!open) setPmocDocumentsOsId(null); }}
          serviceOrderId={pmocDocumentsOsId}
        />
      )}

      {showMaintenancePlan && contract && (
        <ContractMaintenancePlanDocument
          contract={contract}
          onClose={() => setShowMaintenancePlan(false)}
        />
      )}

      {/* Documento "Relatório de Visitas" — overlay de impressão (contrato comum). */}
      {showVisitsReport && contract && (
        <ContractVisitsReport
          contract={contract}
          onClose={() => setShowVisitsReport(false)}
        />
      )}

      {/* ── Faturamento Recorrente: dialog de ativar ─────────────────────────── */}
      {contract && (
        <SubscriptionDialog
          open={showBillingDialog}
          onOpenChange={setShowBillingDialog}
          presetCustomerId={contract.customer_id ?? undefined}
          lockCustomer
          presetCycle={contractFrequencyToCycle(contract.frequency_type, contract.frequency_value)}
          presetDescription={`Contrato: ${contract.name}`}
          source={{ type: 'contract', id: contract.id }}
        />
      )}

      {/* ── Cobrança online de UMA parcela do contrato ───────────────────────
          Valor travado no valor da parcela (a edge recusa valor diferente, e
          cobrar menos daria baixa na parcela inteira) e cliente travado no
          cliente da parcela. A cobrança não gera lançamento novo: liga-se à
          parcela que já existe e a baixa vem sozinha quando o cliente pagar. */}
      {showOnlineCharge && chargeInstallment && (() => {
        const availability = getInstallmentChargeAvailability(chargeInstallment, {
          contractCustomerId: contract?.customer_id ?? null,
          hasLiveCharge: false,
        });
        if (availability.kind !== 'chargeable') return null;
        return (
          <ChargeDialog
            open={!!chargeInstallment}
            onOpenChange={(v) => { if (!v) setChargeInstallment(null); }}
            presetCustomerId={availability.customerId}
            lockCustomer
            presetAmount={Number(chargeInstallment.amount) || undefined}
            presetDescription={chargeInstallment.description ?? undefined}
            presetDueDate={resolveChargeDueDate(chargeInstallment.due_date, todayISODate())}
            source={{ type: 'contract_installment', id: chargeInstallment.id }}
          />
        );
      })()}

      {/* ── Faturamento Recorrente: confirmação de cancelamento ──────────────── */}
      {contract && (
        <AlertDialog
          open={!!billingCancelTarget}
          onOpenChange={(open) => { if (!open) setBillingCancelTarget(null); }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{td.billing.cancelDialog.title}</AlertDialogTitle>
              <AlertDialogDescription>
                {td.billing.cancelDialog.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={contractSubscriptions.manageSubscription.isPending}
                onClick={() => setBillingCancelTarget(null)}
              >
                {td.billing.cancelDialog.cancel}
              </AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                disabled={contractSubscriptions.manageSubscription.isPending}
                onClick={async () => {
                  if (!billingCancelTarget) return;
                  await contractSubscriptions.manageSubscription.mutateAsync({
                    subscription_id: billingCancelTarget.id,
                    action: 'cancel',
                  });
                  setBillingCancelTarget(null);
                }}
              >
                {contractSubscriptions.manageSubscription.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {td.billing.cancelDialog.confirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
