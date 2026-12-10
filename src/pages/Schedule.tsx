import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { addMonths, subMonths, addWeeks, subWeeks, addDays, subDays, format, getYear } from 'date-fns';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { ChevronLeft, ChevronRight, Plus, PauseCircle, Calendar as CalendarIcon, List as ListIcon, Search as SearchIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { MonthlyCalendar } from '@/components/schedule/MonthlyCalendar';
import { WeeklyCalendar } from '@/components/schedule/WeeklyCalendar';
import { DailyCalendar } from '@/components/schedule/DailyCalendar';
import { MobileAgendaView } from '@/components/schedule/MobileAgendaView';
import { ScheduleListView } from '@/components/schedule/ScheduleListView';
import { ScheduleHeader, type ViewMode, type DisplayMode } from '@/components/schedule/ScheduleHeader';
import { PausedOrdersDialog } from '@/components/schedule/PausedOrdersDialog';
import { usePausedOrders } from '@/hooks/usePausedOrders';
import { ScheduleDetailPanel } from '@/components/schedule/ScheduleDetailPanel';
import { ScheduleLegend } from '@/components/schedule/ScheduleLegend';
import { OsSearchDialog } from '@/components/schedule/OsSearchDialog';
import { ScheduleSkeleton } from '@/components/schedule/ScheduleSkeleton';
import { EntryTypeSelectorDialog } from '@/components/schedule/EntryTypeSelectorDialog';
import { TaskFormDialog, type TaskFormData } from '@/components/schedule/TaskFormDialog';
import { useServiceOrders, ServiceOrderInput } from '@/hooks/useServiceOrders';
import { useScheduleOrders } from '@/hooks/useScheduleOrders';
import { useTaskSubmit } from '@/hooks/useTaskSubmit';
import { useProfiles } from '@/hooks/useProfiles';
import { useCustomers } from '@/hooks/useCustomers';
import { usePartyLabels } from '@/hooks/usePartyLabels';
import { PartyLabelBadges } from '@/components/customers/PartyLabelBadge';
import { useTeams } from '@/hooks/useTeams';
import { useAuth } from '@/contexts/AuthContext';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { getErrorMessage } from '@/utils/errorMessages';
import { useIsMobile } from '@/hooks/use-mobile';
import { canSeeAllTasks, isMyTask } from '@/lib/taskVisibility';
import {
  normalizeScheduleEntryTypeFilter,
  useUserPreferences,
} from '@/hooks/useUserPreferences';
import { useTouchDragDrop } from '@/hooks/useTouchDragDrop';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { ServiceOrderFormDialog } from '@/components/service-orders/ServiceOrderFormDialog';
import { Button } from '@/components/ui/button';
import { ToastAction } from '@/components/ui/toast';
import { MobilePillTabs } from '@/components/mobile/MobilePillTabs';
import { cn } from '@/lib/utils';
import type { ServiceOrder, ServiceOrderScheduleSlot } from '@/types/database';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { FilterSheet } from '@/components/mobile/FilterSheet';
import { FilterCheckboxGroup } from '@/components/mobile/FilterCheckboxGroup';
import { FABButton } from '@/components/mobile/FABButton';
import { useFinancialScheduleEvents } from '@/hooks/useFinancialScheduleEvents';
import { useOrderAssignees } from '@/hooks/useOrderAssignees';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { getAllHolidays, buildHolidayMap, expandCompanyHolidays, mergeHolidayLists, type Holiday } from '@/utils/holidays';
import { useTimeHolidays } from '@/hooks/useTimeHolidays';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { useOsFinishRevenuePrompt } from '@/hooks/useOsFinishRevenuePrompt';
import { OsFinishRevenueDialog } from '@/components/financial/OsFinishRevenueDialog';
import { ScheduleConflictDialog } from '@/components/schedule/ScheduleConflictDialog';
import { ResetServiceOrderDialog } from '@/components/service-orders/ResetServiceOrderDialog';
import {
  isScheduleConflictError,
  type ScheduleConflictItem,
} from '@/lib/scheduleBooking';
import {
  expandServiceOrderScheduledDays,
  normalizeServiceOrderSchedulePlan,
  shiftSchedulePlanToStart,
} from '@/lib/serviceOrderSchedule';
import { getScheduleVisibleWindow } from '@/lib/scheduleVisibleWindow';

type PendingScheduleConflict =
  | {
      kind: 'submit';
      data: ServiceOrderInput;
      serviceOrderId?: string;
      conflicts: ScheduleConflictItem[];
    }
  | {
      kind: 'reschedule';
      serviceOrderId: string;
      scheduledDate: string;
      scheduledTime: string;
      durationMinutes: number;
      schedulePlan: ServiceOrderScheduleSlot[];
      resourceType: 'technician' | 'team';
      resourceId: string;
      requestId: string;
      conflicts: ScheduleConflictItem[];
    };

type SchedulableOrder = ServiceOrder & {
  duration_minutes?: number | null;
  scheduled_days?: number | null;
  schedule_plan?: ServiceOrderScheduleSlot[];
  _assignee_user_ids?: string[];
};

export default function Schedule() {
  const { data: allProfiles = [] } = useProfiles();
  const [filterOptionsEnabled, setFilterOptionsEnabled] = useState(false);
  const { customers } = useCustomers({ enabled: filterOptionsEnabled });
  const { labelsFor } = usePartyLabels('party', { enabled: filterOptionsEnabled });
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { teamsWithMembers } = useTeams();
  const { user, hasRole, hasPermission, isAdminOrGestor, roles, permissions, hasPermissionRecord } = useAuth();
  const { settings: companySettings } = useCompanySettings();
  // Receita ao finalizar a OS. `maybeOpen` já decide sozinho se abre (toggle da
  // empresa + permissão + OS ainda sem receita) e nunca lança.
  const { maybeOpen: maybeOpenRevenuePrompt, dialogProps: revenueDialogProps } = useOsFinishRevenuePrompt();
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.schedule;

  const canCreateOS = isAdminOrGestor() || hasPermission('fn:create_os');
  const canEditOS = isAdminOrGestor() || hasPermission('fn:edit_os');
  const canDeleteOS = isAdminOrGestor() || hasPermission('fn:delete_os');
  // Politica da empresa, não permissão individual. O servidor repete a mesma
  // decisão e ainda exige a permissão normal de criar/editar a OS.
  const allowScheduleConflicts = companySettings?.allow_schedule_conflicts !== false;
  // Aviso financeiro na agenda apaga LANÇAMENTO (financial_transactions), não OS
  // — logo, `fn:delete_finance`, não `fn:delete_os`.
  // Espelha `public.can_delete_finance` (RLS de DELETE em financial_transactions):
  // admin/gestor sempre; para os demais, SÓ com registro em user_permissions
  // contendo a permissão (ou o curinga '*'). O fallback legado do
  // `hasPermission` (sem registro => libera por ter qualquer role) NÃO vale
  // aqui: mostraria o botão pra quem o banco recusa. UX; a trava é a RLS.
  const canDeleteFinance = isAdminOrGestor() || (hasPermissionRecord && hasPermission('fn:delete_finance'));

  const [currentDate, setCurrentDate] = useState(new Date());

  // Preferência de visualização da Agenda persistida no banco, SEPARADA por aparelho.
  // 1º acesso (sem preferência): celular abre em "Dia", computador em "Mês".
  const {
    scheduleViewMode,
    scheduleEntryTypeFilter,
    isLoading: isPrefsLoading,
    setScheduleViewMode,
    setScheduleEntryTypeFilter,
  } = useUserPreferences();
  const scheduleDevice: 'mobile' | 'desktop' = isMobile ? 'mobile' : 'desktop';

  const [viewMode, setViewMode] = useState<ViewMode>(isMobile ? 'day' : 'month');

  // Calendário x Lista (E4) — eixo INDEPENDENTE do período acima (mês/semana/dia
  // continua valendo nos dois). Persistido no MESMO slot/coluna do viewMode
  // (não nasce preferência nova): o par é codificado num único texto, ex.
  // "day::list" — sem sufixo "::list" o valor é só o período de sempre
  // (compatível com todo mundo que já tinha preferência salva).
  const [displayMode, setDisplayMode] = useState<DisplayMode>('calendar');

  // Slot de aparelho já hidratado. Sem isso, a escolha do usuário durava meio
  // segundo e a tela voltava sozinha: `setScheduleViewMode` invalida a query de
  // preferências, `scheduleViewMode` troca de identidade, este efeito roda de
  // novo e reaplica o valor ANTIGO que acabou de voltar do servidor. Provado em
  // produção na 1.24.38 (clicar em "Lista" voltava pro Calendário em ~2s).
  // A hidratação tem que acontecer uma vez por aparelho, não a cada refetch —
  // e continua reagindo ao resize que cruza o breakpoint, que troca o slot.
  const hidratadoPara = useRef<'mobile' | 'desktop' | null>(null);

  // Busca histórica é deliberadamente sob demanda. A abertura da Agenda usa a
  // RPC recortada pela janela visível; o histórico completo só é baixado se a
  // pessoa abrir a busca global.
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  const preferredPeriod = scheduleViewMode?.[scheduleDevice]?.split('::')[0];
  const preferredViewMode = (['month', 'week', 'day'] as ViewMode[]).includes(preferredPeriod as ViewMode)
    ? preferredPeriod as ViewMode
    : viewMode;
  const queryViewMode = hidratadoPara.current === scheduleDevice ? viewMode : preferredViewMode;
  const scheduleWindow = useMemo(
    () => getScheduleVisibleWindow(currentDate, queryViewMode),
    [currentDate, queryViewMode],
  );
  const {
    serviceOrders,
    isLoading,
    error: scheduleError,
    refetch: refetchSchedule,
  } = useScheduleOrders(scheduleWindow, { enabled: !isPrefsLoading });
  const {
    serviceOrders: searchServiceOrders,
    isLoading: isSearchLoading,
    error: searchError,
    createServiceOrder,
    updateServiceOrder,
    rescheduleServiceOrder,
    deleteServiceOrder,
    resetServiceOrder,
  } = useServiceOrders({ enabled: isSearchModalOpen });

  // Hidrata o viewMode+displayMode a partir da preferência salva do aparelho
  // atual. Também reage ao redimensionamento que cruza o breakpoint (celular ↔
  // computador): ao trocar de slot lógico, relê a preferência daquele aparelho.
  useEffect(() => {
    if (isPrefsLoading) return;
    if (hidratadoPara.current === scheduleDevice) return;
    hidratadoPara.current = scheduleDevice;
    const saved = scheduleViewMode?.[scheduleDevice];
    if (!saved) {
      setViewMode(isMobile ? 'day' : 'month');
      setDisplayMode('calendar');
      return;
    }
    const [period, display] = saved.split('::');
    const validPeriods: ViewMode[] = ['month', 'week', 'day'];
    setViewMode(validPeriods.includes(period as ViewMode) ? (period as ViewMode) : (isMobile ? 'day' : 'month'));
    setDisplayMode(display === 'list' ? 'list' : 'calendar');
    // scheduleViewMode é o objeto memoizado da query; scheduleDevice cobre o resize.
  }, [isPrefsLoading, scheduleViewMode, scheduleDevice, isMobile]);

  // Troca explícita do usuário: atualiza o estado local E persiste no slot do
  // aparelho atual. O default NÃO é gravado no load — só a escolha manual.
  const handleViewModeChange = useCallback(
    (mode: ViewMode) => {
      setViewMode(mode);
      setScheduleViewMode(scheduleDevice, displayMode === 'list' ? `${mode}::list` : mode);
    },
    [setScheduleViewMode, scheduleDevice, displayMode],
  );

  const handleDisplayModeChange = useCallback(
    (mode: DisplayMode) => {
      setDisplayMode(mode);
      setScheduleViewMode(scheduleDevice, mode === 'list' ? `${viewMode}::list` : viewMode);
    },
    [setScheduleViewMode, scheduleDevice, viewMode],
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [isTypeSelectorOpen, setIsTypeSelectorOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<(ServiceOrder & { customer: any; equipment: any }) | null>(null);
  const [editingTask, setEditingTask] = useState<(ServiceOrder & { customer: any; equipment: any }) | null>(null);
  const [summaryOrder, setSummaryOrder] = useState<(ServiceOrder & { customer: any; equipment: any }) | null>(null);
  const [resetOrder, setResetOrder] = useState<ServiceOrder | null>(null);
  const [defaultDate, setDefaultDate] = useState<string | undefined>();
  const [defaultTime, setDefaultTime] = useState<string | undefined>();
  const [isPausedDialogOpen, setIsPausedDialogOpen] = useState(false);
  const [pendingScheduleConflict, setPendingScheduleConflict] = useState<PendingScheduleConflict | null>(null);
  const { pausedOrders } = usePausedOrders();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { submitTask } = useTaskSubmit();

  const lastScheduleError = useRef<unknown>(null);
  useEffect(() => {
    if (!scheduleError || lastScheduleError.current === scheduleError) return;
    lastScheduleError.current = scheduleError;
    toast({
      variant: 'destructive',
      title: t.loadError.title,
      description: t.loadError.description,
      action: (
        <ToastAction altText={t.loadError.retry} onClick={() => void refetchSchedule()}>
          {t.loadError.retry}
        </ToastAction>
      ),
    });
  }, [refetchSchedule, scheduleError, t.loadError.description, t.loadError.retry, t.loadError.title, toast]);

  // Filters — multi-select (vazio = todos)
  const [technicianFilter, setTechnicianFilter] = useState<string[]>([]);
  const [customerFilter, setCustomerFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  // Tarefa x OS (E5) — valores 'os' | 'tarefa', vazio = todos
  const [entryTypeFilter, setEntryTypeFilter] = useState<string[]>([]);
  const entryTypeFilterHydratedFor = useRef<string | null>(null);

  // O filtro segue a pessoa (não o aparelho) e só é hidratado uma vez por
  // sessão de usuário. Refetches da preferência não podem desfazer um clique
  // local enquanto a gravação está em trânsito.
  useEffect(() => {
    if (isPrefsLoading || !user?.id) return;
    if (entryTypeFilterHydratedFor.current === user.id) return;
    entryTypeFilterHydratedFor.current = user.id;
    setEntryTypeFilter(scheduleEntryTypeFilter);
  }, [isPrefsLoading, scheduleEntryTypeFilter, user?.id]);

  const handleEntryTypeFilterChange = useCallback(
    (values: string[]) => {
      const normalized = normalizeScheduleEntryTypeFilter(values);
      setEntryTypeFilter(normalized);
      setScheduleEntryTypeFilter(normalized);
    },
    [setScheduleEntryTypeFilter],
  );

  // Get team IDs the current user belongs to
  const myTeamIds = useMemo(() => {
    if (!user?.id) return [];
    return teamsWithMembers
      .filter(team => team.members.some(m => m.user_id === user.id))
      .map(team => team.id);
  }, [teamsWithMembers, user?.id]);

  // Check if current user has technician role (only filter for tecnico role)
  const isTechnician = hasRole('tecnico');

  const { financialEvents } = useFinancialScheduleEvents(scheduleWindow);

  // Holidays
  const showHolidays = useMemo(() => {
    try {
      const saved = localStorage.getItem('usability-settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.showHolidays !== false; // default true
      }
    } catch {}
    return true;
  }, []);

  // Feriados cadastrados pela empresa no Controle de Ponto também aparecem aqui.
  const { companyHolidays } = useTimeHolidays();

  const holidayMap = useMemo(() => {
    if (!showHolidays) return {};
    const city = companySettings?.city || '';
    const state = companySettings?.state || '';
    const year = getYear(currentDate);
    const holidays = getAllHolidays(city, state, year);
    // Also get adjacent year if near boundary
    const prevYearHolidays = getAllHolidays(city, state, year - 1);
    const nextYearHolidays = getAllHolidays(city, state, year + 1);
    const company = expandCompanyHolidays(companyHolidays, [year - 1, year, year + 1]);
    return buildHolidayMap(mergeHolidayLists(prevYearHolidays, holidays, nextYearHolidays, company));
  }, [showHolidays, companySettings?.city, companySettings?.state, currentDate, companyHolidays]);

  const getAssignees = useOrderAssignees(allProfiles, teamsWithMembers);

  // Acesso total à agenda: admin/super_admin OU quem tem a permissão dedicada
  // (ou o curinga '*'). Lemos direto do array de permissões — e não via
  // hasPermission — de propósito: hasPermission, sem registro de permissões,
  // libera tudo pelo role. Aqui queremos o oposto para tarefas: sem o acesso
  // explícito, a tarefa só aparece pra quem é responsável por ela.
  // Régua compartilhada com a aba Tarefas do CRM (src/lib/taskVisibility.ts).
  // As duas telas mostram a MESMA tarefa; divergir aqui faz o usuário ver
  // contagens diferentes pra mesma coisa e perder a confiança nas duas.
  const canViewAllSchedule = canSeeAllTasks({ roles, permissions, hasPermissionRecord });

  const filteredOrders = useMemo(() => {
    const osFiltered = serviceOrders.filter((order) => {
      // Visibilidade de TAREFAS (entry_type === 'tarefa'): vale pra TODOS os
      // viewers, não só técnico. Sem acesso total à agenda, uma tarefa só
      // aparece pra quem é responsável (assignee/técnico legado) ou pro time
      // dela. OS comuns (entry_type !== 'tarefa') não são afetadas.
      if (order.entry_type === 'tarefa' && !canViewAllSchedule) {
        const isMine = isMyTask(order as any, user?.id, myTeamIds);
        if (!isMine) return false;
      }

      if (isTechnician && user?.id) {
        const assigneeIds = (order as any)._assignee_user_ids as string[] | undefined;
        const isAssignedToMe = assigneeIds?.includes(user.id) || order.technician_id === user.id;
        const isAssignedToMyTeam = order.team_id && myTeamIds.includes(order.team_id);
        if (!isAssignedToMe && !isAssignedToMyTeam) return false;
      }

      if (technicianFilter.length > 0) {
        const assigneeIds = (order as any)._assignee_user_ids as string[] | undefined;
        const matchesTech =
          (assigneeIds?.some((id) => technicianFilter.includes(id)) ?? false) ||
          (order.technician_id ? technicianFilter.includes(order.technician_id) : false);
        if (!matchesTech) return false;
      }
      if (customerFilter.length > 0 && (!order.customer_id || !customerFilter.includes(order.customer_id))) return false;
      if (statusFilter.length > 0 && !statusFilter.includes(order.status)) return false;
      if (entryTypeFilter.length > 0) {
        const et = (order as any).entry_type === 'tarefa' ? 'tarefa' : 'os';
        if (!entryTypeFilter.includes(et)) return false;
      }
      return true;
    }).map(order => {
      const { assignees, team } = getAssignees(order);
      return { ...order, _assignees: assignees, _team: team };
    });

    // Expansão de OS retomadas: uma OS pausada e depois retomada precisa
    // aparecer também nas datas a partir da retomada (até ser concluída/cancelada),
    // sem perder a aparição na data original (scheduled_date).
    //
    // Critério B: status em [em_andamento, a_caminho, pendente]
    //   AND resumed_at preenchido AND scheduled_date < resumed_at::date
    //
    // Para cada OS que cumpre B, geramos instâncias adicionais com
    // scheduled_date sobrescrito para cada data entre resumed_at::date e hoje.
    // Status concluida/cancelada NÃO expande — finalizada não polui o "hoje".
    const expanded: typeof osFiltered = [];
    const todayKey = format(new Date(), 'yyyy-MM-dd');

    for (const order of osFiltered) {
      // Sempre inclui na data original (critério A)
      expanded.push(order);

      // Critério B
      const resumedAtRaw = (order as any).resumed_at as string | null | undefined;
      const status = order.status;
      const isActiveStatus = status === 'em_andamento' || status === 'a_caminho' || status === 'pendente';
      if (!resumedAtRaw || !isActiveStatus || !order.scheduled_date) continue;

      const resumedDate = new Date(resumedAtRaw);
      if (isNaN(resumedDate.getTime())) continue;
      const resumedKey = format(resumedDate, 'yyyy-MM-dd');

      // Só expande se a data original era anterior à retomada
      if (order.scheduled_date >= resumedKey) continue;

      // Gera entradas de resumedKey até hoje (inclusive)
      let cursor = new Date(resumedKey + 'T12:00:00');
      const todayDate = new Date(todayKey + 'T12:00:00');
      while (cursor <= todayDate) {
        const cursorKey = format(cursor, 'yyyy-MM-dd');
        // Evita duplicar se por acaso scheduled_date == cursorKey (defensivo)
        if (cursorKey !== order.scheduled_date) {
          expanded.push({
            ...order,
            scheduled_date: cursorKey,
            // Marcador pra UI distinguir esta instância como "Retomada"
            _resumedDisplay: true,
            _originalScheduledDate: order.scheduled_date,
          } as any);
        }
        cursor = addDays(cursor, 1);
      }
    }

    // Eventos financeiros nascem sempre como entry_type: 'tarefa' (ver
    // useFinancialScheduleEvents) — filtrar "só OS" precisa escondê-los também.
    const financialFiltered =
      entryTypeFilter.length > 0 && !entryTypeFilter.includes('tarefa') ? [] : financialEvents;

    return expandServiceOrderScheduledDays([...expanded, ...financialFiltered]);
  }, [serviceOrders, technicianFilter, customerFilter, statusFilter, entryTypeFilter, isTechnician, user?.id, myTeamIds, financialEvents, getAssignees, canViewAllSchedule]);

  // Recorte de `filteredOrders` pro período REALMENTE visível no calendário
  // (mês exibido, incluindo os dias de virada de semana; semana; ou dia).
  // Usado só pela legenda (ScheduleLegend), pra mostrar apenas os tipos de
  // serviço que aparecem na tela agora — não o catálogo inteiro cadastrado.
  const visibleRangeOrders = useMemo(() => {
    const { startDate: startKey, endDate: endKey } = getScheduleVisibleWindow(currentDate, viewMode);
    return filteredOrders.filter((o) => !!o.scheduled_date && o.scheduled_date >= startKey && o.scheduled_date <= endKey);
  }, [filteredOrders, viewMode, currentDate]);

  // Fonte de dados para o modal de busca: aplica APENAS as regras de visibilidade
  // de negócio/segurança (tarefa sem acesso total e filtro de técnico), sem aplicar
  // filtros de navegação (técnico/cliente/status), sem expandir retomadas e sem
  // financialEvents. O modal tem busca textual própria e pagina os resultados.
  const searchableOrders = useMemo(() => {
    return searchServiceOrders
      .filter((order) => {
        // Visibilidade de TAREFAS: sem acesso total, só aparece pra quem é responsável.
        if ((order as any).entry_type === 'tarefa' && !canViewAllSchedule) {
          const assigneeIds = (order as any)._assignee_user_ids as string[] | undefined;
          const isMine =
            (!!user?.id && (assigneeIds?.includes(user.id) || order.technician_id === user.id)) ||
            (!!order.team_id && myTeamIds.includes(order.team_id));
          if (!isMine) return false;
        }
        // Técnico só enxerga as próprias OSs / times.
        if (isTechnician && user?.id) {
          const assigneeIds = (order as any)._assignee_user_ids as string[] | undefined;
          const isAssignedToMe = assigneeIds?.includes(user.id) || order.technician_id === user.id;
          const isAssignedToMyTeam = order.team_id && myTeamIds.includes(order.team_id);
          if (!isAssignedToMe && !isAssignedToMyTeam) return false;
        }
        return true;
      })
      .map((order) => {
        const { assignees, team } = getAssignees(order);
        return { ...order, _assignees: assignees, _team: team };
      });
  }, [searchServiceOrders, isTechnician, user?.id, myTeamIds, canViewAllSchedule, getAssignees]);

  const handlePrev = () => {
    if (viewMode === 'month') setCurrentDate(subMonths(currentDate, 1));
    else if (viewMode === 'week') setCurrentDate(subWeeks(currentDate, 1));
    else setCurrentDate(subDays(currentDate, 1));
  };

  const handleNext = () => {
    if (viewMode === 'month') setCurrentDate(addMonths(currentDate, 1));
    else if (viewMode === 'week') setCurrentDate(addWeeks(currentDate, 1));
    else setCurrentDate(addDays(currentDate, 1));
  };

  const handleToday = () => setCurrentDate(new Date());

  // Swipe lateral (mobile) — varrer pra esquerda avança, pra direita volta.
  // Só anexado nas views Dia/Semana (Mês mantém navegação só pelos botões).
  const swipeHandlers = useSwipeGesture({
    onSwipeLeft: handleNext,
    onSwipeRight: handlePrev,
  });

  const summaryRef = useRef<HTMLDivElement>(null);

  const handleOrderSelect = useCallback((order: ServiceOrder & { customer: any; equipment: any }) => {
    setSummaryOrder(order);
    // No mobile, o detalhe aparece abaixo do calendário — rola pra ele suavemente
    // depois de um tick (espera o ScheduleDetailPanel renderizar com a OS selecionada).
    // No desktop o detalhe fica lado a lado, então não precisa rolar.
    if (isMobile) {
      setTimeout(() => {
        summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [isMobile]);

  const handleClearSummary = useCallback(() => {
    setSummaryOrder(null);
  }, []);

  // Resultado da busca: navega o calendário para a data da OS e abre detalhe
  const handleSearchResultSelect = useCallback(
    (order: ServiceOrder & { customer: any; equipment: any }) => {
      if (order.scheduled_date) {
        try {
          const parsed = new Date(order.scheduled_date + 'T12:00:00');
          if (!isNaN(parsed.getTime())) {
            setCurrentDate(parsed);
          }
        } catch {
          // ignore — mantém data atual se parsing falhar
        }
      }
      handleOrderSelect(order);
    },
    [handleOrderSelect],
  );

  const handleEditFromSummary = () => {
    if (summaryOrder) {
      // If it's a task, open the task form for editing
      if ((summaryOrder as any).entry_type === 'tarefa') {
        setEditingTask(summaryOrder);
        setSummaryOrder(null);
        setIsTaskFormOpen(true);
        return;
      }
      // Dias adicionais são ocorrências visuais da mesma OS. A edição sempre
      // recebe a linha canônica para não transformar o dia 2 em nova data inicial.
      const canonicalOrder = serviceOrders.find((order) => order.id === summaryOrder.id) ?? summaryOrder;
      setSelectedOrder(canonicalOrder);
      setSummaryOrder(null);
      setDefaultDate(undefined);
      setDefaultTime(undefined);
      setIsFormOpen(true);
    }
  };

  const handleDeleteFromSummary = (id: string) => {
    // For financial events, delete the financial transaction
    if ((summaryOrder as any)?._isFinancialEvent) {
      const realId = (summaryOrder as any)?._realFinancialId;
      if (realId) {
        supabase.from('financial_transactions').delete({ count: 'exact' }).eq('id', realId).then((result) => {
          try {
            assertRowsAffected(result, 'delete');
          } catch (err) {
            toast({ variant: 'destructive', title: 'Erro ao excluir transação financeira', description: getErrorMessage(err) });
            return;
          }
          queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
          toast({ title: 'Transação financeira excluída' });
        });
      }
      setSummaryOrder(null);
      return;
    }
    deleteServiceOrder.mutate(id);
    setSummaryOrder(null);
  };

  const handleDeleteFinancialGroup = async (order: any) => {
    // Delete all transactions from the same contract or installment group
    const contractId = order._contractId;
    const installmentGroupId = order._installmentGroupId;
    
    let query = supabase.from('financial_transactions').delete({ count: 'exact' });
    if (installmentGroupId) {
      query = query.eq('installment_group_id', installmentGroupId);
    } else if (contractId) {
      query = query.eq('contract_id', contractId);
    } else {
      // Single transaction
      const realId = order._realFinancialId;
      if (realId) query = query.eq('id', realId);
    }
    
    try {
      assertRowsAffected(await query, 'delete');
    } catch (err) {
      toast({ variant: 'destructive', title: 'Erro ao excluir transações financeiras', description: getErrorMessage(err) });
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
    toast({ title: 'Transações financeiras excluídas' });
    setSummaryOrder(null);
  };

  const handleDeleteGroupFromSummary = async (groupId: string) => {
    // Delete all OS in the recurrence group
    const groupOrders = serviceOrders.filter((o: any) => o.recurrence_group_id === groupId);
    for (const o of groupOrders) {
      await deleteServiceOrder.mutateAsync(o.id);
    }
    setSummaryOrder(null);
  };

  const handleFinalizeFromSummary = async (id: string) => {
    // `mutateAsync` (e não `mutate`) porque a pergunta de receita só pode
    // aparecer DEPOIS de a OS estar gravada como concluída. Se a gravação
    // falhar, o erro segue o caminho de sempre do hook e nada é perguntado.
    await updateServiceOrder.mutateAsync({ id, status: 'concluida' as any });
    setSummaryOrder(null);

    // Na agenda, "tarefa" é service_orders com entry_type === 'tarefa' (mesmo
    // critério que a UI usa em handleEditFromSummary). Tarefa interna não tem
    // cliente nem faturamento: não pergunta sobre receita.
    const order = serviceOrders.find((o: any) => o.id === id) as any;
    if (!order) return;
    if (order.entry_type === 'tarefa') return;

    await maybeOpenRevenuePrompt({
      serviceOrderId: order.id,
      osNumber: order.order_number,
      customerId: order.customer_id,
      // Mesma fonte que a agenda já usa pra exibir o cliente (join do useServiceOrders).
      customerName: order.customer?.name ?? null,
      suggestedAmount: order.total_value ?? null,
    });
  };

  const canReopenOS = isAdminOrGestor() || hasPermission('fn:reopen_os');

  const handleReopenFromSummary = (id: string) => {
    updateServiceOrder.mutate({ id, status: 'em_andamento' as any });
    setSummaryOrder(null);
  };

  const handleResetFromSummary = (id: string) => {
    const order = serviceOrders.find((item) => item.id === id);
    if (!order) return;
    setResetOrder(order);
  };

  const handleResetConfirm = async (clearResponses: boolean) => {
    if (!resetOrder) return;
    await resetServiceOrder.mutateAsync({ id: resetOrder.id, clearResponses });
    setResetOrder(null);
    setSummaryOrder(null);
  };

  const handleResolveBillingReminder = async (order: any) => {
    const realId = order?._realFinancialId;
    if (!realId) return;
    const { error } = await supabase.rpc('resolve_billing_reminder', { p_transaction_id: realId });
    if (error) { toast({ title: error.message || 'Não foi possível concluir a cobrança', variant: 'destructive' }); return; }
    queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
    toast({ title: 'Cobrança concluída', description: 'A parcela continua em Contas a Receber.' });
    setSummaryOrder(null);
  };

  const handleReopenBillingReminder = async (order: any) => {
    const realId = order?._realFinancialId;
    if (!realId) return;
    const { error } = await supabase.rpc('unresolve_billing_reminder', { p_transaction_id: realId });
    if (error) { toast({ title: error.message || 'Não foi possível reabrir a cobrança', variant: 'destructive' }); return; }
    queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
    toast({ title: 'Cobrança reaberta' });
    setSummaryOrder(null);
  };

  const handlePauseFromSummary = (id: string) => {
    updateServiceOrder.mutate({ id, status: 'pausada' as any });
    setSummaryOrder(null);
  };

  const handleResumeFromSummary = (id: string) => {
    updateServiceOrder.mutate({ id, status: 'em_andamento' as any });
    setSummaryOrder(null);
  };

  const handleViewPausedDetails = (order: ServiceOrder & { customer: any; equipment: any }) => {
    setSummaryOrder(order);
    setIsPausedDialogOpen(false);
  };

  const handleResumePaused = (order: ServiceOrder & { customer: any; equipment: any }) => {
    updateServiceOrder.mutate({ id: order.id, status: 'em_andamento' as any });
    setIsPausedDialogOpen(false);
    toast({ title: 'OS retomada', description: `OS #${order.order_number} voltou para a agenda.` });
  };

  const handleNewOrder = () => {
    setSelectedOrder(null);
    setDefaultDate(format(currentDate, 'yyyy-MM-dd'));
    setDefaultTime(undefined);
    setIsTypeSelectorOpen(true);
  };

  const handleSelectOS = () => {
    setIsFormOpen(true);
  };

  const handleSelectTask = () => {
    setIsTaskFormOpen(true);
  };

  // Leva o calendário até a data de uma OS/tarefa recém-salva.
  //
  // Existe porque criar sem navegar é indistinguível de NÃO ter salvado: o
  // calendário fica no dia/semana/mês que já estava (e no celular a visão
  // padrão é UM DIA), então quem agenda pra outra data vê a tela intacta e o
  // aviso de sucesso — e conclui que o sistema perdeu. Foi a reclamação da
  // Glacial Cold em 21/10/2026, com as OS todas íntegras no banco. Mesmo
  // tratamento que `handleSearchResultSelect` já faz pro resultado de busca.
  const goToScheduledDate = useCallback((scheduledDate?: string | null) => {
    if (!scheduledDate) return;
    const parsed = new Date(scheduledDate + 'T12:00:00');
    if (!isNaN(parsed.getTime())) setCurrentDate(parsed);
  }, []);

  // Submit de tarefa (criação + edição "esta e as futuras") vive no hook
  // compartilhado useTaskSubmit, reaproveitado pela aba Tarefas do cliente.
  const handleTaskSubmit = async (data: TaskFormData) => {
    await submitTask(data, editingTask);
    setEditingTask(null);
    goToScheduledDate((data as any)?.scheduled_date);
  };

  const handleSlotClick = (date: string, time: string) => {
    if (!canCreateOS) return;
    setSelectedOrder(null);
    setDefaultDate(date);
    setDefaultTime(time);
    setIsTypeSelectorOpen(true);
  };

  const handleDateSelect = (date: Date) => {
    setCurrentDate(date);
    setSummaryOrder(null);
  };

  const handleDateDoubleClick = (date: Date) => {
    if (!canCreateOS) return;
    setCurrentDate(date);
    setSummaryOrder(null);
    setSelectedOrder(null);
    setDefaultDate(format(date, 'yyyy-MM-dd'));
    setDefaultTime(undefined);
    setIsTypeSelectorOpen(true);
  };

  const handleDrop = async (orderId: string, newDate: string, newTime: string) => {
    const order = serviceOrders.find(item => item.id === orderId);
    // Tarefas continuam no fluxo legado: o motor de reservas é contrato de OS.
    if (order?.entry_type === 'tarefa') {
      await updateServiceOrder.mutateAsync({ id: orderId, scheduled_date: newDate, scheduled_time: newTime });
      return;
    }

    const resourceType = order?.team_id ? 'team' : 'technician';
    const schedulableOrder = order as SchedulableOrder | undefined;
    const resourceId = order?.team_id
      || order?.technician_id
      || schedulableOrder?._assignee_user_ids?.[0];
    if (!order || !resourceId) {
      // OS sem responsável continua reagendável e sem reserva, pois não existe
      // recurso cujo horário possa conflitar.
      await updateServiceOrder.mutateAsync({ id: orderId, scheduled_date: newDate, scheduled_time: newTime });
      return;
    }
    const durationMinutes = schedulableOrder.duration_minutes || 120;
    const currentPlan = normalizeServiceOrderSchedulePlan(schedulableOrder);
    const schedulePlan = shiftSchedulePlanToStart(currentPlan, newDate).map((slot, index) => (
      index === 0 ? { ...slot, time: newTime, duration_minutes: durationMinutes } : slot
    ));

    const requestId = crypto.randomUUID();
    try {
      await rescheduleServiceOrder.mutateAsync({
        service_order_id: orderId,
        scheduled_date: newDate,
        scheduled_time: newTime,
        duration_minutes: durationMinutes,
        schedule_plan: schedulePlan,
        resource_type: resourceType,
        resource_id: resourceId,
        schedule_request_id: requestId,
      });
    } catch (error) {
      // Na criação, o próprio wizard mantém os dados preenchidos e apresenta a
      // confirmação de conflito. A Agenda só assume o conflito de uma edição,
      // evitando dois overlays concorrentes para a mesma tentativa.
      if (isScheduleConflictError(error) && selectedOrder) {
        setPendingScheduleConflict({
          kind: 'reschedule',
          serviceOrderId: orderId,
          scheduledDate: newDate,
          scheduledTime: newTime,
          durationMinutes,
          schedulePlan,
          resourceType,
          resourceId,
          requestId,
          conflicts: error.conflicts,
        });
        return;
      }
      throw error;
    }
  };

  const touchDrag = useTouchDragDrop(handleDrop);

  const handleCloseForm = (open: boolean) => {
    if (!open) {
      setIsFormOpen(false);
      setSelectedOrder(null);
      setDefaultDate(undefined);
      setDefaultTime(undefined);
    }
  };

  const handleSubmit = async (data: ServiceOrderInput) => {
    const payload: ServiceOrderInput = {
      ...data,
      schedule_request_id: data.schedule_request_id ?? crypto.randomUUID(),
    };
    try {
      if (selectedOrder) {
        await updateServiceOrder.mutateAsync({ id: selectedOrder.id, ...payload });
      } else {
        await createServiceOrder.mutateAsync(payload);
      }
      // Só navega no caminho de SUCESSO (dentro do try, depois do await). Se a
      // gravação falhar ou cair em conflito de agenda, o calendário não se
      // mexe — mover a tela depois de um erro mentiria duas vezes.
      goToScheduledDate(payload.scheduled_date);
    } catch (error) {
      if (isScheduleConflictError(error)) {
        setPendingScheduleConflict({
          kind: 'submit',
          data: payload,
          serviceOrderId: selectedOrder?.id,
          conflicts: error.conflicts,
        });
      }
      throw error;
    }
  };

  const handleScheduleConflictOverride = async (reason: string) => {
    const pending = pendingScheduleConflict;
    if (!pending || !allowScheduleConflicts) return;

    if (pending.kind === 'reschedule') {
      await rescheduleServiceOrder.mutateAsync({
        service_order_id: pending.serviceOrderId,
        scheduled_date: pending.scheduledDate,
        scheduled_time: pending.scheduledTime,
        duration_minutes: pending.durationMinutes,
        schedule_plan: pending.schedulePlan,
        resource_type: pending.resourceType,
        resource_id: pending.resourceId,
        schedule_override: true,
        schedule_override_reason: reason,
        schedule_request_id: pending.requestId,
      });
    } else if (pending.serviceOrderId) {
      await updateServiceOrder.mutateAsync({
        id: pending.serviceOrderId,
        ...pending.data,
        schedule_override: true,
        schedule_override_reason: reason,
      });
      handleCloseForm(false);
    } else {
      await createServiceOrder.mutateAsync({
        ...pending.data,
        schedule_override: true,
        schedule_override_reason: reason,
      });
      handleCloseForm(false);
    }
    goToScheduledDate(pending.kind === 'reschedule' ? pending.scheduledDate : pending.data?.scheduled_date);

    setPendingScheduleConflict(null);
  };

  // O diálogo de reabertura/reset é compartilhado pelos layouts mobile e
  // desktop. Mantê-lo em um único fragmento evita que uma nova ramificação da
  // agenda deixe de montar o overlay enquanto o estado `resetOrder` está ativo.
  const resetServiceOrderDialog = (
    <ResetServiceOrderDialog
      open={!!resetOrder}
      onOpenChange={(open) => {
        if (!open && !resetServiceOrder.isPending) setResetOrder(null);
      }}
      orderNumber={resetOrder?.order_number}
      status={resetOrder?.status}
      isPending={resetServiceOrder.isPending}
      onConfirm={handleResetConfirm}
    />
  );

  // Anti-flicker: segura a tela no skeleton enquanto a preferência de view do
  // aparelho atual ainda não carregou — evita renderizar a view errada e "saltar".
  if (isLoading || isPrefsLoading) {
    return (
      <div className="space-y-6 p-1">
        <MobilePageHeader
          title={t.header.title}
          subtitle={t.header.subtitle}
          icon={CalendarIcon}
        />
        <ScheduleSkeleton />
      </div>
    );
  }

  // Mobile & Tablet layout
  if (isMobile) {
    const activeFilterCount =
      (technicianFilter.length > 0 ? 1 : 0) +
      (customerFilter.length > 0 ? 1 : 0) +
      (statusFilter.length > 0 ? 1 : 0) +
      (entryTypeFilter.length > 0 ? 1 : 0);

    const clearFilters = () => {
      setTechnicianFilter([]);
      setCustomerFilter([]);
      setStatusFilter([]);
      handleEntryTypeFilterChange([]);
    };

    // Header actions: [Lupa → expande busca inline] + [PausadasOS]
    const headerActions = (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setIsSearchModalOpen(true)}
          aria-label={t.actions.searchAriaLabel}
          className="inline-flex h-9 items-center gap-2 rounded-full pr-2 text-muted-foreground transition-colors active:bg-muted/80 hover:text-foreground"
        >
          <SearchIcon className="h-5 w-5" />
          <span className="text-sm font-medium">{t.actions.search}</span>
        </button>
        <button
          type="button"
          onClick={() => setIsPausedDialogOpen(true)}
          aria-label={t.pausedOrders.buttonAriaLabel}
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-full pr-2 text-muted-foreground transition-colors active:bg-muted/80',
            pausedOrders.length > 0 && 'text-amber-600 hover:text-amber-700',
          )}
        >
          <span className="relative inline-flex">
            <PauseCircle className="h-5 w-5" />
            {pausedOrders.length > 0 && (
              <span className="absolute -top-1 -right-1.5 inline-flex h-3.5 min-w-[0.875rem] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-semibold leading-none text-white ring-2 ring-background">
                {pausedOrders.length}
              </span>
            )}
          </span>
          <span className="text-sm font-medium">{t.pausedOrders.buttonMobile}</span>
        </button>
      </div>
    );

    const todayKey = format(new Date(), 'yyyy-MM-dd');
    const currentKey = format(currentDate, 'yyyy-MM-dd');
    const isToday = todayKey === currentKey;

    return (
      <div className="flex flex-col gap-4 pb-24">
        <MobilePageHeader
          title={t.header.title}
          subtitle={t.header.subtitleMobile}
          icon={CalendarIcon}
          actions={headerActions}
        />

        {/* Navegação de período: prev / current / next + "Hoje" */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label={t.nav.prevAriaLabel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors active:bg-muted/80"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex flex-col items-center flex-1 min-w-0">
            <h2 className="text-base font-semibold capitalize truncate">
              {viewMode === 'day'
                ? new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'long', year: 'numeric', timeZone: timezone }).format(currentDate)
                : new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: timezone }).format(currentDate)}
            </h2>
            {!isToday && (
              <button
                type="button"
                onClick={handleToday}
                className="text-[11px] text-primary font-medium leading-tight"
              >
                {t.nav.backToToday}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleNext}
            aria-label={t.nav.nextAriaLabel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors active:bg-muted/80"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Toggle de visualização (Dia/Semana/Mês) + botão de filtros */}
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <MobilePillTabs
              tabs={[
                { value: 'day', label: t.viewMode.day },
                { value: 'week', label: t.viewMode.week },
                { value: 'month', label: t.viewMode.month },
              ]}
              activeTab={viewMode}
              onTabChange={(v) => handleViewModeChange(v as ViewMode)}
            />
          </div>
          <FilterSheet
            triggerLabel={t.filters.filters}
            activeCount={activeFilterCount}
            onClear={clearFilters}
            onOpenChange={(open) => {
              if (open) setFilterOptionsEnabled(true);
            }}
          >
            <div className="space-y-4">
              <FilterCheckboxGroup
                label={t.filters.technician}
                options={allProfiles.map((p) => ({ value: p.user_id, label: p.full_name }))}
                selected={technicianFilter}
                onChange={setTechnicianFilter}
              />
              <FilterCheckboxGroup
                label={t.filters.customer}
                options={customers.map((c) => { const labels = labelsFor('customer', c.id); return {
                  value: c.id,
                  label: c.name,
                  suffix: <PartyLabelBadges labels={labels} mode="summary" />,
                  selectedSuffix: <PartyLabelBadges labels={labels} mode="compact" />,
                  // Telefone/documento e todas as etiquetas entram na busca.
                  keywords: [c.phone, c.celular, c.document, c.company_name, ...labels.map((label) => label.name)].filter(
                    (k): k is string => !!k,
                  ),
                }; })}
                selected={customerFilter}
                onChange={setCustomerFilter}
              />
              <FilterCheckboxGroup
                label={t.filters.status}
                options={[
                  { value: 'pendente', label: t.statusLabels.pendente },
                  { value: 'em_andamento', label: t.statusLabels.em_andamento },
                  { value: 'pausada', label: t.statusLabels.pausada },
                  { value: 'concluida', label: t.statusLabels.concluida },
                  { value: 'cancelada', label: t.statusLabels.cancelada },
                ]}
                selected={statusFilter}
                onChange={setStatusFilter}
              />
              <FilterCheckboxGroup
                label={t.filters.entryType}
                options={[
                  { value: 'os', label: t.entryTypeSelector.osTitle },
                  { value: 'tarefa', label: t.entryTypeSelector.taskTitle },
                ]}
                selected={entryTypeFilter}
                onChange={handleEntryTypeFilterChange}
              />
            </div>
          </FilterSheet>
        </div>

        {/* Calendário x Lista (E4) — período (tabs acima) continua valendo nos dois. */}
        <MobilePillTabs
          tabs={[
            { value: 'calendar', label: t.displayMode.calendar, icon: <CalendarIcon className="h-3.5 w-3.5" /> },
            { value: 'list', label: t.displayMode.list, icon: <ListIcon className="h-3.5 w-3.5" /> },
          ]}
          activeTab={displayMode}
          onTabChange={(v) => handleDisplayModeChange(v as DisplayMode)}
        />

        {/* Moving indicator */}
        {touchDrag.movingOrderId && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-primary/10 border border-primary/30">
            <span className="text-xs font-medium text-primary">{t.movingOrder.hint}</span>
            <Button size="sm" variant="ghost" className="h-6 text-xs px-2" onClick={touchDrag.cancel}>{t.movingOrder.cancel}</Button>
          </div>
        )}

        {displayMode === 'list' ? (
          <ScheduleListView orders={visibleRangeOrders} onOrderSelect={handleOrderSelect} />
        ) : (
          <>
            {/* Calendar — Dia/Semana ganham altura limitada com scroll interno no mobile.
                Swipe lateral só nas views Dia/Semana (Mês mantém só botões). */}
            <div
              className={cn(
                'rounded-xl border bg-card overflow-hidden',
                isMobile && (viewMode === 'day' || viewMode === 'week') && 'h-[60vh] max-h-[60vh] flex flex-col'
              )}
              {...(isMobile && (viewMode === 'day' || viewMode === 'week') ? swipeHandlers : {})}
            >
              {viewMode === 'month' && (
                <MonthlyCalendar
                  currentDate={currentDate}
                  serviceOrders={filteredOrders}
                  onDateSelect={handleDateSelect}
                  onDateDoubleClick={handleDateDoubleClick}
                  onOrderSelect={handleOrderSelect}
                  onDrop={handleDrop}
                  holidayMap={holidayMap}
                />
              )}
              {viewMode === 'week' && (
                <WeeklyCalendar
                  currentDate={currentDate}
                  orders={filteredOrders}
                  onOrderSelect={handleOrderSelect}
                  onSlotClick={handleSlotClick}
                  onDrop={handleDrop}
                  movingOrderId={touchDrag.movingOrderId}
                  // v1.9.35: removido onTouchPickUp — tap rola pro detalhe igual Daily.
                  // Reagendamento via drag nativo (long-press no touch).
                  onTouchDrop={touchDrag.dropOn}
                  holidayMap={holidayMap}
                />
              )}
              {viewMode === 'day' && (
                // v1.9.35: DailyCalendar mobile não usa touch pickup — tap rola
                // pro detalhe abaixo e drag nativo move a OS. onTouchDrop é mantido
                // pra finalizar drops vindos de outras views, mas pickUp foi removido.
                <DailyCalendar
                  currentDate={currentDate}
                  orders={filteredOrders}
                  onOrderSelect={handleOrderSelect}
                  onSlotClick={handleSlotClick}
                  onDrop={handleDrop}
                  movingOrderId={touchDrag.movingOrderId}
                  onTouchDrop={touchDrag.dropOn}
                  holidayMap={holidayMap}
                />
              )}
            </div>

            {/* Legenda: mesma tira de altura fixa do desktop (ver abaixo) — nunca
                empurra o resto da tela, não importa quantos tipos a empresa tenha. */}
            <ScheduleLegend ordersInView={visibleRangeOrders} ordersAllTime={filteredOrders} />

            {/* Resumo do Dia (v1.9.35): só aparece nas visões Semana e Mês.
                Na visão Dia o calendário acima já lista as OSs do dia, então mostrar
                de novo aqui era duplicação visual (feedback CEO). Em Semana/Mês continua
                servindo pra contextualizar a data selecionada. */}
            {viewMode !== 'day' && (
              <>
                <div>
                  <h3 className="text-lg font-semibold">
                    {t.daySummary.title} {new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'long', year: 'numeric', timeZone: timezone }).format(currentDate)}
                  </h3>
                  <p className="text-xs text-muted-foreground capitalize">
                    {new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: timezone }).format(currentDate)}
                  </p>
                </div>

                <MobileAgendaView
                  currentDate={currentDate}
                  orders={filteredOrders}
                  onOrderSelect={handleOrderSelect}
                  holidayMap={holidayMap}
                />
              </>
            )}
          </>
        )}

        {summaryOrder && (
          <div ref={summaryRef} className="min-h-[200px]">
            <ScheduleDetailPanel
              selectedDate={currentDate}
              orders={filteredOrders}
              selectedOrder={summaryOrder}
              onOrderSelect={handleOrderSelect}
              onClearSelection={handleClearSummary}
              onEdit={(summaryOrder as any)._isFinancialEvent || !canEditOS ? undefined : handleEditFromSummary}
              onDelete={((summaryOrder as any)._isFinancialEvent ? !canDeleteFinance : !canDeleteOS) ? undefined : handleDeleteFromSummary}
              onDeleteGroup={!canDeleteOS ? undefined : handleDeleteGroupFromSummary}
              onDeleteFinancialGroup={(summaryOrder as any)._isFinancialEvent && canDeleteFinance ? () => handleDeleteFinancialGroup(summaryOrder) : undefined}
              onFinalize={(summaryOrder as any)._isFinancialEvent ? () => handleResolveBillingReminder(summaryOrder) : handleFinalizeFromSummary}
              onReopen={(summaryOrder as any)._isFinancialEvent
                ? () => handleReopenBillingReminder(summaryOrder)
                : (summaryOrder as any).entry_type === 'tarefa' && canReopenOS
                  ? handleReopenFromSummary
                  : undefined}
              onReset={(summaryOrder as any)._isFinancialEvent || (summaryOrder as any).entry_type === 'tarefa' || !canReopenOS
                ? undefined
                : handleResetFromSummary}
              onPause={(summaryOrder as any)._isFinancialEvent ? undefined : handlePauseFromSummary}
              onResume={(summaryOrder as any)._isFinancialEvent ? undefined : handleResumeFromSummary}
            />
          </div>
        )}

        {/* FAB Nova Tarefa/OS */}
        {canCreateOS && (
          <FABButton
            icon={<Plus className="h-5 w-5" />}
            label={t.actions.fabLabel}
            onClick={handleNewOrder}
          />
        )}

        <EntryTypeSelectorDialog
          open={isTypeSelectorOpen}
          onOpenChange={setIsTypeSelectorOpen}
          onSelectOS={handleSelectOS}
          onSelectTask={handleSelectTask}
        />
        <ServiceOrderFormDialog
          open={isFormOpen}
          onOpenChange={handleCloseForm}
          serviceOrder={selectedOrder}
          onSubmit={handleSubmit}
          isLoading={createServiceOrder.isPending || updateServiceOrder.isPending}
          defaultDate={defaultDate}
          defaultTime={defaultTime}
        />
        <TaskFormDialog
          open={isTaskFormOpen}
          onOpenChange={(open) => { setIsTaskFormOpen(open); if (!open) setEditingTask(null); }}
          onSubmit={handleTaskSubmit}
          task={editingTask}
          defaultDate={defaultDate}
          defaultTime={defaultTime}
        />
        <PausedOrdersDialog
          open={isPausedDialogOpen}
          onOpenChange={setIsPausedDialogOpen}
          onViewDetails={handleViewPausedDetails}
          onResume={handleResumePaused}
        />
        <OsSearchDialog
          open={isSearchModalOpen}
          onOpenChange={setIsSearchModalOpen}
          orders={searchableOrders as any}
          isLoading={isSearchLoading}
          hasError={!!searchError}
          onSelect={(order) => handleSearchResultSelect(order as any)}
        />
        {/* "Houve alguma receita nesta OS?" — sobe depois de a OS ser gravada
            como concluída. Renderizado nos DOIS layouts (mobile e desktop). */}
        <OsFinishRevenueDialog {...revenueDialogProps} />
        {resetServiceOrderDialog}
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="flex flex-col lg:h-[calc(100vh-8rem)]">
      <PageHeader
        title={t.header.title}
        subtitle={t.header.subtitle}
        icon={CalendarIcon}
        className="mb-4"
      />

      <ScheduleHeader
        currentDate={currentDate}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        displayMode={displayMode}
        onDisplayModeChange={handleDisplayModeChange}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
        onNewOrder={canCreateOS ? handleNewOrder : undefined}
        onOpenPaused={() => setIsPausedDialogOpen(true)}
        onOpenSearch={() => setIsSearchModalOpen(true)}
        pausedCount={pausedOrders.length}
        technicianFilter={technicianFilter}
        onTechnicianFilterChange={setTechnicianFilter}
        technicians={allProfiles}
        customerFilter={customerFilter}
        onCustomerFilterChange={setCustomerFilter}
        customers={customers}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        entryTypeFilter={entryTypeFilter}
        onEntryTypeFilterChange={handleEntryTypeFilterChange}
        filtersEnabled={filterOptionsEnabled}
        onFiltersOpenChange={(open) => {
          if (open) setFilterOptionsEnabled(true);
        }}
      />

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0 mt-4">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          {displayMode === 'list' ? (
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              <ScheduleListView orders={visibleRangeOrders} onOrderSelect={handleOrderSelect} />
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-0">
                {viewMode === 'month' && (
                  <MonthlyCalendar
                    currentDate={currentDate}
                    serviceOrders={filteredOrders}
                    onDateSelect={handleDateSelect}
                    onDateDoubleClick={handleDateDoubleClick}
                    onOrderSelect={handleOrderSelect}
                    onDrop={handleDrop}
                    holidayMap={holidayMap}
                  />
                )}
                {viewMode === 'week' && (
                  <WeeklyCalendar
                    currentDate={currentDate}
                    orders={filteredOrders}
                    onOrderSelect={handleOrderSelect}
                    onSlotClick={handleSlotClick}
                    onDrop={handleDrop}
                    holidayMap={holidayMap}
                  />
                )}
                {viewMode === 'day' && (
                  <DailyCalendar
                    currentDate={currentDate}
                    orders={filteredOrders}
                    onOrderSelect={handleOrderSelect}
                    onSlotClick={handleSlotClick}
                    onDrop={handleDrop}
                    holidayMap={holidayMap}
                  />
                )}
              </div>
              {/* Legenda abaixo do calendário no desktop (Onda UI-4). Onda UI-5:
                  tira de altura fixa, com scroll horizontal próprio — não some com
                  o calendário mais quando o catálogo de tipos é grande. */}
              <ScheduleLegend ordersInView={visibleRangeOrders} ordersAllTime={filteredOrders} />
            </>
          )}
        </div>

        <div className="w-full lg:w-80 lg:shrink-0 min-h-[200px]">
          <ScheduleDetailPanel
            selectedDate={currentDate}
            orders={filteredOrders}
            selectedOrder={summaryOrder}
            onOrderSelect={handleOrderSelect}
            onClearSelection={handleClearSummary}
            onEdit={summaryOrder && (summaryOrder as any)._isFinancialEvent || !canEditOS ? undefined : handleEditFromSummary}
            onDelete={((summaryOrder && (summaryOrder as any)._isFinancialEvent) ? !canDeleteFinance : !canDeleteOS) ? undefined : handleDeleteFromSummary}
            onDeleteGroup={!canDeleteOS ? undefined : handleDeleteGroupFromSummary}
            onDeleteFinancialGroup={summaryOrder && (summaryOrder as any)._isFinancialEvent && canDeleteFinance ? () => handleDeleteFinancialGroup(summaryOrder) : undefined}
            onFinalize={summaryOrder && (summaryOrder as any)._isFinancialEvent ? () => handleResolveBillingReminder(summaryOrder) : handleFinalizeFromSummary}
            onReopen={summaryOrder && (summaryOrder as any)._isFinancialEvent
              ? () => handleReopenBillingReminder(summaryOrder)
              : summaryOrder && (summaryOrder as any).entry_type === 'tarefa' && canReopenOS
                ? handleReopenFromSummary
                : undefined}
            onReset={!summaryOrder || (summaryOrder as any)._isFinancialEvent || (summaryOrder as any).entry_type === 'tarefa' || !canReopenOS
              ? undefined
              : handleResetFromSummary}
            onPause={summaryOrder && (summaryOrder as any)._isFinancialEvent ? undefined : handlePauseFromSummary}
            onResume={summaryOrder && (summaryOrder as any)._isFinancialEvent ? undefined : handleResumeFromSummary}
          />
        </div>
      </div>

      <EntryTypeSelectorDialog
        open={isTypeSelectorOpen}
        onOpenChange={setIsTypeSelectorOpen}
        onSelectOS={handleSelectOS}
        onSelectTask={handleSelectTask}
      />
      <ServiceOrderFormDialog
        open={isFormOpen}
        onOpenChange={handleCloseForm}
        serviceOrder={selectedOrder}
        onSubmit={handleSubmit}
        isLoading={createServiceOrder.isPending || updateServiceOrder.isPending}
        defaultDate={defaultDate}
        defaultTime={defaultTime}
      />
      <TaskFormDialog
        open={isTaskFormOpen}
        onOpenChange={(open) => { setIsTaskFormOpen(open); if (!open) setEditingTask(null); }}
        onSubmit={handleTaskSubmit}
        task={editingTask}
        defaultDate={defaultDate}
        defaultTime={defaultTime}
      />
      <PausedOrdersDialog
        open={isPausedDialogOpen}
        onOpenChange={setIsPausedDialogOpen}
        onViewDetails={handleViewPausedDetails}
        onResume={handleResumePaused}
      />
      <OsSearchDialog
        open={isSearchModalOpen}
        onOpenChange={setIsSearchModalOpen}
        orders={searchableOrders as any}
        isLoading={isSearchLoading}
        hasError={!!searchError}
        onSelect={(order) => handleSearchResultSelect(order as any)}
      />
      <ScheduleConflictDialog
        open={!!pendingScheduleConflict}
        conflicts={pendingScheduleConflict?.conflicts ?? []}
        canOverride={allowScheduleConflicts}
        isLoading={createServiceOrder.isPending || updateServiceOrder.isPending || rescheduleServiceOrder.isPending}
        onCancel={() => setPendingScheduleConflict(null)}
        onOverride={(reason) => {
          // A mutation já apresenta o erro via toast; consumir a rejeição evita
          // uma Promise não tratada no handler do diálogo e mantém a tentativa.
          void handleScheduleConflictOverride(reason).catch(() => undefined);
        }}
      />
      {/* "Houve alguma receita nesta OS?" — ver comentário no layout mobile. */}
      <OsFinishRevenueDialog {...revenueDialogProps} />
      {resetServiceOrderDialog}
    </div>
  );
}
