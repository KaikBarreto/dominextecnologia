import { useFormWorkflowText } from '@/hooks/useFormWorkflowText';
import { useState, useMemo, useEffect } from 'react';
import { fuzzyIncludes, fuzzyIncludesAny, cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  TrendingUp,
  Plus,
  DollarSign,
  Search,
  X,
  Users,
  Target,
  Settings2,
  LayoutList,
  LayoutGrid,
  CalendarDays,
  User,
  Calendar,
  Pencil,
  GripVertical,
  ListChecks,
  CheckCircle2,
  Circle,
  Trash2,
  ListFilter,
  CircleDashed,
  Layers,
  ClipboardList,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Label } from '@/components/ui/label';
import { FilterButton } from '@/components/ui/FilterButton';
import { SearchField } from '@/components/ui/search-field-actions';
import {
  useLeads,
  type Lead,
  LEAD_SOURCES,
} from '@/hooks/useLeads';
import { useUsers } from '@/hooks/useUsers';
import { useCrmStages } from '@/hooks/useCrmStages';
import { useCrmPipelines } from '@/hooks/useCrmPipelines';
import { useServiceOrders } from '@/hooks/useServiceOrders';
import { useProfiles } from '@/hooks/useProfiles';
import { collapseRecurringOccurrences } from '@/lib/taskRecurrence';
import { IconPreview } from '@/components/customers/originIcons';
import { LeadFormDialog } from '@/components/crm/LeadFormDialog';
import { LeadDetailModal } from '@/components/crm/LeadDetailModal';
import { LeadCard } from '@/components/crm/LeadCard';
import { StageManagerDialog } from '@/components/crm/StageManagerDialog';
import { PipelineTabsBar } from '@/components/crm/PipelineTabsBar';
import { CrmSettingsDialog } from '@/components/crm/CrmSettingsDialog';
import { LossReasonDialog } from '@/components/crm/LossReasonDialog';
import { MobilePillTabs } from '@/components/mobile/MobilePillTabs';
import { TaskFormDialog, type TaskFormData } from '@/components/schedule/TaskFormDialog';
import { useTaskSubmit } from '@/hooks/useTaskSubmit';
import { RowActionsMenu, type RowAction } from '@/components/ui/RowActionsMenu';
import type { CrmPipeline } from '@/hooks/useCrmPipelines';
import { LeadWonRevenueDialog } from '@/components/financial/LeadWonRevenueDialog';
import { useLeadWonRevenuePrompt } from '@/hooks/useLeadWonRevenuePrompt';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';
import { ptBR, enUS, es as esLocale, fr as frLocale, type Locale } from 'date-fns/locale';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { StatCarousel, type StatCarouselItem } from '@/components/mobile/StatCarousel';
import { FilterSheet } from '@/components/mobile/FilterSheet';
import { MobileListToolbar } from '@/components/mobile/MobileListToolbar';
import { MobileListItem, type ItemAction } from '@/components/mobile/MobileListItem';
import { EmptyState } from '@/components/mobile/EmptyState';
import { FilterCheckboxGroup, type FilterCheckboxOption } from '@/components/mobile/FilterCheckboxGroup';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTeams } from '@/hooks/useTeams';
import { canSeeAllTasks, isMyTask } from '@/lib/taskVisibility';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatMoney, formatDate } from '@/lib/format';
import type { LocaleCode } from '@/lib/i18n/locales';
import { readPastedCents } from '@/lib/money-paste-mask';
import {
  CrmTaskAgendaView,
  CrmTaskKanbanBoard,
  type CrmOpportunityTask,
  type CrmTaskStatus,
} from '@/components/crm/CrmTaskViews';

const DATE_FNS_LOCALES: Record<LocaleCode, Locale> = {
  'pt-br': ptBR,
  en: enUS,
  es: esLocale,
  fr: frLocale,
};

// Filtro de valor (min/max) não grava no banco, mas colar "4.550" num
// `<input type="number">` ainda erra o filtro (o navegador lê ponto como
// decimal internacional e vira 4,55 — o mesmo bug do sócio, só que aqui sem o
// dano de mil vezes numa parcela). `readPastedCents` lê o texto como valor de
// verdade antes do navegador decidir sozinho.
function handleMoneyFilterPaste(e: React.ClipboardEvent<HTMLInputElement>, setValue: (v: string) => void) {
  const cents = readPastedCents(e);
  if (cents == null) return;
  setValue(cents ? (cents / 100).toFixed(2) : '');
}

interface Filters {
  search: string;
  source: string[];
  assignedTo: string[];
  minValue: string;
  maxValue: string;
}

type ViewMode = 'list' | 'kanban';
type TaskViewMode = 'list' | 'kanban' | 'agenda';

// Sentinela do filtro "Vendedor" pra representar leads sem NENHUM responsável
// (fila compartilhada da correção da Onda C). Reaproveita o mesmo
// FilterCheckboxGroup/FilterSheet já usados pros outros filtros da tela, em
// vez de criar um mecanismo de filtro novo.
const UNASSIGNED_FILTER_VALUE = '__unassigned__';

export default function CRM() {
  const isMobile = useIsMobile();
  const { locale, currency, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.crm;
  const dfLocale = DATE_FNS_LOCALES[locale];
  const { leads, isLoading, updateLead } = useLeads();
  const { users } = useUsers();
  const { stages: allStages, isLoading: stagesLoading, seedDefaultStages, reorderStages } = useCrmStages();
  const { pipelines, isLoading: pipelinesLoading, defaultPipeline } = useCrmPipelines();

  // Onda C — "cada um vê as suas": filtro no client é UX, a RLS (policy
  // "Leads visiveis apenas ao responsavel") já é quem garante a segurança de
  // verdade. Mesma chave que a RLS espelha (public.user_has_permission),
  // pra tela e banco nunca discordarem sobre quem enxerga o quê.
  const { user, hasPermission, roles, permissions, hasPermissionRecord } = useAuth();
  const { teamsWithMembers } = useTeams();
  const canManageCrm = hasPermission('fn:manage_crm');
  const visibleLeads = useMemo(() => {
    if (canManageCrm) return leads;
    const uid = user?.id;
    if (!uid) return [];
    return leads.filter((lead) => {
      if (lead.assigned_to === uid || lead.created_by === uid) return true;
      return (lead.assignees || []).some((a) => a.user_id === uid);
    });
  }, [leads, canManageCrm, user?.id]);

  // Onda D — multi-pipeline: qual funil está selecionado no topo da tela.
  // Persiste por USUÁRIO em localStorage, namespaced pelo user.id — mesmo
  // padrão já usado em useDomiflixAvatar/useDomiflixDisplayName pra
  // preferência que precisa sobreviver ao reload sem exigir uma coluna nova
  // em user_preferences (fora do escopo do D2: mexer em schema é o D1/D3).
  const pipelineStorageKey = user?.id ? `crm_selected_pipeline_${user.id}` : null;
  const [storedPipelineId, setStoredPipelineId] = useState<string | null>(null);
  useEffect(() => {
    if (!pipelineStorageKey) {
      setStoredPipelineId(null);
      return;
    }
    try {
      setStoredPipelineId(localStorage.getItem(pipelineStorageKey));
    } catch {
      setStoredPipelineId(null);
    }
  }, [pipelineStorageKey]);

  // Tap num chip de estágio (StatCarousel, mobile) filtra a lista por aquele
  // estágio. Declarado aqui (antes de selectPipeline) porque trocar de funil
  // precisa limpar esse filtro — senão a lista mobile "trava vazia" mostrando
  // um estágio que só existia no funil anterior.
  const [stageFilter, setStageFilter] = useState<string | null>(null);

  const selectPipeline = (id: string) => {
    setStoredPipelineId(id);
    if (pipelineStorageKey) {
      try {
        localStorage.setItem(pipelineStorageKey, id);
      } catch {
        // Storage indisponível (modo privado/quota) — a seleção some no reload,
        // mas a tela segue funcionando normalmente nesta sessão.
      }
    }
    // Filtro de estágio (lista mobile) pertence ao funil anterior — trocar de
    // funil sem limpar deixaria a lista vazia "sem explicação" pro usuário.
    setStageFilter(null);
  };

  // Funil resolvido: a preferência salva, se ainda pertencer à empresa (pode
  // ter sido excluída); senão o padrão da empresa; senão o primeiro por posição.
  const selectedPipelineId = useMemo(() => {
    if (storedPipelineId && pipelines.some((p) => p.id === storedPipelineId)) return storedPipelineId;
    return defaultPipeline?.id ?? pipelines[0]?.id ?? null;
  }, [storedPipelineId, pipelines, defaultPipeline]);

  const selectedPipeline = pipelines.find((p) => p.id === selectedPipelineId) ?? null;

  // Ausente/undefined (query ainda não resolveu) = true — nunca degrada um
  // funil existente pra vocabulário de processo enquanto o funil carrega.
  const tracksValue = selectedPipeline?.tracks_value !== false;

  // Onda 1 de Projetos (gestão de obras, 2026-10-17): `pipelines` (de
  // useCrmPipelines) já vem filtrado a `project_id IS NULL`, mas `allStages`
  // (useCrmStages) e `leads`/`visibleLeads` (useLeads) NÃO filtram nada no
  // banco — trazem estágios e leads de TODOS os funis da empresa, inclusive
  // frentes de projeto. Este Set é o fallback seguro pra quando
  // selectedPipelineId é nulo (empresa sem funil comercial, OU a janela de
  // corrida entre useCrmStages resolver e useCrmPipelines resolver — são
  // queries independentes). Sem isso, "nenhum funil selecionado" cairia em
  // "mostre tudo", inclusive estágios/leads de frentes de projeto.
  const globalPipelineIds = useMemo(() => new Set(pipelines.map((p) => p.id)), [pipelines]);

  // Estágios do funil selecionado — nunca os de outro funil da mesma empresa.
  // Fallback pro conjunto GLOBAL (comercial) enquanto nenhum funil foi
  // resolvido ainda (bootstrap raríssimo de empresa sem nenhum funil
  // comercial, ou a janela de corrida acima), pra não esconder o empty-state
  // "Configure seu funil de vendas" atrás de uma lista vazia — mas também
  // nunca vazar estágio de frente de projeto nesse fallback.
  const stages = useMemo(
    () =>
      allStages.filter((s) =>
        selectedPipelineId ? s.pipeline_id === selectedPipelineId : globalPipelineIds.has(s.pipeline_id),
      ),
    [allStages, selectedPipelineId, globalPipelineIds],
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  // Guardamos só o id do lead aberto no modal de detalhe e derivamos o objeto
  // da lista viva (useLeads) — assim, após uma mutação (ex: troca de estágio),
  // o modal reflete o estado novo sem precisar fechar/reabrir.
  const [detailLeadId, setDetailLeadId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detailLead = useMemo(
    () => visibleLeads.find((l) => l.id === detailLeadId) ?? null,
    [visibleLeads, detailLeadId],
  );

  // Oferta de lançar a receita quando a oportunidade vai pro estágio de ganho.
  // Só a oferta mora aqui; o gate de permissão, a trava de idempotência
  // (leads.won_transaction_id) e o formulário ficam no hook/dialog.
  const leadWonRevenue = useLeadWonRevenuePrompt();

  // Loss reason dialog
  const [lossDialogOpen, setLossDialogOpen] = useState(false);
  const [pendingLossDrop, setPendingLossDrop] = useState<{ leadId: string; stageId: string; leadTitle: string } | null>(null);

  const [filters, setFilters] = useState<Filters>({
    search: '',
    source: [],
    assignedTo: [],
    minValue: '',
    maxValue: '',
  });

  // Mobile-only: alternância List/Kanban. Default mobile = Lista; desktop = Kanban.
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');

  // ── Onda E2 — terceira superfície da tela: Funil (kanban de sempre) x
  // Tarefas (lista das tarefas vinculadas a oportunidades). Não persiste —
  // reabrir a tela sempre volta pro Funil, que é o uso principal.
  const [pageTab, setPageTab] = useState<'funil' | 'tarefas'>('funil');
  const formText = useFormWorkflowText();
  const [crmSettingsOpen, setCrmSettingsOpen] = useState(false);
  const [crmSettingsSection, setCrmSettingsSection] = useState<'pipelines' | 'webhooks' | 'forms'>('pipelines');
  const [crmSettingsPipelineId, setCrmSettingsPipelineId] = useState<string | null>(null);
  const [taskSearch, setTaskSearch] = useState('');
  // Com busca digitada, o funil esconde as etapas que ficaram sem nenhum card —
  // senão o único resultado fica na 8ª coluna e o usuário precisa rolar até
  // achar. Este estado é o escape pra quem quiser as etapas vazias de volta
  // (pra arrastar o card pro próximo estágio sem limpar a busca).
  const [showEmptyStages, setShowEmptyStages] = useState(false);
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState<string[]>([]);
  const [taskViewMode, setTaskViewMode] = useState<TaskViewMode>(() => {
    if (typeof window === 'undefined') return 'list';
    const saved = window.localStorage.getItem('crm-tasks-view-mode');
    return saved === 'kanban' || saved === 'agenda' ? saved : 'list';
  });

  const selectTaskView = (view: TaskViewMode) => {
    setTaskViewMode(view);
    try {
      window.localStorage.setItem('crm-tasks-view-mode', view);
    } catch {
      // A preferência é conveniente, mas a tela continua funcional sem storage.
    }
  };

  const { serviceOrders, updateServiceOrder, deleteServiceOrder } = useServiceOrders();
  const { submitTask } = useTaskSubmit();
  const { data: profiles = [] } = useProfiles();
  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.user_id, p])), [profiles]);

  // DECISÃO (pedida no briefing original): a aba Tarefas mostra as tarefas de
  // TODOS os funis da empresa, não só do funil selecionado no topo. Tarefa é
  // uma lista de afazeres transversal (o vendedor quer ver tudo que tem pra
  // fazer hoje, não só do funil que estava aberto por último). As abas de
  // funil somem quando pageTab==='tarefas' pra não sugerir um filtro que não
  // existe.
  //
  // ATUALIZAÇÃO — Onda 1 de Projetos (decisão do CEO, 2026-10-17): "todos os
  // funis" passou a significar todos os funis COMERCIAIS (`project_id IS
  // NULL`), não todos os funis da empresa. Tarefa de frente de projeto
  // aparece dentro do projeto, não na aba Tarefas do CRM — por isso o filtro
  // abaixo usa `globalPipelineIds` em vez de `visibleLeads` cru.
  const visibleLeadIds = useMemo(
    () => new Set(visibleLeads.filter((l) => globalPipelineIds.has(l.pipeline_id)).map((l) => l.id)),
    [visibleLeads, globalPipelineIds],
  );
  const leadTitleMap = useMemo(() => new Map(visibleLeads.map((l) => [l.id, l.title])), [visibleLeads]);
  const myTeamIds = useMemo(
    () => (user?.id ? teamsWithMembers.filter((t) => t.members.some((m) => m.user_id === user.id)).map((t) => t.id) : []),
    [teamsWithMembers, user?.id],
  );
  // Mesma régua da Agenda (src/lib/taskVisibility.ts). A RLS já recorta, mas as
  // DUAS telas mostram a mesma tarefa: se a regra de filtro divergir, o usuário
  // vê contagens diferentes pra mesma coisa e para de confiar nas duas.
  const canSeeEveryTask = useMemo(
    () => canSeeAllTasks({ roles, permissions, hasPermissionRecord }),
    [roles, permissions, hasPermissionRecord],
  );
  const opportunityTasks = useMemo(
    () => (serviceOrders as any[]).filter((o) => {
      if (o.entry_type !== 'tarefa' || !o.lead_id || !visibleLeadIds.has(o.lead_id)) return false;
      return canSeeEveryTask || isMyTask(o, user?.id, myTeamIds);
    }),
    [serviceOrders, visibleLeadIds, canSeeEveryTask, user?.id, myTeamIds],
  );
  // Mesma função de colapso de série usada no card da oportunidade
  // (LeadDetailModal) — as duas telas nunca podem divergir sobre "qual
  // ocorrência mostrar" de uma mesma série recorrente.
  const collapsedTasks = useMemo(() => collapseRecurringOccurrences(opportunityTasks), [opportunityTasks]);

  const filteredTasks = useMemo(() => {
    return collapsedTasks.filter((task: any) => {
      if (taskSearch) {
        // Mesma régua de busca do resto do sistema: o cliente e o telefone já
        // vêm carregados com a tarefa, então quem tem só o número do WhatsApp
        // na mão acha a tarefa por ele. Antes olhava só o nome da tarefa e o
        // título da oportunidade.
        const leadTitle = leadTitleMap.get(task.lead_id) || '';
        const customer = (task as any).customer;
        const matches = fuzzyIncludesAny(
          [
            task.task_title,
            leadTitle,
            task.description,
            customer?.name,
            customer?.phone,
            customer?.celular,
            customer?.email,
          ],
          taskSearch,
        );
        if (!matches) return false;
      }
      if (taskAssigneeFilter.length > 0) {
        const ids: string[] = task._assignee_user_ids || [];
        if (!taskAssigneeFilter.some((id) => ids.includes(id))) return false;
      }
      return true;
    });
  }, [collapsedTasks, taskSearch, taskAssigneeFilter, leadTitleMap]);

  // Ordena por data, vencidas primeiro: atrasada (não concluída, data < hoje)
  // vem antes de futura/hoje; sem data fica por último.
  const sortedTasks = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const rank = (task: any) => {
      if (!task.scheduled_date) return 2;
      const isDone = task.status === 'concluida';
      return !isDone && task.scheduled_date < today ? 0 : 1;
    };
    return [...filteredTasks].sort((a: any, b: any) => {
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (!a.scheduled_date) return 1;
      if (!b.scheduled_date) return -1;
      return a.scheduled_date.localeCompare(b.scheduled_date);
    });
  }, [filteredTasks]);

  const taskAssigneeOptions: FilterCheckboxOption[] = users.map((u) => ({ value: u.user_id, label: u.full_name }));

  // visibleLeads recortado só pelo funil selecionado (sem os demais filtros).
  // Existe pra distinguir, no empty-state, "este funil não tem NENHUMA
  // oportunidade ainda" de "tem oportunidade, só não bate com o filtro" — se
  // comparasse com visibleLeads (todos os funis), abrir um funil vazio
  // enquanto outro funil tem leads mostraria a mensagem errada.
  // Onda 1 de Projetos (2026-10-17): fallback (selectedPipelineId nulo) usa
  // globalPipelineIds, não visibleLeads cru — mesma razão do fallback de
  // `stages` acima: nunca vazar lead de frente de projeto pro board de /crm.
  const pipelineLeads = useMemo(
    () =>
      visibleLeads.filter((lead) =>
        selectedPipelineId ? lead.pipeline_id === selectedPipelineId : globalPipelineIds.has(lead.pipeline_id),
      ),
    [visibleLeads, selectedPipelineId, globalPipelineIds],
  );

  // Apply filters — em cima de visibleLeads (já recortado por permissão),
  // nunca de `leads` cru, senão total/valor no topo mentiriam pra quem não
  // tem fn:manage_crm.
  const filteredLeads = useMemo(() => {
    return visibleLeads.filter(lead => {
      // Onda D — multi-pipeline: só oportunidades do funil selecionado no
      // topo. leads.pipeline_id é mantido por trigger a partir do stage_id
      // (nunca escrito pelo client) — ver migration 20260918100000.
      // Onda 1 de Projetos (2026-10-17): sem funil selecionado, cai no
      // conjunto de funis COMERCIAIS (globalPipelineIds), nunca em "todos" —
      // mesmo risco do fallback de `stages`/`pipelineLeads` acima.
      if (selectedPipelineId) {
        if (lead.pipeline_id !== selectedPipelineId) return false;
      } else if (!globalPipelineIds.has(lead.pipeline_id)) {
        return false;
      }
      if (filters.search) {
        // Busca pelo título da oportunidade OU por qualquer dado de contato do
        // cliente — telefone/celular são o que o vendedor tem na mão quando só
        // conhece o número do WhatsApp.
        const matches = fuzzyIncludesAny(
          [
            lead.title,
            lead.customers?.name,
            lead.customers?.phone,
            lead.customers?.celular,
            lead.customers?.email,
            lead.customers?.document,
          ],
          filters.search,
        );
        if (!matches) return false;
      }
      if (filters.source.length > 0 && !filters.source.includes(lead.source ?? '')) return false;
      if (filters.assignedTo.length > 0) {
        // Considera TODOS os responsáveis (principal + co-responsáveis), não só assigned_to.
        const leadAssigneeIds = lead.assignees?.length
          ? lead.assignees.map((a) => a.user_id)
          : lead.assigned_to
            ? [lead.assigned_to]
            : [];
        const matchesUnassigned =
          filters.assignedTo.includes(UNASSIGNED_FILTER_VALUE) && leadAssigneeIds.length === 0;
        const matchesAssignee = filters.assignedTo.some(
          (id) => id !== UNASSIGNED_FILTER_VALUE && leadAssigneeIds.includes(id),
        );
        if (!matchesUnassigned && !matchesAssignee) return false;
      }
      if (filters.minValue && (lead.value || 0) < parseFloat(filters.minValue)) return false;
      if (filters.maxValue && (lead.value || 0) > parseFloat(filters.maxValue)) return false;
      return true;
    });
  }, [visibleLeads, filters, selectedPipelineId, globalPipelineIds]);

  // Group filtered leads by stage_id — assign leads without stage to the first stage
  const leadsByStage = useMemo(() => {
    const firstStageId = stages.length > 0 ? stages[0].id : null;
    return filteredLeads.reduce((acc, lead) => {
      const stageId = lead.stage_id || firstStageId || 'unassigned';
      if (!acc[stageId]) acc[stageId] = [];
      acc[stageId].push(lead);
      return acc;
    }, {} as Record<string, Lead[]>);
  }, [filteredLeads, stages]);

  // Calculate value by stage
  const valueByStage = useMemo(() => {
    return Object.entries(leadsByStage).reduce((acc, [stageId, stageLeads]) => {
      acc[stageId] = stageLeads.reduce((sum, lead) => sum + (lead.value || 0), 0);
      return acc;
    }, {} as Record<string, number>);
  }, [leadsByStage]);

  // Etapas exibidas no funil. Só a BUSCA digitada esconde etapa vazia: filtro de
  // origem/responsável sem busca mantém tudo, porque aí o usuário está
  // trabalhando o funil e precisa das colunas vazias como alvo de arraste.
  // Trocar a busca volta a esconder as etapas vazias: o "mostrar todas" vale
  // pra busca atual, não pra sempre.
  useEffect(() => {
    setShowEmptyStages(false);
  }, [filters.search]);

  const hidesEmptyStages = !!filters.search.trim() && !showEmptyStages;
  const visibleStages = useMemo(
    () =>
      hidesEmptyStages
        ? stages.filter((stage) => (leadsByStage[stage.id]?.length || 0) > 0)
        : stages,
    [hidesEmptyStages, stages, leadsByStage],
  );
  const hiddenStagesCount = stages.length - visibleStages.length;

  // Compute stats from filtered leads (not all leads)
  const filteredStats = useMemo(() => ({
    total: filteredLeads.length,
    totalValue: filteredLeads.reduce((sum, lead) => sum + (lead.value || 0), 0),
  }), [filteredLeads]);

  const activeFiltersCount =
    (filters.search ? 1 : 0) +
    (filters.source.length > 0 ? 1 : 0) +
    (filters.assignedTo.length > 0 ? 1 : 0) +
    (filters.minValue ? 1 : 0) +
    (filters.maxValue ? 1 : 0);

  const clearFilters = () => {
    setFilters({ search: '', source: [], assignedTo: [], minValue: '', maxValue: '' });
  };

  // Opções pros FilterCheckboxGroup.
  const sourceOptions: FilterCheckboxOption[] = LEAD_SOURCES.map((src) => ({
    value: src,
    label: src,
  }));
  const assignedToOptions: FilterCheckboxOption[] = [
    { value: UNASSIGNED_FILTER_VALUE, label: t.filterUnassigned },
    ...users.map((user) => ({ value: user.user_id, label: user.full_name })),
  ];

  // Rótulo do responsável (ou "Sem responsável") pro badge de filtro ativo.
  const getAssignedToLabel = (id: string) =>
    id === UNASSIGNED_FILTER_VALUE
      ? t.filterUnassigned
      : users.find((u) => u.user_id === id)?.full_name || 'N/A';

  const formatCurrency = (value: number) => formatMoney(value, currency, locale);

  const handleEdit = (lead: Lead) => {
    setEditingLead(lead);
    setDialogOpen(true);
  };

  const handleDialogClose = (open: boolean) => {
    setDialogOpen(open);
    if (!open) setEditingLead(null);
  };

  /**
   * Aba em que o modal de detalhe abre. Clicar numa tarefa na aba Tarefas tem
   * que cair em "tarefas" — abrir em "detalhes" obrigava a clicar de novo pra
   * ver justamente a tarefa que a pessoa acabou de clicar.
   */
  const [detailInitialTab, setDetailInitialTab] = useState<'detalhes' | 'tarefas' | 'historico'>('detalhes');

  const handleLeadClick = (lead: Lead) => {
    setDetailLeadId(lead.id);
    setDetailInitialTab('detalhes');
    setDetailOpen(true);
  };

  const handleDragStart = (e: React.DragEvent, lead: Lead) => {
    e.dataTransfer.setData('leadId', lead.id);
    e.dataTransfer.setData('leadTitle', lead.title);
    e.dataTransfer.effectAllowed = 'move';
  };

  // Arrastar coluna do funil (cabeçalho do estágio) para reordenar — mesmo
  // mecanismo nativo de drag-and-drop usado pra mover cards entre colunas
  // (sem lib extra), só que a área "arrastável" fica restrita ao cabeçalho,
  // então segurar no card continua movendo o card e nunca a coluna.
  // Só habilitado fora do mobile: no board mobile o gesto de segurar e
  // arrastar colide com o scroll horizontal por toque, e o HTML5 drag nativo
  // não é confiável em touch mesmo — reordenar estágio ali fica pra tela de
  // "Gerenciar estágios" (StageManagerDialog), que já tem essa opção.
  const [draggedStageId, setDraggedStageId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);

  const handleStageDragStart = (e: React.DragEvent, stageId: string) => {
    e.stopPropagation();
    setDraggedStageId(stageId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('stageId', stageId);
  };

  const handleStageDragEnd = () => {
    setDraggedStageId(null);
    setDragOverStageId(null);
  };

  const handleColumnDragOver = (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedStageId && draggedStageId !== stageId) setDragOverStageId(stageId);
  };

  const handleColumnDrop = async (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    const draggedFromEvent = e.dataTransfer.getData('stageId');
    if (draggedFromEvent) {
      setDragOverStageId(null);
      setDraggedStageId(null);
      if (draggedFromEvent === stageId) return;
      const draggedIndex = stages.findIndex((s) => s.id === draggedFromEvent);
      const targetIndex = stages.findIndex((s) => s.id === stageId);
      if (draggedIndex === -1 || targetIndex === -1) return;
      const newOrder = [...stages];
      const [removed] = newOrder.splice(draggedIndex, 1);
      newOrder.splice(targetIndex, 0, removed);
      reorderStages.mutate(newOrder.map((s) => s.id));
      return;
    }
    // Não era arrasto de coluna — trata como drop de card (fluxo já existente).
    await handleDrop(e, stageId);
  };

  // Fonte única pra mudança de estágio — usada pelo drag-and-drop do kanban,
  // pelo menu de ações mobile e pelo select do modal de detalhe. Se o estágio
  // destino é de perda (is_lost), abre o LossReasonDialog em vez de gravar direto.
  // `fromModal` fecha o modal de detalhe antes de abrir o LossReasonDialog pra
  // evitar dois Dialogs Radix empilhados (histórico de bug de foco/pointer-events).
  // Se o destino é de ganho (is_won), grava e DEPOIS oferece lançar a receita.
  const requestStageChange = async (
    lead: Lead,
    stageId: string,
    opts?: { fromModal?: boolean },
  ) => {
    // Busca em `allStages`, não em `stages`: mover a oportunidade PRA OUTRO
    // FUNIL (select de funil do card) aterrissa numa etapa que não está no
    // funil aberto — procurar só no funil atual devolveria undefined e o
    // fluxo de perda/ganho seria pulado em silêncio.
    const targetStage = allStages.find(s => s.id === stageId);
    if (targetStage?.is_lost) {
      if (opts?.fromModal) setDetailOpen(false);
      setPendingLossDrop({ leadId: lead.id, stageId, leadTitle: lead.title });
      setLossDialogOpen(true);
      return;
    }
    await updateLead.mutateAsync({ id: lead.id, stage_id: stageId });

    // Mudou de FUNIL: a tela segue o card. Sem isso, a oportunidade some do
    // quadro no instante em que é movida e o usuário fica sem saber pra onde
    // ela foi. Vale pros dois caminhos que atravessam funil (o select de
    // funil do card e escolher uma etapa de outro funil no select de etapa).
    if (targetStage?.pipeline_id && targetStage.pipeline_id !== selectedPipelineId) {
      selectPipeline(targetStage.pipeline_id);
    }

    // Ganhou → oferece lançar a receita. É OFERTA, NUNCA BLOQUEIO: o estágio
    // acima já foi gravado, e `maybeOpen` é no-op silencioso quando o usuário
    // não pode lançar no Financeiro ou quando esta oportunidade já gerou
    // receita. Vale pros três gatilhos que passam por aqui (arrastar no kanban,
    // select do modal de detalhe e menu de ações do mobile).
    if (targetStage?.is_won) {
      await leadWonRevenue.maybeOpen(
        {
          leadId: lead.id,
          leadTitle: lead.title,
          customerId: lead.customer_id,
          customerName: lead.customers?.name ?? null,
          suggestedAmount: lead.value,
        },
        // Fecha o detalhe ANTES de a oferta abrir — dois Dialogs Radix
        // empilhados já deram bug de foco/pointer-events (mesmo cuidado do
        // LossReasonDialog logo acima).
        { beforeOpen: opts?.fromModal ? () => setDetailOpen(false) : undefined },
      );
    }
  };

  const handleDrop = async (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    const leadId = e.dataTransfer.getData('leadId');
    if (!leadId) return;
    const lead = visibleLeads.find(l => l.id === leadId);
    if (!lead) return;
    await requestStageChange(lead, stageId);
  };

  const handleLossConfirm = async (reason: string, details: string) => {
    if (!pendingLossDrop) return;
    // Acrescenta o motivo às observações existentes em vez de sobrescrever —
    // o usuário pode já ter escrito algo relevante no lead antes de marcá-lo como perdido.
    const currentLead = visibleLeads.find(l => l.id === pendingLossDrop.leadId);
    const reasonLine = `${t.lossNotePrefix} ${reason}${details ? `\n${details}` : ''}`;
    const existingNotes = currentLead?.notes?.trim();
    const notes = existingNotes ? `${existingNotes}\n\n${reasonLine}` : reasonLine;
    await updateLead.mutateAsync({
      id: pendingLossDrop.leadId,
      stage_id: pendingLossDrop.stageId,
      notes,
    });
    setLossDialogOpen(false);
    setPendingLossDrop(null);
  };

  // Mobile-only: ao mudar de stage via menu de ações no MobileListItem.
  const handleMoveToStage = async (lead: Lead, stageId: string) => {
    await requestStageChange(lead, stageId);
  };

  // Modal de detalhe: mudança de estágio via select. Fecha o modal antes de
  // abrir o LossReasonDialog quando o estágio destino é de perda.
  const handleModalStageChange = (lead: Lead, stageId: string) => {
    requestStageChange(lead, stageId, { fromModal: true });
  };

  // Map stage color to style - supports both legacy named colors and hex
  const getStageHeaderStyle = (color: string): { className?: string; style?: React.CSSProperties } => {
    const legacyMap: Record<string, string> = {
      muted: 'bg-muted-foreground',
      info: 'bg-info',
      warning: 'bg-warning',
      success: 'bg-success',
      destructive: 'bg-destructive',
      primary: 'bg-primary',
    };
    if (legacyMap[color]) return { className: legacyMap[color] };
    return { style: { backgroundColor: color } };
  };

  // Hex resolvido para usar nos chips do StatCarousel.
  const getStageHexFallback = (color: string): string => {
    const legacyMap: Record<string, string> = {
      muted: '#6b7280',
      info: '#0ea5e9',
      warning: '#f59e0b',
      success: '#22c55e',
      destructive: '#ef4444',
      primary: '#2563eb',
    };
    return legacyMap[color] || color || '#6b7280';
  };

  // Stat items pro StatCarousel: 1 chip por stage (count), com cor do stage.
  // Tap no chip filtra leads daquela stage (na view list só mostra essa stage).
  const statItems: StatCarouselItem[] = stages.map((stage) => ({
    key: stage.id,
    label: stage.name,
    count: leadsByStage[stage.id]?.length || 0,
    icon: <TrendingUp className="h-4 w-4" />,
    accentColor: getStageHexFallback(stage.color),
    active: stageFilter === stage.id,
    onClick: () => setStageFilter(stageFilter === stage.id ? null : stage.id),
  }));

  // Lista mobile final: aplica stageFilter por cima dos filtros.
  const mobileListLeads = useMemo(() => {
    if (!stageFilter) return filteredLeads;
    const firstStageId = stages.length > 0 ? stages[0].id : null;
    return filteredLeads.filter((lead) => (lead.stage_id || firstStageId) === stageFilter);
  }, [filteredLeads, stageFilter, stages]);

  // Conteúdo do FilterSheet (mobile) — origem, vendedor, faixa de valor, view toggle.
  const filterSheetContent = (
    <div className="space-y-4">
      <FilterCheckboxGroup
        label={t.filterOrigin}
        options={sourceOptions}
        selected={filters.source}
        onChange={(next) => setFilters((prev) => ({ ...prev, source: next }))}
        emptyLabel={t.filterOriginAll}
      />

      <FilterCheckboxGroup
        label={t.filterSalesperson}
        options={assignedToOptions}
        selected={filters.assignedTo}
        onChange={(next) => setFilters((prev) => ({ ...prev, assignedTo: next }))}
        emptyLabel={t.filterSalespersonAll}
      />

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{t.filterMinValue}</label>
          <Input
            type="number"
            placeholder={t.filterMinPlaceholder}
            value={filters.minValue}
            onChange={(e) => setFilters(prev => ({ ...prev, minValue: e.target.value }))}
            onPaste={(e) => handleMoneyFilterPaste(e, (v) => setFilters(prev => ({ ...prev, minValue: v })))}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{t.filterMaxValue}</label>
          <Input
            type="number"
            placeholder={t.filterMaxPlaceholder}
            value={filters.maxValue}
            onChange={(e) => setFilters(prev => ({ ...prev, maxValue: e.target.value }))}
            onPaste={(e) => handleMoneyFilterPaste(e, (v) => setFilters(prev => ({ ...prev, maxValue: v })))}
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{t.filterView}</label>
        <div className="flex rounded-lg border overflow-hidden w-fit">
          <button
            className={cn(
              'flex items-center gap-2 px-3 py-2 text-sm transition-colors',
              viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
            )}
            onClick={() => setViewMode('list')}
            type="button"
          >
            <LayoutList className="h-4 w-4" /> {t.viewList}
          </button>
          <button
            className={cn(
              'flex items-center gap-2 px-3 py-2 text-sm transition-colors',
              viewMode === 'kanban' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
            )}
            onClick={() => setViewMode('kanban')}
            type="button"
          >
            <LayoutGrid className="h-4 w-4" /> {t.viewKanban}
          </button>
        </div>
      </div>

      <div className="pt-2 border-t space-y-2">
        <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{t.filterConfig}</label>
        <Button variant="outline" className="w-full justify-start gap-2" type="button" onClick={() => {
          setCrmSettingsPipelineId(selectedPipelineId);
          setCrmSettingsOpen(true);
        }}>
          <Settings2 className="h-4 w-4" />
          {t.crmSettings}
        </Button>
      </div>
    </div>
  );

  // Resumo (chip mobile): primeira stage "won" e primeira stage neutra
  const pipelineMenuActions = (pipeline: CrmPipeline): RowAction[] => [
    {
      label: t.crmSettings,
      icon: Settings2,
      onClick: () => {
        setCrmSettingsPipelineId(pipeline.id);
        setCrmSettingsSection('pipelines');
        setCrmSettingsOpen(true);
      },
    },
  ];

  const pipelineTabs = pipelines.length > 0 && (
    <PipelineTabsBar
      pipelines={pipelines}
      selectedId={selectedPipelineId}
      onSelect={selectPipeline}
      onCreate={() => {
        setCrmSettingsPipelineId(selectedPipelineId);
        setCrmSettingsSection('pipelines');
        setCrmSettingsOpen(true);
      }}
      menuActions={pipelineMenuActions}
      mobile={isMobile}
      configureLabel={t.pipelineTabs.configure}
      createLabel={t.pipelineTabs.create}
      listLabel={t.pipelineSelectorLabel}
      hideSelected
    />
  );

  const wonStage = stages.find(s => s.is_won);
  const neutralStage = stages.find(s => !s.is_won && !s.is_lost);
  // Card 2 do funil sem valores: contagem de cards em etapas que não são
  // nem ganho nem perda — "o que ainda está rolando" sem falar de dinheiro.
  const inProgressCount = stages.reduce((sum, stage) => {
    if (stage.is_won || stage.is_lost) return sum;
    return sum + (leadsByStage[stage.id]?.length || 0);
  }, 0);

  // Resumo (header mobile) — total e valor total (ou contagem, em funil sem
  // valores) como dois chips de destaque.
  const summaryRow = (
    <div className="grid grid-cols-2 gap-2">
      {/* Mesma trava do card desktop: `text-primary-foreground`, não `text-white`. */}
      <div className="rounded-2xl border bg-primary text-primary-foreground p-3 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-primary-foreground/70">{t.totalInPipeline}</p>
          {isLoading ? (
            <Skeleton className="h-7 w-12 mt-1 bg-primary-foreground/20" />
          ) : (
            <p className="text-2xl font-bold leading-none mt-1">{filteredStats.total}</p>
          )}
        </div>
        <Target className="h-5 w-5 opacity-80 shrink-0" />
      </div>
      <div className="rounded-2xl border bg-success text-white p-3 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-white/70">{tracksValue ? t.totalValue : t.inProgress}</p>
          {isLoading ? (
            <Skeleton className="h-7 w-20 mt-1 bg-white/20" />
          ) : (
            <p className="text-lg font-bold leading-tight mt-1 truncate">
              {tracksValue ? formatCurrency(filteredStats.totalValue) : inProgressCount}
            </p>
          )}
        </div>
        {tracksValue ? (
          <DollarSign className="h-5 w-5 opacity-80 shrink-0" />
        ) : (
          <CircleDashed className="h-5 w-5 opacity-80 shrink-0" />
        )}
      </div>
    </div>
  );

  // ------------------------------------------------------------------
  // KANBAN — mesmo bloco usado em mobile e desktop.
  // No mobile, scroll horizontal preservado.
  // ------------------------------------------------------------------
  const kanbanBlock = (
    <div className="overflow-hidden">
      <div className="mb-3 flex min-w-0 items-center gap-3">
        <div className="min-w-0 max-w-[52%] shrink-0 sm:max-w-[34%]">
          <div className="flex min-w-0 items-center gap-2">
            <ListFilter className="h-5 w-5 shrink-0" />
            <h2 className="truncate text-base font-semibold sm:text-lg">
              {selectedPipeline?.name ?? t.pipeline}
            </h2>
          </div>
          <span
            className="mt-1 block h-0.5 w-full rounded-full"
            style={{ backgroundColor: selectedPipeline?.color ?? '#2563EB' }}
          />
        </div>
        <div className="min-w-0 flex-1">{pipelineTabs}</div>
        {isMobile && (
          <Button variant="outline" size="icon" onClick={() => {
            setCrmSettingsPipelineId(selectedPipelineId);
            setCrmSettingsOpen(true);
          }} title={t.crmSettings} aria-label={t.crmSettings}>
            <Settings2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      {filteredLeads.length !== pipelineLeads.length && (
        <Badge variant="outline" className="mb-3">
          {t.xOfY.replace('{filtered}', String(filteredLeads.length)).replace('{total}', String(pipelineLeads.length))}
        </Badge>
      )}

      {(isLoading || stagesLoading || pipelinesLoading) ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="min-w-[280px] flex-shrink-0">
              <Skeleton className="h-8 w-full mb-4" />
              <div className="space-y-3">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-28 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : stages.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <EmptyState
              icon={<Settings2 className="h-12 w-12" />}
              title={t.emptyStagesTitle}
              description={t.emptyStagesDesc}
              action={{
                label: seedDefaultStages.isPending ? t.creatingStages : t.startDefaultStages,
                onClick: () => {
                  if (seedDefaultStages.isPending) return;
                  seedDefaultStages.mutate(selectedPipelineId ?? undefined);
                },
              }}
            />
            <div className="flex justify-center">
              <StageManagerDialog
                pipelineId={selectedPipelineId ?? undefined}
                pipelineName={pipelines.length > 1 ? selectedPipeline?.name : undefined}
              >
                <Button variant="outline" size="sm" className="gap-2">
                  <Settings2 className="h-4 w-4" />
                  {t.customizeStages}
                </Button>
              </StageManagerDialog>
            </div>
          </CardContent>
        </Card>
      ) : visibleStages.length === 0 ? (
        /* Só cai aqui quando a BUSCA escondeu todas as etapas (ver
           `hidesEmptyStages`): não há coluna nenhuma pra desenhar. Funil COM
           etapas e SEM oportunidade NÃO entra aqui de propósito — era esse o
           bug do CEO ("criei estágios no segundo funil e as colunas não
           aparecem"): o quadro inteiro era trocado por este card sempre que
           `filteredLeads` estava vazio, e funil novo nasce vazio. Sem coluna,
           o usuário também ficava sem alvo pra arrastar card pra dentro. */
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <TrendingUp className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-medium">
              {pipelineLeads.length === 0 ? t.emptyOpportunities : t.emptySearch}
            </h3>
            <p className="text-muted-foreground max-w-sm">
              {pipelineLeads.length === 0 ? t.emptyOpportunitiesDesc : t.emptySearchDesc}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {/* Quadro vazio continua explicando o que fazer, agora SEM esconder
              as colunas: a orientação vira uma linha acima do funil. */}
          {filteredLeads.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {pipelineLeads.length === 0 ? t.emptyOpportunitiesDesc : t.emptySearchDesc}
            </p>
          )}
          {hiddenStagesCount > 0 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>
                {(hiddenStagesCount === 1 ? t.stages.hiddenEmptyOne : t.stages.hiddenEmptyMany).replace(
                  '{count}',
                  String(hiddenStagesCount),
                )}
              </span>
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() => setShowEmptyStages(true)}
              >
                {t.stages.showAllStages}
              </Button>
            </div>
          )}
          <div className="overflow-x-auto pb-4 -mx-1 px-1">
          <div className="flex items-stretch gap-3 sm:gap-4" style={{ minWidth: `${visibleStages.length * 280}px` }}>
            {visibleStages.map((stage) => (
              <div
                key={stage.id}
                className={cn(
                  'w-[260px] sm:w-[300px] flex-shrink-0 flex flex-col transition-opacity',
                  draggedStageId === stage.id && 'opacity-50',
                )}
                onDragOver={(e) => handleColumnDragOver(e, stage.id)}
                onDragLeave={() => setDragOverStageId((prev) => (prev === stage.id ? null : prev))}
                onDrop={(e) => handleColumnDrop(e, stage.id)}
              >
                <div
                  className={cn(
                    'rounded-t-lg p-3 text-white shrink-0',
                    !isMobile && !hidesEmptyStages && 'cursor-grab active:cursor-grabbing',
                    dragOverStageId === stage.id && 'ring-2 ring-inset ring-white',
                    getStageHeaderStyle(stage.color).className,
                  )}
                  style={getStageHeaderStyle(stage.color).style}
                  // Reordenar etapa fica desligado enquanto o funil esconde as
                  // vazias: arrastar aqui reordenaria uma lista PARCIAL e
                  // gravaria a ordem errada pra todo mundo.
                  draggable={!isMobile && !hidesEmptyStages}
                  onDragStart={(e) => handleStageDragStart(e, stage.id)}
                  onDragEnd={handleStageDragEnd}
                  title={!isMobile && !hidesEmptyStages ? t.stages.dragHint : undefined}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {!isMobile && !hidesEmptyStages && (
                        <GripVertical className="h-3.5 w-3.5 text-white/60 shrink-0" />
                      )}
                      {stage.icon && <IconPreview name={stage.icon} className="h-3.5 w-3.5 shrink-0" />}
                      <span className="font-semibold text-sm truncate">{stage.name}</span>
                    </div>
                    <span className="text-xs font-medium bg-white/20 px-2 py-0.5 rounded-full shrink-0">
                      {leadsByStage[stage.id]?.length || 0}
                    </span>
                  </div>
                  {/* Sempre renderizada (mesmo em R$ 0,00) — senão a coluna some essa
                      linha e o cabeçalho fica mais baixo que os vizinhos. Funil
                      sem valores não renderiza NENHUMA (todas as colunas ficam
                      sem a linha igualmente, então a altura continua uniforme),
                      e evita "R$ 0,00" repetido em todo o kanban. */}
                  {tracksValue && (
                    <p className="text-sm font-semibold mt-1.5 text-white/90">
                      {formatCurrency(valueByStage[stage.id] || 0)}
                    </p>
                  )}
                </div>

                {/* `[&_[data-radix-scroll-area-viewport]>div]:!block`: mesma trava do
                    funil do admin — o `display:table` do Radix cresce até o max-content
                    e um único card comprido corta a coluna inteira. */}
                <ScrollArea className="h-[450px] rounded-b-lg border border-t-0 bg-card [&_[data-radix-scroll-area-viewport]>div]:!block">
                  <div className="space-y-3 p-3">
                    {(leadsByStage[stage.id] || []).map((lead) => (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, lead)}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <LeadCard
                          lead={lead}
                          onClick={() => handleLeadClick(lead)}
                          showValue={tracksValue}
                        />
                      </div>
                    ))}
                    {(leadsByStage[stage.id]?.length || 0) === 0 && (
                      <EmptyState
                        size="compact"
                        icon={<TrendingUp className="h-10 w-10" />}
                        title={t.emptyStageTitle}
                      />
                    )}
                  </div>
                </ScrollArea>
              </div>
            ))}
          </div>
          </div>
        </div>
      )}
    </div>
  );

  // ------------------------------------------------------------------
  // LISTA MOBILE — uma linha por lead, ações no menu de 3 pontos
  // (mover para estágio, editar, excluir é fora de escopo).
  // ------------------------------------------------------------------
  const mobileListBlock = (
    <>
      {isLoading || stagesLoading || pipelinesLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-[72px] w-full" />
          ))}
        </div>
      ) : mobileListLeads.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="h-12 w-12" />}
          title={pipelineLeads.length === 0 ? t.emptyOpportunities : t.emptySearch}
          description={pipelineLeads.length === 0 ? t.emptyMobileLeadDesc : t.emptyMobileDesc}
        />
      ) : (
        <div className="rounded-xl border bg-card overflow-hidden">
          {mobileListLeads.map((lead) => {
            const currentStage = stages.find(s => s.id === lead.stage_id) || stages[0];
            const stageHex = currentStage ? getStageHexFallback(currentStage.color) : '#6b7280';

            // Ações: editar + mover para cada outra stage.
            const moveActions: ItemAction[] = stages
              .filter((s) => s.id !== currentStage?.id)
              .map((s) => ({
                key: `move-${s.id}`,
                label: t.moveTo.replace('{stage}', s.name),
                icon: (
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: getStageHexFallback(s.color) }}
                  />
                ),
                onClick: () => handleMoveToStage(lead, s.id),
              }));

            const itemActions: ItemAction[] = [
              {
                key: 'edit',
                label: t.detail.edit,
                icon: <Pencil className="h-4 w-4" />,
                variant: 'edit',
                onClick: () => handleEdit(lead),
              },
              ...moveActions,
            ];

            return (
              <MobileListItem
                key={lead.id}
                onClick={() => handleLeadClick(lead)}
                actions={itemActions}
                leading={
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: stageHex }}
                  >
                    <TrendingUp className="h-5 w-5" />
                  </div>
                }
                title={
                  <span className="truncate">{lead.title}</span>
                }
                subtitle={
                  <div className="flex items-center gap-2 flex-wrap">
                    {lead.customers?.name && (
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {lead.customers.name}
                      </span>
                    )}
                    {lead.value && lead.value > 0 ? (
                      <span className="inline-flex items-center gap-1 text-primary font-medium">
                        <DollarSign className="h-3 w-3" />
                        {formatCurrency(lead.value)}
                      </span>
                    ) : null}
                    {lead.expected_close_date && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(lead.expected_close_date), 'dd/MM', { locale: dfLocale })}
                      </span>
                    )}
                  </div>
                }
                trailing={
                  <Badge
                    variant="secondary"
                    className="text-[10px] px-2 py-0.5 whitespace-nowrap text-white border-0"
                    style={{ backgroundColor: stageHex }}
                  >
                    {currentStage?.name || '—'}
                  </Badge>
                }
              />
            );
          })}
        </div>
      )}
    </>
  );

  // ------------------------------------------------------------------
  // ABAS DE FUNIL — Onda D (multi-pipeline), redesenhadas a pedido do CEO:
  // o TÍTULO da tela passa a ser o nome do funil atual e as abas ficam na
  // mesma linha, à direita dele, com engrenagem por aba e "+" pra criar funil.
  // Toda a mecânica (abas quadradas no desktop, pills roláveis no mobile,
  // engrenagem sempre visível na aba ativa no toque) vive no PipelineTabsBar.
  //
  // Some na aba Tarefas de propósito: a lista de tarefas é transversal a
  // TODOS os funis (decisão registrada na Onda E2), então abas ali sugeririam
  // um recorte que não existe.
  // ------------------------------------------------------------------
  // Título da tela: o NOME do funil quando a empresa tem mais de um (é o que
  // o CEO pediu, e é o que diz "onde eu estou"). Com um funil só, o nome
  // apareceria duplicado no título E na única aba — aí o título continua
  // sendo "CRM", como sempre foi.
  const headerTitle = t.title;

  // Diálogos abertos pelo menu da engrenagem (e pelo "+"). Ficam aqui, fora
  // do PipelineTabsBar, porque também são acionados de outros pontos da tela.
  const pipelineDialogs = (
    <CrmSettingsDialog
      open={crmSettingsOpen}
      onOpenChange={setCrmSettingsOpen}
      initialSection={crmSettingsSection}
      pipelineId={crmSettingsPipelineId ?? selectedPipelineId ?? undefined}
      onPipelineCreated={selectPipeline}
    />
  );

  // ------------------------------------------------------------------
  // ALTERNÂNCIA FUNIL ↔ TAREFAS — Onda E2, terceira superfície da tela.
  // Mesmo padrão visual do seletor de funil acima (pills roláveis no mobile,
  // pills num flex que quebra linha no desktop) — não inventa mecanismo novo.
  // ------------------------------------------------------------------
  // Abas de TELA do CRM: mesma barra underline do resto do sistema, igual em
  // celular e computador (antes eram pills num flex só no desktop).
  const mainTabs = (
    <MobilePillTabs
      variant="underline"
      level="screen"
      className={isMobile ? undefined : 'mx-0'}
      tabs={[
        { value: 'funil', label: t.mainTabFunnel, icon: <ListFilter className="h-4 w-4 shrink-0" /> },
        { value: 'tarefas', label: t.mainTabTasks, icon: <ListChecks className="h-4 w-4 shrink-0" /> },
      ]}
      activeTab={pageTab}
      onTabChange={(v) => setPageTab(v as 'funil' | 'tarefas')}
    />
  );

  // ------------------------------------------------------------------
  // ABA TAREFAS — Onda E2. Lista (não kanban) das tarefas vinculadas a
  // oportunidades, com busca, filtro por responsável e ordenação por data
  // (vencidas primeiro). Mesmo bloco pra mobile e desktop.
  // ------------------------------------------------------------------
  // ── Ações da tarefa direto na linha (concluir / editar / excluir) ──────
  // Reusa EXATAMENTE o que a aba Tarefas do card da oportunidade já faz
  // (LeadDetailModal): toggle de status no mesmo `updateServiceOrder`, edição
  // no mesmo TaskFormDialog (é onde se reagenda a data) e exclusão só da
  // ocorrência. Nenhum fluxo novo.
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<any | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  const handleToggleTaskDone = async (task: any) => {
    const isDone = task.status === 'concluida';
    await updateServiceOrder.mutateAsync({ id: task.id, status: isDone ? 'pendente' : 'concluida' } as any);
  };

  const handleTaskStatusChange = async (task: CrmOpportunityTask, status: CrmTaskStatus) => {
    if (task.status === status) return;
    await updateServiceOrder.mutateAsync({ id: task.id, status });
  };

  const handleEditTask = (task: any) => {
    setEditingTask(task);
    setTaskFormOpen(true);
  };

  // confirm() nativo, igual ao card da oportunidade: um AlertDialog aqui
  // empilharia Radix por cima do modal de detalhe quando a linha for aberta.
  const handleDeleteTask = async (task: any) => {
    const message = task.recurrence_group_id
      ? `${t.detail.tasksDeleteConfirm}${t.detail.tasksDeleteSeriesNote}`
      : t.detail.tasksDeleteConfirm;
    if (confirm(message)) {
      await deleteServiceOrder.mutateAsync(task.id);
    }
  };

  const taskDialog = (
    <TaskFormDialog
      open={taskFormOpen}
      onOpenChange={(open) => {
        setTaskFormOpen(open);
        if (!open) setEditingTask(null);
      }}
      defaultLeadId={editingTask?.lead_id ?? undefined}
      task={editingTask}
      isLoading={savingTask}
      onSubmit={async (data: TaskFormData) => {
        setSavingTask(true);
        try {
          await submitTask(data, editingTask);
        } finally {
          setSavingTask(false);
        }
      }}
    />
  );

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const tasksBlock = (
    <div className="space-y-4">
      {isMobile ? (
        <MobileListToolbar
          searchValue={taskSearch}
          onSearchChange={setTaskSearch}
          searchPlaceholder={t.tasks.searchPlaceholder}
        >
          <FilterSheet
            triggerLabel="Filtros"
            activeCount={taskAssigneeFilter.length}
            onClear={() => setTaskAssigneeFilter([])}
            triggerClassName="h-10"
          >
            <FilterCheckboxGroup
              label={t.tasks.filterAssignee}
              options={taskAssigneeOptions}
              selected={taskAssigneeFilter}
              onChange={setTaskAssigneeFilter}
              emptyLabel={t.tasks.filterAssigneeAll}
            />
          </FilterSheet>
        </MobileListToolbar>
      ) : (
        <div>
          <SearchField
              containerClassName="flex-1"
              placeholder={t.tasks.searchPlaceholder}
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              actions={
                <FilterButton activeCount={taskAssigneeFilter.length} onClear={() => setTaskAssigneeFilter([])} embedded>
                  <FilterCheckboxGroup
                    label={t.tasks.filterAssignee}
                    options={taskAssigneeOptions}
                    selected={taskAssigneeFilter}
                    onChange={setTaskAssigneeFilter}
                    emptyLabel={t.tasks.filterAssigneeAll}
                  />
                </FilterButton>
              }
            />
        </div>
      )}

      <div className="flex w-full overflow-x-auto pb-1">
        <div className="inline-flex min-w-max overflow-hidden rounded-lg border bg-card">
          {([
            { value: 'list' as const, label: 'Lista', icon: LayoutList },
            { value: 'kanban' as const, label: 'Kanban', icon: LayoutGrid },
            { value: 'agenda' as const, label: 'Agenda', icon: CalendarDays },
          ]).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => selectTaskView(value)}
              aria-pressed={taskViewMode === value}
              className={cn(
                'inline-flex h-9 items-center justify-center gap-1.5 px-3 text-sm transition-colors',
                taskViewMode === value ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
              )}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-[72px] w-full" />
          ))}
        </div>
      ) : taskViewMode === 'kanban' ? (
        <CrmTaskKanbanBoard
          tasks={sortedTasks as CrmOpportunityTask[]}
          leadTitleMap={leadTitleMap}
          profileMap={profileMap}
          onOpen={(task) => {
            setDetailLeadId(task.lead_id);
            setDetailInitialTab('tarefas');
            setDetailOpen(true);
          }}
          onStatusChange={handleTaskStatusChange}
        />
      ) : taskViewMode === 'agenda' ? (
        <CrmTaskAgendaView
          tasks={sortedTasks as CrmOpportunityTask[]}
          leadTitleMap={leadTitleMap}
          profileMap={profileMap}
          onOpen={(task) => {
            setDetailLeadId(task.lead_id);
            setDetailInitialTab('tarefas');
            setDetailOpen(true);
          }}
          onStatusChange={handleTaskStatusChange}
        />
      ) : sortedTasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-12 w-12" />}
          title={collapsedTasks.length === 0 ? t.tasks.emptyTitle : t.tasks.emptySearch}
          description={collapsedTasks.length === 0 ? t.tasks.emptyDesc : t.tasks.emptySearchDesc}
        />
      ) : (
        <div className="rounded-xl border bg-card divide-y overflow-hidden">
          {sortedTasks.map((task: any) => {
            const isDone = task.status === 'concluida';
            const isOverdue = !isDone && !!task.scheduled_date && task.scheduled_date < todayStr;
            const assigneeIds: string[] = task._assignee_user_ids || [];
            return (
              /* A linha NÃO é mais um <button> só: ela tem ações próprias, e
                 botão dentro de botão é HTML inválido e já deu clique-fantasma
                 neste repo. Agora são irmãos: o círculo de concluir, a área
                 clicável que abre o card e o menu de ações. */
              <div
                key={task.id}
                className="w-full flex items-center gap-2 p-3 hover:bg-muted/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleToggleTaskDone(task)}
                  title={isDone ? t.detail.tasksMarkPending : t.detail.tasksMarkDone}
                  aria-label={isDone ? t.detail.tasksMarkPending : t.detail.tasksMarkDone}
                  data-task-toggle={task.id}
                  className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
                >
                  {isDone ? (
                    <CheckCircle2 className="h-5 w-5 text-success" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailLeadId(task.lead_id);
                    setDetailInitialTab('tarefas');
                    setDetailOpen(true);
                  }}
                  data-task-open={task.id}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className={cn('text-sm font-medium truncate', isDone && 'line-through text-muted-foreground')}>
                    {task.task_title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 min-w-0 truncate max-w-[220px]">
                      <TrendingUp className="h-3 w-3 shrink-0" />
                      <span className="truncate">{leadTitleMap.get(task.lead_id) || t.noStage}</span>
                    </span>
                    {/* Cliente e data na própria linha: antes a linha só dizia o
                        nome da tarefa e a oportunidade, e pra saber DE QUEM era
                        ou QUANDO vencia o usuário tinha que abrir o card. */}
                    {task.customer?.name && (
                      <span className="inline-flex items-center gap-1 min-w-0 truncate max-w-[180px]">
                        <User className="h-3 w-3 shrink-0" />
                        <span className="truncate">{task.customer.name}</span>
                      </span>
                    )}
                    {task.scheduled_date && (
                      <span className={cn('inline-flex items-center gap-1 shrink-0', isOverdue && 'text-destructive font-medium')}>
                        <Calendar className="h-3 w-3 shrink-0" />
                        {formatDate(task.scheduled_date, locale, timezone)}
                      </span>
                    )}
                    {task._isRecurring && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal shrink-0">
                        {t.tasks.recurringBadge}
                      </Badge>
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  {assigneeIds.length > 0 && (
                    <span className="hidden sm:inline-flex items-center -space-x-1.5">
                      {assigneeIds.slice(0, 3).map((uid) => {
                        const p = profileMap.get(uid);
                        return (
                          <Avatar key={uid} className="h-6 w-6 border border-background">
                            <AvatarImage src={p?.avatar_url || undefined} />
                            <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                              {p?.full_name?.charAt(0)?.toUpperCase() || '?'}
                            </AvatarFallback>
                          </Avatar>
                        );
                      })}
                    </span>
                  )}
                  <Badge
                    variant={isOverdue ? 'destructive' : isDone ? 'success' : 'muted'}
                    className="text-[10px] px-2 py-0.5 whitespace-nowrap"
                  >
                    {task.scheduled_date
                      ? format(new Date(`${task.scheduled_date}T12:00:00`), 'dd/MM', { locale: dfLocale })
                      : t.tasks.noDate}
                    {isOverdue ? ` · ${t.tasks.overdueBadge}` : ''}
                  </Badge>
                  <RowActionsMenu
                    actions={[
                      {
                        label: isDone ? t.detail.tasksMarkPending : t.detail.tasksMarkDone,
                        icon: isDone ? Circle : CheckCircle2,
                        onClick: () => handleToggleTaskDone(task),
                      },
                      {
                        label: t.detail.edit,
                        icon: Pencil,
                        variant: 'edit',
                        onClick: () => handleEditTask(task),
                      },
                      {
                        label: t.stages.deleteLabel,
                        icon: Trash2,
                        variant: 'delete',
                        onClick: () => handleDeleteTask(task),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ------------------------------------------------------------------
  // RENDER
  // ------------------------------------------------------------------
  if (isMobile) {
    return (
      <div className="space-y-4 pb-24 min-w-0">
        <MobilePageHeader
          title={headerTitle}
          subtitle={t.subtitleMobile}
          icon={ListFilter}
        />

        {mainTabs}

        {pageTab === 'tarefas' ? (
          tasksBlock
        ) : (
          <>
            {summaryRow}

            {/* Busca (1ª linha) + filtros/ações (2ª linha) — régua da toolbar
                mobile de listagem (CEO, 2026-10-01). */}
            <MobileListToolbar
              searchValue={filters.search}
              onSearchChange={(v) => setFilters(prev => ({ ...prev, search: v }))}
              searchPlaceholder={t.searchPlaceholderMobile}
            >
              <FilterSheet
                triggerLabel="Filtros"
                activeCount={activeFiltersCount + (viewMode === 'list' ? 0 : 0)}
                onClear={clearFilters}
                triggerClassName="h-10"
              >
                {filterSheetContent}
              </FilterSheet>
              <Button variant="outline" size="sm" className="h-10 shrink-0 gap-2" onClick={() => { setCrmSettingsSection('forms'); setCrmSettingsOpen(true); }} aria-label={formText('Formulários')}><ClipboardList className="h-4 w-4" />{formText('Formulários')}</Button>
              <Button
                size="sm"
                className="h-10 shrink-0 gap-1.5 px-3"
                onClick={() => setDialogOpen(true)}
                aria-label={t.newOpportunity}
                title={t.newOpportunity}
              >
                <Plus className="h-4 w-4" />
                <span className="hidden min-[340px]:inline">{t.newOpportunityShort}</span>
              </Button>
            </MobileListToolbar>

            {/* StatCarousel — 1 chip por stage; tap filtra (apenas view lista). */}
            {stages.length > 0 && viewMode === 'list' && (
              <StatCarousel items={statItems} loading={isLoading || stagesLoading || pipelinesLoading} />
            )}

            {/* Indicador da stage filtrada (mobile lista) */}
            {viewMode === 'list' && stageFilter && (
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  {t.stageFilterLabel}: {stages.find(s => s.id === stageFilter)?.name}
                  <X className="h-3 w-3 cursor-pointer" onClick={() => setStageFilter(null)} />
                </Badge>
              </div>
            )}

            {/* Conteúdo */}
            {viewMode === 'list' ? mobileListBlock : kanbanBlock}
          </>
        )}

        {/* Dialogs */}
        <LeadFormDialog
          open={dialogOpen}
          onOpenChange={handleDialogClose}
          lead={editingLead}
          presetPipelineId={selectedPipelineId}
        />
        <LeadDetailModal
          open={detailOpen}
          onOpenChange={setDetailOpen}
          lead={detailLead}
          onEdit={(lead) => {
            setDetailOpen(false);
            handleEdit(lead);
          }}
          onStageChange={handleModalStageChange}
          initialTab={detailInitialTab}
        />
        <LossReasonDialog
          open={lossDialogOpen}
          onOpenChange={(open) => {
            setLossDialogOpen(open);
            if (!open) setPendingLossDrop(null);
          }}
          onConfirm={handleLossConfirm}
          leadTitle={pendingLossDrop?.leadTitle}
        />
        {/* Oferta de receita da oportunidade ganha (CRM → Financeiro).
            Fica fora do modal de detalhe de propósito: a oferta também
            nasce do arrastar no kanban e do menu de ações do mobile. */}
        <LeadWonRevenueDialog {...leadWonRevenue.dialogProps} />
        {pipelineDialogs}
        {taskDialog}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // DESKTOP — layout original 100% preservado.
  // ------------------------------------------------------------------
  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        title={headerTitle}
        subtitle={t.subtitle}
        icon={ListFilter}
        actions={
          <Button variant="outline" size="sm" className="gap-2" onClick={() => {
            setCrmSettingsPipelineId(selectedPipelineId);
            setCrmSettingsOpen(true);
          }}>
            <Settings2 className="h-4 w-4" />
            {t.crmSettings}
          </Button>
        }
      />

      {mainTabs}

      {pageTab === 'tarefas' ? (
        tasksBlock
      ) : (
      <>
      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {/* `text-primary-foreground`, nunca `text-white` cravado: no tema escuro
            `--primary` é 88% de luminosidade e o branco sobre ele fica ilegível
            (provado no navegador em 2026-10-17). Os cards success/info/warning
            abaixo seguem com branco porque são cores saturadas nos dois temas. */}
        <Card className="border-0 bg-primary text-primary-foreground">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col items-center text-center gap-2 sm:flex-row sm:justify-between sm:text-left">
              <div className="min-w-0 w-full">
                <p className="text-sm text-primary-foreground/70">{t.totalInPipeline}</p>
                {isLoading ? <Skeleton className="h-8 w-12 mt-1 bg-primary-foreground/20" /> : <p className="text-2xl sm:text-3xl font-bold">{filteredStats.total}</p>}
              </div>
              <div className="rounded-full bg-primary-foreground/20 p-3 shrink-0 hidden sm:flex"><Target className="h-6 w-6" /></div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 bg-success text-white">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col items-center text-center gap-2 sm:flex-row sm:justify-between sm:text-left">
              <div className="min-w-0 w-full">
                <p className="text-sm text-white/70">{tracksValue ? t.totalValue : t.inProgress}</p>
                {isLoading ? (
                  <Skeleton className="h-8 w-24 mt-1 bg-white/20" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold truncate">
                    {tracksValue ? formatCurrency(filteredStats.totalValue) : inProgressCount}
                  </p>
                )}
              </div>
              <div className="rounded-full bg-white/20 p-3 shrink-0 hidden sm:flex">
                {tracksValue ? <DollarSign className="h-6 w-6" /> : <CircleDashed className="h-6 w-6" />}
              </div>
            </div>
          </CardContent>
        </Card>

        {wonStage && (
          <Card key={wonStage.id} className="border-0 bg-info text-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col items-center text-center gap-2 sm:flex-row sm:justify-between sm:text-left">
                <div className="min-w-0 w-full">
                  <p className="text-sm text-white/70 truncate">{wonStage.name}</p>
                  {isLoading ? (
                    <Skeleton className="h-8 w-24 mt-1 bg-white/20" />
                  ) : (
                    <p className="text-xl sm:text-2xl font-bold truncate">
                      {tracksValue ? formatCurrency(valueByStage[wonStage.id] || 0) : (leadsByStage[wonStage.id]?.length ?? 0)}
                    </p>
                  )}
                </div>
                <div className="rounded-full bg-white/20 p-3 shrink-0 hidden sm:flex"><TrendingUp className="h-6 w-6" /></div>
              </div>
            </CardContent>
          </Card>
        )}

        {neutralStage && (
          <Card key={neutralStage.id} className="border-0 bg-warning text-white">
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col items-center text-center gap-2 sm:flex-row sm:justify-between sm:text-left">
                <div className="min-w-0 w-full">
                  <p className="text-sm text-white/70 truncate">{neutralStage.name}</p>
                  {isLoading ? (
                    <Skeleton className="h-8 w-24 mt-1 bg-white/20" />
                  ) : (
                    <p className="text-xl sm:text-2xl font-bold truncate">
                      {tracksValue ? formatCurrency(valueByStage[neutralStage.id] || 0) : (leadsByStage[neutralStage.id]?.length ?? 0)}
                    </p>
                  )}
                </div>
                <div className="rounded-full bg-white/20 p-3 shrink-0 hidden sm:flex">
                  {tracksValue ? <Users className="h-6 w-6" /> : <Layers className="h-6 w-6" />}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchField
            containerClassName="flex-1"
            placeholder={t.searchPlaceholder}
            value={filters.search}
            onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
            actions={
              <FilterButton
                activeCount={activeFiltersCount}
                onClear={clearFilters}
                embedded
              >
                <FilterCheckboxGroup
                  label={t.filterOrigin}
                  options={sourceOptions}
                  selected={filters.source}
                  onChange={(next) => setFilters((prev) => ({ ...prev, source: next }))}
                  emptyLabel={t.filterOriginAll}
                />

                <FilterCheckboxGroup
                  label={t.filterSalesperson}
                  options={assignedToOptions}
                  selected={filters.assignedTo}
                  onChange={(next) => setFilters((prev) => ({ ...prev, assignedTo: next }))}
                  emptyLabel={t.filterSalespersonAll}
                />

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <Label>{t.filterMinValue}</Label>
                    <Input
                      type="number"
                      placeholder={t.filterMinPlaceholder}
                      value={filters.minValue}
                      onChange={(e) => setFilters(prev => ({ ...prev, minValue: e.target.value }))}
                      onPaste={(e) => handleMoneyFilterPaste(e, (v) => setFilters(prev => ({ ...prev, minValue: v })))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t.filterMaxValue}</Label>
                    <Input
                      type="number"
                      placeholder={t.filterMaxPlaceholder}
                      value={filters.maxValue}
                      onChange={(e) => setFilters(prev => ({ ...prev, maxValue: e.target.value }))}
                      onPaste={(e) => handleMoneyFilterPaste(e, (v) => setFilters(prev => ({ ...prev, maxValue: v })))}
                    />
                  </div>
                </div>
              </FilterButton>
            }
          />
        <Button variant="outline" className="gap-2" onClick={() => { setCrmSettingsSection('forms'); setCrmSettingsOpen(true); }}><ClipboardList className="h-4 w-4" />{formText('Formulários')}</Button>
        <Button onClick={() => setDialogOpen(true)} className="shrink-0 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground">
          <Plus className="h-4 w-4" />
          {t.newOpportunity}
        </Button>
      </div>

      {/* Active Filters Display */}
      {activeFiltersCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {filters.source.length > 0 && (
            <Badge className="gap-1 bg-foreground text-background">
              {t.badgeOrigin}:{' '}
              {filters.source.length === 1
                ? filters.source[0]
                : t.badgeSelected_other.replace('{count}', String(filters.source.length))}
              <X className="h-3 w-3 cursor-pointer" onClick={() => setFilters(prev => ({ ...prev, source: [] }))} />
            </Badge>
          )}
          {filters.assignedTo.length > 0 && (
            <Badge className="gap-1 bg-foreground text-background">
              {t.badgeSalesperson}:{' '}
              {filters.assignedTo.length === 1
                ? getAssignedToLabel(filters.assignedTo[0])
                : t.badgeSelectedM_other.replace('{count}', String(filters.assignedTo.length))}
              <X className="h-3 w-3 cursor-pointer" onClick={() => setFilters(prev => ({ ...prev, assignedTo: [] }))} />
            </Badge>
          )}
          {filters.minValue && (
            <Badge className="gap-1 bg-foreground text-background">
              {t.badgeMin}: {formatCurrency(parseFloat(filters.minValue))}
              <X className="h-3 w-3 cursor-pointer" onClick={() => setFilters(prev => ({ ...prev, minValue: '' }))} />
            </Badge>
          )}
          {filters.maxValue && (
            <Badge className="gap-1 bg-foreground text-background">
              {t.badgeMax}: {formatCurrency(parseFloat(filters.maxValue))}
              <X className="h-3 w-3 cursor-pointer" onClick={() => setFilters(prev => ({ ...prev, maxValue: '' }))} />
            </Badge>
          )}
        </div>
      )}

      {kanbanBlock}
      </>
      )}

      <LeadFormDialog
        open={dialogOpen}
        onOpenChange={handleDialogClose}
        lead={editingLead}
        presetPipelineId={selectedPipelineId}
      />
      <LeadDetailModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        lead={detailLead}
        onEdit={(lead) => {
          setDetailOpen(false);
          handleEdit(lead);
        }}
        onStageChange={handleModalStageChange}
        initialTab={detailInitialTab}
      />
      <LossReasonDialog
        open={lossDialogOpen}
        onOpenChange={(open) => {
          setLossDialogOpen(open);
          if (!open) setPendingLossDrop(null);
        }}
        onConfirm={handleLossConfirm}
        leadTitle={pendingLossDrop?.leadTitle}
      />
      {/* Oferta de receita da oportunidade ganha (CRM → Financeiro).
          Fica fora do modal de detalhe de propósito: a oferta também
          nasce do arrastar no kanban e do menu de ações do mobile. */}
      <LeadWonRevenueDialog {...leadWonRevenue.dialogProps} />
      {pipelineDialogs}
      {taskDialog}
    </div>
  );
}
