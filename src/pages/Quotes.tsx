import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { cn, fuzzyIncludes, fuzzyIncludesPhone } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { useAuth } from '@/contexts/AuthContext';
import { MESSAGES, type Messages } from '@/lib/i18n/messages';
import { formatMoney } from '@/lib/format';
import { getQuoteCommercialTotal, matchesQuoteCommercialTotalSearch } from '@/lib/quote-commercial-total';
import { parseMoneySearchToCents } from '@/lib/money-search';
import {
  FileText, Plus, Search, Pencil, Trash2, Eye, CheckCircle2, XCircle,
  ExternalLink, DollarSign, ArrowRight, Settings2, TrendingUp,
  Wallet, BarChart3, FileEdit, Send, Clock, Boxes, Link2, CreditCard,
  Undo2, Receipt, RotateCcw, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { SettingsSidebarLayout } from '@/components/SettingsSidebarLayout';
import { useQuotes, STATUS_LABELS, type Quote } from '@/hooks/useQuotes';
import { useQuoteConversion } from '@/hooks/useQuoteConversion';
import { useQuoteChargedIds } from '@/hooks/useQuoteChargedIds';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { QuoteFormDialog } from '@/components/quotes/QuoteFormDialog';
import { QuoteViewDialog } from '@/components/quotes/QuoteViewDialog';
import { QuoteServiceDistributionDialog } from '@/components/quotes/QuoteServiceDistributionDialog';
import { ApproveQuoteModal } from '@/components/financial/ApproveQuoteModal';
import { ChargeDialog } from '@/components/financial/ChargeDialog';
import { ProposalConfigDialog } from '@/components/quotes/ProposalConfigDialog';
import { useTenantPaymentAccount } from '@/hooks/useTenantPaymentAccount';
import { PricingTab } from '@/components/pricing/PricingTab';
import { ServiceCostsTab } from '@/components/service-orders/ServiceCostsTab';
import { GlobalCostsTab } from '@/components/service-orders/GlobalCostsTab';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR, enUS, es as esLocale, fr as frLocale, type Locale } from 'date-fns/locale';
import type { LocaleCode } from '@/lib/i18n/locales';
import { useDataPagination } from '@/hooks/useDataPagination';
import { DataTablePagination } from '@/components/ui/DataTablePagination';
import { useTableSort } from '@/hooks/useTableSort';
import { SortableTableHead } from '@/components/ui/SortableTableHead';
import { FilterButton } from '@/components/ui/FilterButton';
import { SearchField } from '@/components/ui/search-field-actions';
import { RowActionsMenu } from '@/components/ui/RowActionsMenu';
import { useCompanyModules } from '@/hooks/useCompanyModules';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { KPICard } from '@/components/dashboard/KPICard';
import { FilterSheet } from '@/components/mobile/FilterSheet';
import { MobileListToolbar } from '@/components/mobile/MobileListToolbar';
import { FABButton } from '@/components/mobile/FABButton';
import { MobileListItem, type ItemAction } from '@/components/mobile/MobileListItem';
import { EmptyState } from '@/components/mobile/EmptyState';
import { FilterCheckboxGroup, type FilterCheckboxOption } from '@/components/mobile/FilterCheckboxGroup';
import { buildProposalShareLink } from '@/utils/shareLinks';
import { useToast } from '@/hooks/use-toast';
import { localizeAppPath } from '@/lib/i18n/appRouteSlugs';
import { deleteTransactionCascade, findRelatedTransactions } from '@/hooks/useRelatedTransactions';
// Mensagem do servidor já vem em PT-BR quando o erro é de RPC (SQLSTATE P0001).
import { getRpcErrorMessage } from '@/hooks/useCreditCardBills';
import type { FinancialTransaction } from '@/types/database';
import {
  canRevertQuoteApproval,
  getQuoteApprovalRevertErrorCode,
} from '@/lib/quote-approval-revert';

/** Número do orçamento antes da numeração por empresa, quando houver. */
function legacyQuoteNumberOf(quote: unknown): string {
  const legacy = (quote as { legacy_quote_number?: number | null }).legacy_quote_number;
  return legacy != null ? String(legacy) : '';
}

// Tabs are built dynamically using i18n inside the Quotes component.
const ALL_SIDEBAR_TAB_KEYS = [
  { value: 'quotes', labelKey: 'tabQuotes' as const, icon: FileText },
  { value: 'service-costs', labelKey: 'tabServiceCosts' as const, icon: DollarSign },
  { value: 'global-costs', labelKey: 'tabGlobalCosts' as const, icon: Boxes },
  { value: 'pricing', labelKey: 'tabPricing' as const, icon: Settings2 },
];

// Mapeia LocaleCode → locale do date-fns (sem dependência do contexto fora do render).
const DATE_FNS_LOCALES: Record<LocaleCode, Locale> = {
  'pt-br': ptBR,
  en: enUS,
  es: esLocale,
  fr: frLocale,
};

// Hex por status — usado no leading do MobileListItem.
const STATUS_HEX: Record<string, string> = {
  rascunho: '#94a3b8',     // slate-400
  enviado: '#0ea5e9',      // info
  aprovado: '#22c55e',     // success
  rejeitado: '#ef4444',    // destructive
  expirado: '#f59e0b',     // warning
  convertido: '#6366f1',   // primary-ish (indigo)
};

const STATUS_ICONS: Record<string, typeof FileText> = {
  rascunho: FileEdit,
  enviado: Send,
  aprovado: CheckCircle2,
  rejeitado: XCircle,
  expirado: Clock,
  convertido: ArrowRight,
};

// Indicador discreto de visualizações da proposta pública.
// view_count===0 => "Não visualizada" esmaecido. Senão: olho + nº + "visto há X"
// (tempo relativo no locale do usuário). last_viewed_at vem em UTC; date-fns calcula
// o delta contra o "agora" local, então o "há X" bate.
type TQ = Messages['app']['crm']['quotes'];
type QuoteCustomerWithMobile = NonNullable<Quote['customers']> & { celular?: string | null };

function QuoteViewsIndicator({
  quote,
  className,
  locale,
  tq,
}: {
  quote: Quote;
  className?: string;
  locale: LocaleCode;
  tq: TQ;
}) {
  const dfLocale = DATE_FNS_LOCALES[locale];
  const count = quote.view_count ?? 0;
  if (count === 0) {
    return (
      <span className={cn('inline-flex items-center gap-1 text-[11px] text-muted-foreground/60', className)}>
        <Eye className="h-3 w-3" />
        {tq.notViewed}
      </span>
    );
  }
  const rel = quote.last_viewed_at
    ? formatDistanceToNow(new Date(quote.last_viewed_at), { addSuffix: true, locale: dfLocale })
    : null;
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-[11px] text-muted-foreground', className)}
      title={
        quote.last_viewed_at
          ? tq.viewViewedAt
              .replace('{count}', String(count))
              .replace('{date}', format(new Date(quote.last_viewed_at), 'dd/MM HH:mm', { locale: dfLocale }))
              .replace('{rel}', formatDistanceToNow(new Date(quote.last_viewed_at), { addSuffix: true, locale: dfLocale }))
          : tq.viewViewedCount.replace('{count}', String(count))
      }
    >
      <Eye className="h-3 w-3" />
      {count}
      {rel && <span className="text-muted-foreground/70">· {tq.viewedAgo.replace('{rel}', rel)}</span>}
    </span>
  );
}

interface QuotesListProps {
  formOpen: boolean;
  editQuote: Quote | null;
  configOpen: boolean;
  onOpenNewQuote: () => void;
  onOpenEditQuote: (quote: Quote) => void;
  onFormOpenChange: (open: boolean) => void;
  onConfigOpenChange: (open: boolean) => void;
}

interface QuotesHeaderActionsProps {
  configureLabel: string;
  newQuoteLabel: string;
  onConfigure: () => void;
  onNewQuote: () => void;
}

export function QuotesHeaderActions({
  configureLabel,
  newQuoteLabel,
  onConfigure,
  onNewQuote,
}: QuotesHeaderActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={onConfigure}>
        {configureLabel}
      </Button>
      <Button size="sm" onClick={onNewQuote}>
        <Plus className="mr-2 h-4 w-4" />
        {newQuoteLabel}
      </Button>
    </div>
  );
}

function QuotesList({
  formOpen,
  editQuote,
  configOpen,
  onOpenNewQuote,
  onOpenEditQuote,
  onFormOpenChange,
  onConfigOpenChange,
}: QuotesListProps) {
  const isMobile = useIsMobile();
  const { locale, currency } = useAppLocaleContext();
  const tq = MESSAGES[locale].app.crm.quotes;
  const { hasModule } = useCompanyModules();
  const hasCobrancas = hasModule('cobrancas');
  const { isActive: isPaymentActive } = useTenantPaymentAccount();
  const showChargeAction = hasCobrancas && isPaymentActive;
  const { hasPermission, isAdminOrGestor, hasPermissionRecord } = useAuth();
  const canCreateOS = isAdminOrGestor() || hasPermission('fn:create_os');
  // Espelha `public.can_delete_finance` (RLS de DELETE em financial_transactions):
  // admin/gestor sempre; para os demais, SÓ com registro em user_permissions
  // contendo a permissão (ou o curinga '*'). O fallback legado do
  // `hasPermission` (sem registro => libera por ter qualquer role) NÃO vale
  // aqui: mostraria o botão pra quem o banco recusa. UX; a trava é a RLS.
  const canDeleteFinance = isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:delete_finance'));
  const { quotes, isLoading, updateStatus, revertApproval, deleteQuote, kpis } = useQuotes();
  const { convertToServiceOrder, approveQuoteFinancial, isConverting, isApproving } = useQuoteConversion();
  const { settings: companySettings } = useCompanySettings();
  // Guarda contra contar a mesma venda duas vezes (cobrar → aprovar). Metade
  // de INTERFACE: some/desabilita "Aprovar" quando já existe cobrança Asaas
  // pro orçamento. Quando a empresa nunca usou cobrança nenhuma, o set vem
  // vazio e não atrapalha o fluxo normal de aprovação — não precisa gate de
  // módulo aqui. A trava DEFINITIVA fica pendente no banco: ver nota abaixo.
  const { chargedQuoteIds, isLoading: chargedQuoteIdsLoading } = useQuoteChargedIds();
  const hasChargeBlockingApproval = (q: Quote) =>
    !q.financial_generated_at && chargedQuoteIds.has(q.id);
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Gera o link público amigável da proposta e copia no ato (régua-lei: todo
  // fluxo que gera link já copia + toast "Link gerado e copiado!"). O token já
  // vem preenchido em toda quote (default server-side), então é só ler + montar.
  const copyProposalLink = async (q: Quote) => {
    const link = buildProposalShareLink({
      token: q.token,
      recipientName: q.customers?.name ?? q.prospect_name,
    });
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: tq.linkCopiedTitle, description: tq.linkCopiedDesc });
    } catch {
      // Fallback quando o navegador bloqueia clipboard (ex.: contexto não seguro):
      // mostra o link pra cópia manual.
      toast({
        title: tq.linkGeneratedTitle,
        description: link,
        variant: 'default',
      });
    }
    // Promove rascunho → enviado só quando gera o link, pra a proposta pública
    // já exibir os botões Aprovar/Rejeitar (que exigem status 'enviado'). Guard:
    // NUNCA rebaixa aprovado/rejeitado/convertido/expirado de volta pra enviado.
    // Best-effort: falha aqui não quebra o fluxo de cópia (link/toast já rolou).
    if (q.status === 'rascunho') {
      updateStatus.mutate({ id: q.id, status: 'enviado' });
    }
  };
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [viewQuote, setViewQuote] = useState<Quote | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [approvingQuote, setApprovingQuote] = useState<Quote | null>(null);
  const [chargeQuote, setChargeQuote] = useState<Quote | null>(null);
  const [distributingQuote, setDistributingQuote] = useState<Quote | null>(null);
  // Desfazer recebimento: orçamento em confirmação + prévia dos lançamentos.
  const [undoQuote, setUndoQuote] = useState<Quote | null>(null);
  const [undoPreview, setUndoPreview] = useState<{ txns: FinancialTransaction[]; orphan: boolean } | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);
  const [revertingApprovalQuote, setRevertingApprovalQuote] = useState<Quote | null>(null);

  // Ação A — leva o usuário direto ao lançamento gerado na aprovação. A tela de
  // Movimentações se vira com o ?txn (ajusta o período, destaca a linha e limpa
  // o param); aqui só montamos o deep-link já no idioma do usuário.
  const openFinancialTransaction = (q: Quote) => {
    if (!q.financial_transaction_id) return;
    navigate(`${localizeAppPath('/financeiro/movimentacoes', locale)}?txn=${q.financial_transaction_id}`);
  };

  // Prévia do que será apagado: a receita (root) + as filhas de CMV/Tarifas.
  // Best-effort: se falhar, o dialog segue com a confirmação genérica.
  useEffect(() => {
    const txnId = undoQuote?.financial_transaction_id;
    if (!txnId) { setUndoPreview(null); return; }
    let cancelled = false;
    setUndoPreview(null);
    findRelatedTransactions(txnId)
      .then(({ root, related }) => {
        if (cancelled) return;
        const txns = root ? [root, ...related] : related;
        setUndoPreview({ txns, orphan: !root });
      })
      .catch(() => { if (!cancelled) setUndoPreview({ txns: [], orphan: false }); });
    return () => { cancelled = true; };
  }, [undoQuote?.id, undoQuote?.financial_transaction_id]);

  // Ação B — apaga a receita e TODAS as filhas geradas na aprovação (CMV de
  // materiais, mão de obra avulsa, tarifas). O próprio helper limpa
  // financial_transaction_id/financial_generated_at e devolve status 'enviado'.
  // Quando o lançamento já não existe mais (órfão), o ramo `false` é o que
  // consegue destravar o orçamento: ele limpa a quote pelo próprio campo.
  const confirmUndoReceipt = async () => {
    const q = undoQuote;
    if (!q?.financial_transaction_id) return;
    setIsUndoing(true);
    try {
      await deleteTransactionCascade(q.financial_transaction_id, !undoPreview?.orphan);
      queryClient.invalidateQueries({ queryKey: ['quotes'] });
      queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
      toast({
        title: tq.undoReceiptSuccessTitle,
        description: tq.undoReceiptSuccessDesc.replace('{number}', String(q.quote_number)),
      });
      setUndoQuote(null);
    } catch (e) {
      toast({
        variant: 'destructive',
        title: tq.undoReceiptErrorTitle,
        description: getRpcErrorMessage(e),
      });
    } finally {
      setIsUndoing(false);
    }
  };

  const confirmRevertApproval = async () => {
    const q = revertingApprovalQuote;
    if (!q) return;
    try {
      await revertApproval.mutateAsync(q.id);
      toast({
        title: tq.revertApprovalSuccessTitle,
        description: tq.revertApprovalSuccessDesc.replace('{number}', String(q.quote_number)),
      });
      setRevertingApprovalQuote(null);
    } catch (error) {
      const code = getQuoteApprovalRevertErrorCode(error);
      const description = code === 'financial_exists'
        ? tq.revertApprovalErrorFinancial
        : code === 'charge_exists'
          ? tq.revertApprovalErrorCharge
          : code === 'service_order_exists'
            ? tq.revertApprovalErrorServiceOrder
            : code === 'invalid_status'
              ? tq.revertApprovalErrorStatus
              : code === 'forbidden' || code === 'unauthorized'
                ? tq.revertApprovalErrorPermission
                : tq.revertApprovalErrorGeneric;
      toast({
        variant: 'destructive',
        title: tq.revertApprovalErrorTitle,
        description,
      });
    }
  };

  const filtered = useMemo(() => {
    let list = quotes;
    if (statusFilter.length > 0) list = list.filter((q) => statusFilter.includes(q.status));
    if (search) {
      const isMoneySearch = parseMoneySearchToCents(search) !== null;
      list = list.filter((q) => {
        const customer = q.customers as QuoteCustomerWithMobile | undefined;
        return (
          (isMoneySearch && matchesQuoteCommercialTotalSearch(q, search)) ||
          fuzzyIncludes(q.customers?.name, search) ||
          fuzzyIncludes(q.prospect_name, search) ||
          fuzzyIncludes(String(q.quote_number), search) ||
          // Número de antes da numeração por empresa (proposta já enviada).
          fuzzyIncludes(legacyQuoteNumberOf(q), search) ||
          // Idem OS: telefone só com 6+ dígitos, pra não competir com o nº do
          // orçamento.
          fuzzyIncludesPhone(customer?.phone, search) ||
          fuzzyIncludesPhone(customer?.celular, search) ||
          fuzzyIncludesPhone(q.prospect_phone, search)
        );
      });
    }
    return list;
  }, [quotes, statusFilter, search]);

  const { sortedItems, sortConfig, handleSort } = useTableSort(filtered);
  const pagination = useDataPagination(sortedItems);

  // KPIs no padrão KPICard (mesmo visual da tela de Ordens de Serviço).
  // Valores monetários usam `formattedValue` formatado com moeda/locale da empresa.
  const fmtBRL = useCallback(
    (value: number) => formatMoney(Math.round(value), currency, locale),
    [currency, locale],
  );

  const kpiCards = useMemo(() => {
    const base: Array<{
      title: string;
      value: number;
      formattedValue?: string;
      icon: typeof FileText;
      bgClass: string;
      delay: number;
      onClick?: () => void;
    }> = [
      {
        title: tq.kpiOpen,
        value: kpis.totalOpen,
        formattedValue: fmtBRL(kpis.totalOpen),
        icon: Wallet,
        bgClass: 'bg-warning',
        delay: 0,
        onClick: () => setStatusFilter(['enviado']),
      },
      {
        title: tq.kpiConversion,
        value: kpis.conversionRate,
        formattedValue: `${kpis.conversionRate}%`,
        icon: TrendingUp,
        bgClass: 'bg-success',
        delay: 1,
        onClick: () => setStatusFilter(['aprovado']),
      },
      {
        title: tq.kpiAvgTicket,
        value: kpis.avgTicket,
        formattedValue: fmtBRL(kpis.avgTicket),
        icon: BarChart3,
        bgClass: 'bg-info',
        delay: 2,
      },
    ];

    return base;
  }, [fmtBRL, kpis, tq.kpiAvgTicket, tq.kpiConversion, tq.kpiOpen]);

  // Filtros ativos pro badge.
  const activeFilterCount = (search ? 1 : 0) + (statusFilter.length > 0 ? 1 : 0);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter([]);
  };

  // Labels de status traduzidos pelo i18n do locale atual.
  // As chaves do banco (rascunho, enviado, etc.) nunca mudam — só o display muda.
  const localizedStatusLabels: Record<string, string> = useMemo(() => ({
    rascunho: tq.statusDraft,
    enviado: tq.statusSent,
    aprovado: tq.statusApproved,
    rejeitado: tq.statusRejected,
    expirado: tq.statusExpired,
    convertido: tq.statusConverted,
  }), [tq]);

  // Opções pro FilterCheckboxGroup de status — usa STATUS_HEX como acento.
  const statusOptions: FilterCheckboxOption[] = useMemo(
    () =>
      Object.entries(localizedStatusLabels).map(([k, v]) => ({
        value: k,
        label: v,
        color: STATUS_HEX[k],
      })),
    [localizedStatusLabels]
  );

  // Conteúdo da Sheet de filtros (mobile only).
  const filterContent = (
    <div className="space-y-4">
      <FilterCheckboxGroup
        label={tq.filterStatus}
        options={statusOptions}
        selected={statusFilter}
        onChange={setStatusFilter}
        emptyLabel={tq.filterAll}
      />
      <div className="pt-2 border-t">
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
          {tq.filterConfig}
        </label>
        <Button
          variant="outline"
          className="w-full justify-start gap-2"
          onClick={() => onConfigOpenChange(true)}
          type="button"
        >
          <Settings2 className="h-4 w-4" />
          {tq.configureProposal}
        </Button>
      </div>
    </div>
  );

  // Filtros desktop — busca inline + FilterButton (Onda UI-2).
  const desktopFilters = (
    <div>
      <SearchField
        containerClassName="flex-1"
          placeholder={tq.searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        actions={
          <FilterButton
            activeCount={statusFilter.length > 0 ? 1 : 0}
            onClear={() => setStatusFilter([])}
            embedded
          >
            <FilterCheckboxGroup
              label={tq.filterStatus}
              options={statusOptions}
              selected={statusFilter}
              onChange={setStatusFilter}
              emptyLabel={tq.filterAll}
            />
          </FilterButton>
        }
      />
    </div>
  );

  // Helper: ações do MobileListItem por quote, respeitando status.
  const buildItemActions = (q: Quote): ItemAction[] => {
    const actions: ItemAction[] = [
      {
        key: 'view',
        label: tq.actionViewMobile,
        icon: <Eye className="h-4 w-4" />,
        onClick: () => setViewQuote(q),
      },
      {
        key: 'open-public',
        label: tq.actionOpenProposalMobile,
        icon: <ExternalLink className="h-4 w-4" />,
        // ?preview=1 => visualização do próprio dono não infla o contador de views.
        onClick: () => window.open(`${window.location.origin}/proposta/${q.token}?preview=1`, '_blank'),
      },
      {
        key: 'copy-link',
        label: tq.actionCopyLinkMobile,
        icon: <Link2 className="h-4 w-4" />,
        onClick: () => copyProposalLink(q),
      },
    ];

    if (
      (q.status === 'enviado' || q.status === 'rascunho') &&
      !q.financial_generated_at &&
      !hasChargeBlockingApproval(q)
    ) {
      actions.push({
        key: 'approve',
        label: tq.actionApprove,
        icon: <CheckCircle2 className="h-4 w-4" />,
        onClick: () => setApprovingQuote(q),
      });
    }

    if (q.status === 'enviado') {
      actions.push({
        key: 'reject',
        label: tq.actionReject,
        icon: <XCircle className="h-4 w-4" />,
        onClick: () => updateStatus.mutate({ id: q.id, status: 'rejeitado' }),
      });
    }

    if (canRevertQuoteApproval(q, {
      hasLiveCharge: chargedQuoteIds.has(q.id),
      chargeStateLoading: chargedQuoteIdsLoading,
    })) {
      actions.push({
        key: 'revert-approval',
        label: tq.actionRevertApprovalMobile,
        icon: <RotateCcw className="h-4 w-4" />,
        onClick: () => setRevertingApprovalQuote(q),
      });
    }

    if (canCreateOS && q.status === 'aprovado' && !q.converted_to_os_id) {
      actions.push({
        key: 'convert',
        label: tq.actionConvertOS,
        icon: <ArrowRight className="h-4 w-4" />,
        onClick: () => setDistributingQuote(q),
      });
    }

    if (q.converted_to_os_id) {
      actions.push({
        key: 'open-os',
        label: tq.actionOpenOS,
        icon: <ExternalLink className="h-4 w-4" />,
        onClick: () => navigate(`/ordens-servico?os=${encodeURIComponent(q.converted_to_os_id!)}`),
      });
    }

    if (q.financial_transaction_id) {
      actions.push({
        key: 'view-transaction',
        label: tq.actionViewTransactionMobile,
        icon: <Wallet className="h-4 w-4" />,
        onClick: () => openFinancialTransaction(q),
      });
      // Gateado por canDeleteFinance: a RLS de DELETE em financial_transactions
      // (public.can_delete_finance) apaga silenciosamente (0 linhas, sem erro)
      // quando o usuário não tem a permissão. Sem esse gate, o orçamento
      // destravaria (volta pra 'enviado') com o lançamento ainda vivo, e uma
      // nova aprovação duplicaria a receita no financeiro do cliente.
      if (canDeleteFinance) {
        actions.push({
          // Sem `variant` de propósito: variant colorida entra no rail de swipe
          // do MobileListItem, e aí "Desfazer recebimento" ficaria vermelho,
          // colado no "Excluir" (que apaga o orçamento inteiro), com 80px de
          // largura pra um rótulo longo. Aqui vive só no menu ⋮; o peso
          // destrutivo fica no dialog de confirmação.
          key: 'undo-receipt',
          label: tq.actionUndoReceiptMobile,
          icon: <Undo2 className="h-4 w-4" />,
          onClick: () => setUndoQuote(q),
        });
      }
    }

    if (showChargeAction && q.customer_id && !q.financial_generated_at) {
      actions.push({
        key: 'charge',
        label: tq.actionGenerateChargeMobile,
        icon: <CreditCard className="h-4 w-4" />,
        onClick: () => setChargeQuote(q),
      });
    }

    actions.push(
      {
        key: 'edit',
        label: tq.actionEdit,
        icon: <Pencil className="h-4 w-4" />,
        variant: 'edit',
        onClick: () => onOpenEditQuote(q),
      },
      {
        key: 'delete',
        label: tq.actionDelete,
        icon: <Trash2 className="h-4 w-4" />,
        variant: 'destructive',
        onClick: () => setDeleteId(q.id),
      },
    );

    return actions;
  };

  return (
    <div className={cn('space-y-6', isMobile && 'pb-24 space-y-4')}>
      {/* Mobile: busca sempre visível + botão filtros. Desktop: actions bar + filtros inline. */}
      {isMobile ? (
        <>
          {/* Busca (1ª linha) + filtros (2ª linha) — régua da toolbar mobile
              de listagem (CEO, 2026-10-01). */}
          <MobileListToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder={tq.searchPlaceholderMobile}
          >
            <FilterSheet
              triggerLabel={tq.filterStatus}
              activeCount={activeFilterCount}
              onClear={clearFilters}
              triggerClassName="h-10"
            >
              {filterContent}
            </FilterSheet>
          </MobileListToolbar>

          <div className="relative -mx-3">
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-4 bg-gradient-to-l from-background to-transparent" />
            <div className="flex gap-3 overflow-x-auto px-3 pb-1 snap-x [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {isLoading
                ? [0, 1, 2].map((i) => (
                    <div key={i} className="snap-start shrink-0 w-[78%]">
                      <Skeleton className="h-[108px] w-full rounded-2xl" />
                    </div>
                  ))
                : kpiCards.map((card) => (
                    <div key={card.title} className="snap-start shrink-0 w-[78%]">
                      <KPICard {...card} />
                    </div>
                  ))}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* KPIs desktop — padrão KPICard (mesmo da tela de Ordens de Serviço) */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
            {isLoading
              ? [0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-[108px] w-full rounded-2xl" />
                ))
              : kpiCards.map((card) => (
                  <KPICard key={card.title} {...card} />
                ))}
          </div>

          {/* Filters desktop */}
          {desktopFilters}
        </>
      )}

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className={isMobile ? 'h-16 w-full' : 'h-14 w-full'} />)}
        </div>
      ) : filtered.length === 0 ? (
        isMobile ? (
          <EmptyState
            icon={<FileText className="h-12 w-12" />}
            title={search || statusFilter.length > 0 ? tq.emptyTitleFiltered : tq.emptyTitle}
            description={search || statusFilter.length > 0 ? tq.emptyDescFilteredMobile : tq.emptyMobileDesc}
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={<FileText className="h-12 w-12" />}
                title={search || statusFilter.length > 0 ? tq.emptyTitleFiltered : tq.emptyTitle}
                description={
                  search || statusFilter.length > 0
                    ? tq.emptyDescFiltered
                    : tq.emptyDesc
                }
                action={
                  search || statusFilter.length > 0
                    ? undefined
                    : { label: tq.emptyActionLabel, onClick: onOpenNewQuote }
                }
              />
            </CardContent>
          </Card>
        )
      ) : isMobile ? (
        <>
          <div className="rounded-xl border bg-card overflow-hidden">
            {pagination.paginatedItems.map((q) => {
              const StatusIcon = STATUS_ICONS[q.status] ?? FileText;
              const statusHex = STATUS_HEX[q.status] ?? '#64748b';
              const price = getQuoteCommercialTotal(q);

              return (
                <MobileListItem
                  key={q.id}
                  onClick={() => setViewQuote(q)}
                  actions={buildItemActions(q)}
                  leading={
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: statusHex }}
                    >
                      <StatusIcon className="h-5 w-5" />
                    </div>
                  }
                  title={
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">#{q.quote_number}</span>
                      <span className="truncate">{q.customers?.name ?? q.prospect_name ?? '—'}</span>
                    </div>
                  }
                  subtitle={
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-foreground">
                        {formatMoney(price, currency, locale)}
                      </span>
                      <span>•</span>
                      <span>{format(new Date(q.created_at), 'dd/MM/yy', { locale: DATE_FNS_LOCALES[locale] })}</span>
                      <span>•</span>
                      <QuoteViewsIndicator quote={q} locale={locale} tq={tq} />
                      {hasChargeBlockingApproval(q) && (
                        <>
                          <span>•</span>
                          <span
                            className="text-warning font-medium"
                            title={tq.chargeGeneratedApproveBlockedTitle}
                          >
                            {tq.chargeGeneratedBadge}
                          </span>
                        </>
                      )}
                    </div>
                  }
                  trailing={
                    <div className="flex flex-col items-end gap-2">
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-2 py-0.5 whitespace-nowrap text-white border-0"
                        style={{ backgroundColor: statusHex }}
                      >
                        {localizedStatusLabels[q.status] ?? q.status}
                      </Badge>
                      {canCreateOS && q.status === 'aprovado' && !q.converted_to_os_id && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 gap-1.5 px-3"
                          title={tq.convertOsHint}
                          disabled={isConverting}
                          onClick={(event) => {
                            event.stopPropagation();
                            setDistributingQuote(q);
                          }}
                        >
                          {isConverting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
                          {tq.actionConvertOS}
                        </Button>
                      )}
                      {q.converted_to_os_id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 gap-1.5 px-3"
                          onClick={(event) => {
                            event.stopPropagation();
                            navigate(`/ordens-servico?os=${encodeURIComponent(q.converted_to_os_id!)}`);
                          }}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {tq.actionOpenOS}
                        </Button>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
          <DataTablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            from={pagination.from}
            to={pagination.to}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead sortKey="quote_number" sortConfig={sortConfig} onSort={handleSort}>{tq.colNumber}</SortableTableHead>
                <SortableTableHead sortKey="customers.name" sortConfig={sortConfig} onSort={handleSort}>{tq.colCustomer}</SortableTableHead>
                <SortableTableHead sortKey="created_at" sortConfig={sortConfig} onSort={handleSort} className="hidden md:table-cell">{tq.colDate}</SortableTableHead>
                <SortableTableHead sortKey="total_cost" sortConfig={sortConfig} onSort={handleSort} className="hidden lg:table-cell">{tq.colCost}</SortableTableHead>
                <SortableTableHead sortKey="total_value" sortConfig={sortConfig} onSort={handleSort}>{tq.colValue}</SortableTableHead>
                <TableHead className="hidden lg:table-cell">{tq.colMargin}</TableHead>
                <SortableTableHead sortKey="status" sortConfig={sortConfig} onSort={handleSort}>{tq.colStatus}</SortableTableHead>
                <TableHead className="text-right">{tq.colActions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagination.paginatedItems.map((q) => {
                const cost = Number(q.total_cost ?? 0);
                const price = getQuoteCommercialTotal(q);
                const margin = price > 0 && cost > 0 ? Math.round(((price - cost) / price) * 100) : null;
                return (
                <TableRow key={q.id}>
                  <TableCell className="font-medium">#{q.quote_number}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span>
                        {q.customers?.name ?? q.prospect_name ?? '—'}
                        {!q.customer_id && q.prospect_name && (
                          <span className="ml-1.5 text-[10px] text-muted-foreground">{tq.prospectSuffix}</span>
                        )}
                      </span>
                      <QuoteViewsIndicator quote={q} locale={locale} tq={tq} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground text-xs">
                    {format(new Date(q.created_at), 'dd/MM/yy', { locale: DATE_FNS_LOCALES[locale] })}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground text-xs">
                    {cost > 0 ? formatMoney(cost, currency, locale) : '—'}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {formatMoney(price, currency, locale)}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {margin !== null ? (
                      <Badge variant={margin >= 20 ? 'success' : margin >= 0 ? 'warning' : 'destructive'} className="text-[10px]">
                        {margin}%
                      </Badge>
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    {/* Selo de status saturado + texto branco (mesma régua do mobile). */}
                    <Badge
                      variant="secondary"
                      className="text-[10px] px-2 py-0.5 whitespace-nowrap text-white border-0"
                      style={{ backgroundColor: STATUS_HEX[q.status] ?? '#64748b' }}
                    >
                      {localizedStatusLabels[q.status] ?? q.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      {/* O selo marca que o orçamento JÁ GEROU lançamento — não que o
                          dinheiro entrou. Desde que a aprovação passou a ter o modo
                          "vou receber depois", dizer "Recebido" aqui era mentira: as
                          parcelas podem estar todas pendentes em Contas a Receber. */}
                      {q.financial_transaction_id && (
                        <Badge variant="success" className="h-7 gap-1" title="Lançamento financeiro gerado">
                          <DollarSign className="h-3 w-3" /> {tq.financialPosted}
                        </Badge>
                      )}
                      {/* Guarda contra contar a mesma venda duas vezes: já existe cobrança
                          Asaas pra este orçamento (tenant_charges), então "Aprovar" some da
                          lista abaixo. Selo saturado (fundo + texto branco), nunca outline. */}
                      {hasChargeBlockingApproval(q) && (
                        <Badge variant="warning" className="h-7 gap-1" title={tq.chargeGeneratedApproveBlockedTitle}>
                          <CreditCard className="h-3 w-3" /> {tq.chargeGeneratedBadge}
                        </Badge>
                      )}
                      {canCreateOS && q.status === 'aprovado' && !q.converted_to_os_id && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 gap-1.5"
                          title={tq.convertOsHint}
                          disabled={isConverting}
                          onClick={() => setDistributingQuote(q)}
                        >
                          {isConverting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                          {tq.actionConvertOS}
                        </Button>
                      )}
                      {q.converted_to_os_id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 gap-1.5"
                          onClick={() => navigate(`/ordens-servico?os=${encodeURIComponent(q.converted_to_os_id!)}`)}
                        >
                          <ExternalLink className="h-4 w-4" />
                          {tq.actionOpenOS}
                        </Button>
                      )}
                      <RowActionsMenu
                        actions={[
                          { label: tq.actionView, icon: Eye, onClick: () => setViewQuote(q) },
                          { label: tq.actionOpenProposal, icon: ExternalLink, onClick: () => window.open(`${window.location.origin}/proposta/${q.token}?preview=1`, '_blank') },
                          { label: tq.actionCopyLink, icon: Link2, onClick: () => copyProposalLink(q) },
                          {
                            label: tq.actionApprove,
                            icon: CheckCircle2,
                            onClick: () => setApprovingQuote(q),
                            hidden:
                              (q.status !== 'enviado' && q.status !== 'rascunho') ||
                              !!q.financial_generated_at ||
                              hasChargeBlockingApproval(q),
                          },
                          {
                            label: tq.actionReject,
                            icon: XCircle,
                            onClick: () => updateStatus.mutate({ id: q.id, status: 'rejeitado' }),
                            hidden: q.status !== 'enviado',
                          },
                          {
                            label: tq.actionRevertApproval,
                            icon: RotateCcw,
                            onClick: () => setRevertingApprovalQuote(q),
                            hidden: !canRevertQuoteApproval(q, {
                              hasLiveCharge: chargedQuoteIds.has(q.id),
                              chargeStateLoading: chargedQuoteIdsLoading,
                            }),
                          },
                          {
                            label: tq.actionConvertOS,
                            icon: ArrowRight,
                            onClick: () => setDistributingQuote(q),
                            disabled: isConverting,
                            hidden: !canCreateOS || !(q.status === 'aprovado' && !q.converted_to_os_id),
                          },
                          {
                            label: tq.actionOpenOS,
                            icon: ExternalLink,
                            onClick: () => navigate(`/ordens-servico?os=${encodeURIComponent(q.converted_to_os_id!)}`),
                            hidden: !q.converted_to_os_id,
                          },
                          {
                            label: tq.actionViewTransaction,
                            icon: Wallet,
                            onClick: () => openFinancialTransaction(q),
                            hidden: !q.financial_transaction_id,
                          },
                          {
                            label: tq.actionUndoReceipt,
                            icon: Undo2,
                            variant: 'delete',
                            onClick: () => setUndoQuote(q),
                            // Espelha o gate mobile: some pra quem a RLS de
                            // DELETE em financial_transactions recusaria.
                            hidden: !q.financial_transaction_id || !canDeleteFinance,
                          },
                          {
                            label: tq.actionGenerateCharge,
                            icon: CreditCard,
                            onClick: () => setChargeQuote(q),
                            hidden: !(showChargeAction && !!q.customer_id) || !!q.financial_generated_at,
                          },
                          {
                            label: tq.actionEdit,
                            icon: Pencil,
                            variant: 'edit',
                            onClick: () => onOpenEditQuote(q),
                          },
                          {
                            label: tq.actionDelete,
                            icon: Trash2,
                            variant: 'delete',
                            onClick: () => setDeleteId(q.id),
                          },
                        ]}
                      />
                    </div>
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <DataTablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            from={pagination.from}
            to={pagination.to}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </Card>
      )}

      {/* FAB Novo Orçamento (mobile) */}
      {isMobile && (
        <FABButton
          icon={<Plus className="h-5 w-5" />}
          label={tq.newQuoteShort}
          onClick={onOpenNewQuote}
        />
      )}

      {/* Modals */}
      <QuoteFormDialog
        open={formOpen}
        onOpenChange={onFormOpenChange}
        quote={editQuote}
      />
      {viewQuote && (
        <QuoteViewDialog
          open={!!viewQuote}
          onOpenChange={(v) => { if (!v) setViewQuote(null); }}
          quote={viewQuote}
        />
      )}
      <ProposalConfigDialog open={configOpen} onOpenChange={onConfigOpenChange} />

      <ApproveQuoteModal
        open={!!approvingQuote}
        onOpenChange={(v) => { if (!v) setApprovingQuote(null); }}
        quoteNumber={approvingQuote?.quote_number ?? null}
        amount={getQuoteCommercialTotal(approvingQuote)}
        defaultMode={companySettings?.quote_approval_revenue_mode ?? 'apenas_aprovar'}
        defaultInstallments={approvingQuote?.receivable_installments ?? undefined}
        defaultFirstDueDate={approvingQuote?.receivable_first_due_date ?? null}
        isSubmitting={isApproving}
        onConfirm={async (approval) => {
          if (!approvingQuote) return;
          await approveQuoteFinancial.mutateAsync({ quote: approvingQuote, approval });
          setApprovingQuote(null);
        }}
      />

      <AlertDialog open={!!deleteId} onOpenChange={(v) => { if (!v) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tq.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tq.deleteDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tq.deleteCancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteId) deleteQuote.mutate(deleteId); setDeleteId(null); }}
            >
              {tq.deleteConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Aprovação sem efeitos colaterais: volta a proposta para decisão do cliente. */}
      <AlertDialog
        open={!!revertingApprovalQuote}
        onOpenChange={(open) => {
          if (!open && !revertApproval.isPending) setRevertingApprovalQuote(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tq.revertApprovalTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {tq.revertApprovalDesc.replace(
                '{number}',
                String(revertingApprovalQuote?.quote_number ?? ''),
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revertApproval.isPending}>
              {tq.revertApprovalCancel}
            </AlertDialogCancel>
            <Button onClick={confirmRevertApproval} disabled={revertApproval.isPending}>
              {revertApproval.isPending
                ? tq.revertApprovalProcessing
                : tq.revertApprovalConfirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Desfazer recebimento — confirmação explícita antes de apagar lançamento */}
      <AlertDialog
        open={!!undoQuote}
        onOpenChange={(v) => { if (!v && !isUndoing) { setUndoQuote(null); setUndoPreview(null); } }}
      >
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>{tq.undoReceiptTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {tq.undoReceiptDesc.replace('{number}', String(undoQuote?.quote_number ?? ''))}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Fora do Description: Description vira <p> e não pode conter <div>. */}
          <div className="space-y-2">
            {undoPreview === null ? (
              <p className="text-xs text-muted-foreground">{tq.undoReceiptLoading}</p>
            ) : undoPreview.orphan ? (
              <NoticeBanner variant="warning">{tq.undoReceiptOrphanNote}</NoticeBanner>
            ) : undoPreview.txns.length > 0 ? (
              <>
                <p className="text-sm font-medium">
                  {undoPreview.txns.length === 1
                    ? tq.undoReceiptCountOne
                    : tq.undoReceiptCountMany.replace('{count}', String(undoPreview.txns.length))}
                </p>
                <div className="max-h-48 overflow-y-auto rounded-md border bg-muted/30 p-2 space-y-1.5">
                  {undoPreview.txns.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Receipt className="h-3 w-3 shrink-0 text-muted-foreground" />
                        <span className="truncate">{t.description}</span>
                        {t.category && (
                          <Badge variant="outline" className="shrink-0 text-[9px]">{t.category}</Badge>
                        )}
                      </div>
                      <span className={cn('shrink-0 font-medium', t.transaction_type === 'entrada' ? 'text-success' : 'text-destructive')}>
                        {t.transaction_type === 'entrada' ? '+' : '-'} {formatMoney(Number(t.amount), currency, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUndoing}>{tq.undoReceiptCancel}</AlertDialogCancel>
            {/* Button (não AlertDialogAction): o Action fecha o dialog no clique e
                atropelaria o estado de "processando". */}
            <Button variant="destructive" onClick={confirmUndoReceipt} disabled={isUndoing}>
              {isUndoing ? tq.undoReceiptProcessing : tq.undoReceiptConfirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ChargeDialog: gerar cobrança a partir do orçamento */}
      {showChargeAction && chargeQuote && (
        <ChargeDialog
          open={!!chargeQuote}
          onOpenChange={(v) => { if (!v) setChargeQuote(null); }}
          presetCustomerId={chargeQuote.customer_id ?? undefined}
          lockCustomer
          presetAmount={getQuoteCommercialTotal(chargeQuote) || undefined}
          presetDescription={`Orçamento Nº ${chargeQuote.quote_number}`}
          source={{ type: 'quote', id: chargeQuote.id }}
        />
      )}

      <QuoteServiceDistributionDialog
        open={!!distributingQuote}
        quote={distributingQuote}
        loading={isConverting}
        onOpenChange={(value) => { if (!value && !isConverting) setDistributingQuote(null); }}
        onConfirm={(execution, showValues) => {
          if (!distributingQuote) return;
          convertToServiceOrder.mutate(
            { quote: distributingQuote, execution, showValues },
            { onSuccess: () => setDistributingQuote(null) },
          );
        }}
      />
    </div>
  );
}

export default function Quotes() {
  const [activeTab, setActiveTab] = useState('quotes');
  const [formOpen, setFormOpen] = useState(false);
  const [editQuote, setEditQuote] = useState<Quote | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const isMobile = useIsMobile();
  const { locale } = useAppLocaleContext();
  const tq = MESSAGES[locale].app.crm.quotes;

  const sidebarTabs = ALL_SIDEBAR_TAB_KEYS
    .map(t => ({ value: t.value, label: tq[t.labelKey], icon: t.icon }));

  const openNewQuote = () => {
    setEditQuote(null);
    setFormOpen(true);
  };

  const openEditQuote = (quote: Quote) => {
    setEditQuote(quote);
    setFormOpen(true);
  };

  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditQuote(null);
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab !== 'quotes') {
      handleFormOpenChange(false);
      setConfigOpen(false);
    }
  };

  return (
    <div className={cn('space-y-6', isMobile && 'pb-24')}>
      <MobilePageHeader
        title={tq.pageTitle}
        subtitle={tq.pageSubtitle}
        icon={FileText}
      />

      <SettingsSidebarLayout
        tabs={sidebarTabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        actions={activeTab === 'quotes' ? (
          <QuotesHeaderActions
            configureLabel={tq.configureProposal}
            newQuoteLabel={tq.newQuote}
            onConfigure={() => setConfigOpen(true)}
            onNewQuote={openNewQuote}
          />
        ) : undefined}
      >
        {activeTab === 'quotes' && (
          <QuotesList
            formOpen={formOpen}
            editQuote={editQuote}
            configOpen={configOpen}
            onOpenNewQuote={openNewQuote}
            onOpenEditQuote={openEditQuote}
            onFormOpenChange={handleFormOpenChange}
            onConfigOpenChange={setConfigOpen}
          />
        )}
        {activeTab === 'service-costs' && <ServiceCostsTab />}
        {activeTab === 'global-costs' && <GlobalCostsTab />}
        {activeTab === 'pricing' && <PricingTab />}
      </SettingsSidebarLayout>
    </div>
  );
}
