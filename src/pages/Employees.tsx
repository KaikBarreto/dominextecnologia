import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { fuzzyIncludes, cn } from '@/lib/utils';
import { extractShortCode, isUuid, buildEmployeeProfilePath, buildOrgChartPath, buildProcessPath } from '@/utils/prettyLinks';
import { resolveAppSlug } from '@/lib/i18n/appRouteSlugs';
import { useOrgCharts } from '@/hooks/useOrgCharts';
import { useProcesses } from '@/hooks/useProcesses';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatMoney } from '@/lib/format';
import { todayInTz } from '@/lib/timezone';
import {
  Users, Plus, Search, Clock, UsersRound, UserRound, Briefcase,
  FileText, Banknote, Gift, AlertCircle, CreditCard, Pencil, Archive, Brain, Network, Workflow,
  Building2,
} from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmployeePhotoAvatar } from '@/components/employees/EmployeePhotoAvatar';
import { SettingsSidebarLayout, SettingsTab } from '@/components/SettingsSidebarLayout';
import { EmployeeCard } from '@/components/employees/EmployeeCard';
import { EmployeesPjListView, ContractVigenciaStatusBadge } from '@/components/employees/EmployeesPjListView';
import { useActiveEmployeeContractsMap } from '@/hooks/useEmployeeContracts';
import { ViewModeToggle } from '@/components/ui/ViewModeToggle';
import { MobileListToolbar } from '@/components/mobile/MobileListToolbar';
import { useViewMode } from '@/hooks/useViewMode';
import { getErrorMessage } from '@/utils/errorMessages';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { EmployeeFormDialog } from '@/components/employees/EmployeeFormDialog';
import { EmployeeMovementModal } from '@/components/employees/EmployeeMovementModal';
import { EmployeePaymentModal, PaymentPayload } from '@/components/employees/EmployeePaymentModal';
import { EmployeeExtract } from '@/components/employees/EmployeeExtract';
import { EmployeeDiscOverview } from '@/components/employees/EmployeeDiscOverview';
import { OrgChartTab } from '@/components/employees/orgchart/OrgChartTab';
import { ProcessesTab } from '@/components/employees/processes/ProcessesTab';
import { AdminTimePanel } from '@/components/time-tracking/AdminTimePanel';
import { TeamsPanel } from '@/components/teams/TeamsPanel';
import { useEmployees, Employee } from '@/hooks/useEmployees';
import { useEmployeeAccess, type EmployeeAccessRole } from '@/hooks/useEmployeeAccess';
import { useEmployeeMovements } from '@/hooks/useEmployeeMovements';
import { useFinancialAccounts } from '@/hooks/useFinancialAccounts';
import { calculateEmployeeBalance, EmployeeMovement } from '@/utils/employeeCalculations';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { buildPointActivationLink, useCreateFaceEnrollmentLink } from '@/hooks/useFaceBiometrics';
import { useWhiteLabel } from '@/hooks/useWhiteLabel';
import { useIsMobile } from '@/hooks/use-mobile';
import { generateReceiptHTML } from '@/utils/receiptGenerator';
import { buildHoleriteData, generateHoleriteHtml, type HoleriteIdentity } from '@/utils/holeriteHtmlGenerator';
import { supabase } from '@/integrations/supabase/client';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { FABButton } from '@/components/mobile/FABButton';
import { MobileListItem, type ItemAction } from '@/components/mobile/MobileListItem';
import { EmptyState } from '@/components/mobile/EmptyState';
import type { CompanySettings } from '@/hooks/useCompanySettings';
import { ListDetailLayout, type ListDetailSortOption } from '@/components/ui/ListDetailLayout';
import { EmployeeListDetail } from '@/components/employees/EmployeeListDetail';
import { Skeleton } from '@/components/ui/skeleton';
import { useDataPagination } from '@/hooks/useDataPagination';
import { DataTablePagination } from '@/components/ui/DataTablePagination';

/** Endereço formatado da empresa (logradouro + ", " + número), como o receiptGenerator faz. */
function formatCompanyAddress(s: CompanySettings | null | undefined): string | undefined {
  if (!s?.address) return undefined;
  let a = s.address;
  if (s.address_number) a += `, ${s.address_number}`;
  return a;
}

/** Identidade do holerite a partir das configurações da empresa + funcionário. */
function buildHoleriteIdentity(
  s: CompanySettings | null | undefined,
  emp: { name: string; position?: string | null; matricula?: string | null; cbo?: string | null },
): HoleriteIdentity {
  return {
    company: {
      name: s?.name ?? '',
      cnpj: s?.show_cnpj_in_documents ? (s.document ?? undefined) : undefined,
      address: s?.show_address_in_documents ? formatCompanyAddress(s) : undefined,
    },
    employeeName: emp.name,
    position: emp.position ?? undefined,
    codigo: emp.matricula ?? undefined,
    cbo: emp.cbo ?? undefined,
  };
}

/**
 * O PostgREST rejeita o payload inteiro quando ele cita uma coluna que ainda
 * não está no schema cache (`PGRST204`). `accrual_amount` (valor de competência
 * da folha) é campo ACESSÓRIO: perder ele degrada só a DRE em Competência, mas
 * perder o pagamento de salário inteiro por causa dele seria inaceitável — a
 * folha é dinheiro de gente real. Estas duas funções fazem o write cair de
 * volta no payload sem o campo se a migration ainda não estiver naquele
 * ambiente.
 *
 * Pode ser removido depois que a migration de `accrual_amount` estiver aplicada
 * em todos os ambientes.
 */
function isMissingAccrualColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST204' || /accrual_amount/i.test(error.message ?? '');
}

async function insertTransactionTolerant(payload: Record<string, any>) {
  const { error } = await supabase.from('financial_transactions').insert(payload as any);
  if (error && 'accrual_amount' in payload && isMissingAccrualColumn(error)) {
    console.warn('[folha] accrual_amount ausente no schema — gravando sem o valor de competência.');
    const { accrual_amount: _drop, ...rest } = payload;
    return await supabase.from('financial_transactions').insert(rest as any);
  }
  return { error };
}

// Quitar a folha é a ação principal: RLS barrando o update não dá erro, só
// altera zero linhas. Zero linhas volta como erro (NoRowsAffectedError).
async function updateTransactionTolerant(id: string, payload: Record<string, any>): Promise<{ error: unknown }> {
  const counted = async (values: Record<string, any>) => {
    const result = await supabase.from('financial_transactions').update(values as any, { count: 'exact' }).eq('id', id);
    try {
      assertRowsAffected(result, 'update', 'Não foi possível quitar a folha pendente: você não tem permissão para alterar este lançamento ou ele já não existe. Confira o Financeiro.');
      return { error: null };
    } catch (error) {
      return { error };
    }
  };
  const first = await counted(payload);
  const firstError = first.error as { code?: string; message?: string } | null;
  if (firstError && 'accrual_amount' in payload && isMissingAccrualColumn(firstError)) {
    console.warn('[folha] accrual_amount ausente no schema — quitando sem o valor de competência.');
    const { accrual_amount: _drop, ...rest } = payload;
    return await counted(rest);
  }
  return first;
}

export default function Employees() {
  // Deep-links registrados como a MESMA tela Employees (ver App.tsx), todos com
  // o segmento `:param`:
  //  • `/funcionarios/perfil/<slug>-<code>`     → aba behavioral + detalhe do funcionário
  //  • `/funcionarios/organograma`              → aba organograma (LISTA)
  //  • `/funcionarios/organograma/<slug>-<code>`→ aba organograma + editor aberto
  //  • `/funcionarios/fluxogramas`             → aba fluxograma (LISTA)
  //  • `/funcionarios/fluxogramas/<slug>-<code>`→ aba fluxograma + editor aberto
  //  (o endereço antigo `/funcionarios/processos[...]` redireciona pra cá — App.tsx)
  // Como compartilham `:param`, distinguimos QUAL rota casou pela KEY
  // canônica do pathname (resolveAppSlug cobre os 4 idiomas + bookmarks pt-br).
  const { param: routeParam } = useParams<{ param?: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Sem passar locale: resolveAppSlug varre os 4 idiomas + pt-br, então casa a
  // rota corretamente em qualquer idioma (e bookmarks pt-br) sem depender do
  // contexto de locale ainda não lido aqui.
  const routeKey = useMemo(() => resolveAppSlug(pathname), [pathname]);

  // Param de cada família (só quando a rota daquela família casou).
  const profileParam = routeKey === 'employeeProfile' ? routeParam : undefined;
  const isOrgChartRoute = routeKey === 'orgChart' || routeKey === 'orgChartDetail';
  const orgChartParam = routeKey === 'orgChartDetail' ? routeParam : undefined;
  const isProcessRoute = routeKey === 'flowcharts' || routeKey === 'flowchartDetail';
  const processParam = routeKey === 'flowchartDetail' ? routeParam : undefined;

  const [activeTab, setActiveTab] = useState(
    profileParam
      ? 'behavioral'
      : isOrgChartRoute
        ? 'organogram'
        : isProcessRoute
          ? 'processes'
          : 'list',
  );
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('az');
  // Busca/ordenação da aba PJ/MEI são ISOLADAS da aba Funcionários (abas
  // diferentes, listas diferentes — misturar o estado confundiria o usuário
  // ao trocar de aba com um termo de busca ainda digitado).
  const [pjSearch, setPjSearch] = useState('');
  const [pjSort, setPjSort] = useState('az');
  // Modo de exibição da tab de funcionários: 'list' (default) ou 'grid' (cards).
  const [viewMode, setViewMode] = useViewMode('employees-view-mode');
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  // Se o funcionário foi criado, mas a criação do acesso falhou, o retry deve
  // atualizar o mesmo registro em vez de criar uma duplicata.
  const [pendingCreatedEmployeeId, setPendingCreatedEmployeeId] = useState<string | null>(null);
  const [movementType, setMovementType] = useState<'vale' | 'bonus' | 'falta'>('vale');
  const [movementEmployee, setMovementEmployee] = useState<Employee | null>(null);
  // Uma chave por abertura do modal. Se a resposta da criação do vale se perder
  // e o usuário tentar de novo, a RPC reconhece o mesmo pedido e devolve o par
  // já criado em vez de debitar a conta duas vezes.
  const valeIdempotencyKeyRef = useRef(crypto.randomUUID());
  const [paymentEmployee, setPaymentEmployee] = useState<Employee | null>(null);
  const [extractEmployee, setExtractEmployee] = useState<Employee | null>(null);
  const [receiptConfirmData, setReceiptConfirmData] = useState<{ employee: Employee; movement: any } | null>(null);
  const [employeeToArchive, setEmployeeToArchive] = useState<Employee | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);

  // `timezone` é o fuso da EMPRESA (company_settings.timezone), não o do
  // aparelho. Toda data de folha e de vale que vira `paid_date` sai dele: sem
  // isso, uma empresa em Cuiabá (UTC-4) pagando às 23h15 do dia 30 gravava 31,
  // porque em São Paulo já era o dia seguinte, e a despesa pulava de mês no
  // regime de Caixa da DRE.
  const { locale, currency, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.employees;

  const isMobile = useIsMobile();
  // `canManageEmployees` = permissão de RH (mesma régua do banco). Sem ela a
  // lista chega sem salário/CPF/PIX etc. (null) e a tela esconde tudo que
  // depende deles: saldo, vale/bônus/falta, pagamento, extrato, criar, editar
  // e arquivar.
  const { employees, isLoading, isError, refetch, createEmployee, updateEmployee, archiveEmployee, canManage: canManageEmployees } = useEmployees();
  const { createAccess } = useEmployeeAccess();
  const activeEmployees = useMemo(
    () => employees.filter((employee) => employee.is_active !== false),
    [employees],
  );
  // Contador do cabeçalho: decisão do CEO, não existe contador de PJ. Conta
  // só informal/CLT, sempre — independe da aba aberta (achado em QA: o
  // badge somava os PJ e divergia do que a aba Funcionários listava).
  const headerEmployeeCount = useMemo(
    () => activeEmployees.filter((employee) => employee.employment_regime !== 'pj').length,
    [activeEmployees],
  );

  // ── Deep-link do Perfil Comportamental ──────────────────────────────────────
  // Resolve o funcionário do `:param` da URL amigável. Prioriza o public_short_code
  // do fim do slug; com FALLBACK para UUID puro (retrocompat com links antigos).
  const resolvedProfileEmployeeId = useMemo(() => {
    if (!profileParam) return null;
    const code = extractShortCode(profileParam);
    if (code) {
      const byCode = employees.find((e) => e.public_short_code === code);
      if (byCode) return byCode.id;
    }
    // Retrocompat: link antigo com o UUID cru do funcionário.
    if (isUuid(profileParam) && employees.some((e) => e.id === profileParam)) {
      return profileParam;
    }
    return null;
  }, [profileParam, employees]);

  // Com um deep-link, força a aba behavioral (mesmo que o usuário estivesse noutra).
  useEffect(() => {
    if (profileParam) setActiveTab('behavioral');
  }, [profileParam]);

  // Se há `:param` mas os funcionários já carregaram e nada resolveu (código
  // inválido / funcionário inexistente), volta ao grid da aba behavioral.
  useEffect(() => {
    if (profileParam && !isLoading && !resolvedProfileEmployeeId) {
      navigate('/funcionarios', { replace: true });
    }
  }, [profileParam, isLoading, resolvedProfileEmployeeId, navigate]);

  // ── Deep-link do Organograma ────────────────────────────────────────────────
  // Resolve o organograma aberto a partir do `:param` (rota orgChartDetail).
  // Prioriza o public_short_code do fim do slug; FALLBACK para UUID puro.
  const { charts: orgCharts } = useOrgCharts();
  const resolvedOrgChartId = useMemo(() => {
    if (!orgChartParam) return null;
    const code = extractShortCode(orgChartParam);
    if (code) {
      const byCode = orgCharts.find((c) => c.public_short_code === code);
      if (byCode) return byCode.id;
    }
    // Retrocompat / fallback: link com o UUID cru do organograma.
    if (isUuid(orgChartParam) && orgCharts.some((c) => c.id === orgChartParam)) {
      return orgChartParam;
    }
    return null;
  }, [orgChartParam, orgCharts]);

  // Numa rota de organograma, força a aba organograma.
  useEffect(() => {
    if (isOrgChartRoute) setActiveTab('organogram');
  }, [isOrgChartRoute]);

  // Rota de detalhe com param que não resolveu (código inválido / inexistente):
  // cai na LISTA (aba organograma). Espera os organogramas carregarem.
  const orgChartsLoaded = orgCharts.length > 0 || !isOrgChartRoute;
  useEffect(() => {
    if (orgChartParam && orgChartsLoaded && !resolvedOrgChartId) {
      navigate('/funcionarios/organograma', { replace: true });
    }
  }, [orgChartParam, orgChartsLoaded, resolvedOrgChartId, navigate]);

  // Abre/fecha o editor de um organograma navegando (deep-link + histórico).
  const handleSelectOrgChart = useCallback(
    (id: string | null) => {
      if (!id) {
        navigate('/funcionarios/organograma');
        return;
      }
      const chart = orgCharts.find((c) => c.id === id);
      const code = chart?.public_short_code;
      navigate(code ? buildOrgChartPath(chart!.name, code) : `/funcionarios/organograma/${id}`);
    },
    [orgCharts, navigate],
  );

  // ── Deep-link do Fluxograma ────────────────────────────────────────────────
  // Espelha o organograma: resolve o processo aberto a partir do `:param`
  // (rota flowchartDetail). Prioriza o public_short_code do fim do slug; FALLBACK
  // para UUID puro.
  const { processes } = useProcesses();
  const resolvedProcessId = useMemo(() => {
    if (!processParam) return null;
    const code = extractShortCode(processParam);
    if (code) {
      const byCode = processes.find((p) => p.public_short_code === code);
      if (byCode) return byCode.id;
    }
    // Retrocompat / fallback: link com o UUID cru do processo.
    if (isUuid(processParam) && processes.some((p) => p.id === processParam)) {
      return processParam;
    }
    return null;
  }, [processParam, processes]);

  // Numa rota de processo, força a aba processos.
  useEffect(() => {
    if (isProcessRoute) setActiveTab('processes');
  }, [isProcessRoute]);

  // Rota de detalhe com param que não resolveu (código inválido / inexistente):
  // cai na LISTA (aba processos). Espera os processos carregarem.
  const processesLoaded = processes.length > 0 || !isProcessRoute;
  useEffect(() => {
    if (processParam && processesLoaded && !resolvedProcessId) {
      navigate('/funcionarios/fluxogramas', { replace: true });
    }
  }, [processParam, processesLoaded, resolvedProcessId, navigate]);

  // Abre/fecha o editor de um processo navegando (deep-link + histórico).
  const handleSelectProcess = useCallback(
    (id: string | null) => {
      if (!id) {
        navigate('/funcionarios/fluxogramas');
        return;
      }
      const process = processes.find((p) => p.id === id);
      const code = process?.public_short_code;
      navigate(code ? buildProcessPath(process!.name, code) : `/funcionarios/fluxogramas/${id}`);
    },
    [processes, navigate],
  );

  // Troca de aba: se sair da behavioral/organograma/processos estando numa URL
  // de deep-link, limpa a URL (mantém consistência entre aba visível e endereço).
  const handleTabChange = useCallback(
    (tab: string) => {
      setActiveTab(tab);
      if (profileParam && tab !== 'behavioral') navigate('/funcionarios');
      else if (isOrgChartRoute && tab !== 'organogram') navigate('/funcionarios');
      else if (isProcessRoute && tab !== 'processes') navigate('/funcionarios');
    },
    [profileParam, isOrgChartRoute, isProcessRoute, navigate],
  );

  // Navega para a URL amigável ao abrir um detalhe; para /funcionarios ao voltar.
  // Isso torna o detalhe compartilhável e faz voltar/avançar do browser funcionar.
  const handleSelectProfileEmployee = useCallback(
    (id: string | null) => {
      if (!id) {
        navigate('/funcionarios');
        return;
      }
      const emp = employees.find((e) => e.id === id);
      const code = emp?.public_short_code;
      navigate(code ? buildEmployeeProfilePath(emp!.name, code) : `/funcionarios/perfil/${id}`);
    },
    [employees, navigate],
  );
  const { accounts: allAccounts } = useFinancialAccounts();
  // Contas válidas pra vale: caixa/banco ativos. Cartão NÃO pode bancar vale —
  // vale sai de dinheiro real, não vira lançamento na fatura.
  const cashBankAccounts = useMemo(
    () => allAccounts.filter((a) => a.type !== 'cartao' && a.is_active),
    [allAccounts]
  );
  const { toast } = useToast();
  const { user, profile, isAdminOrGestor, hasPermission, hasPermissionRecord } = useAuth();
  const queryClient = useQueryClient();
  const { mutateAsync: createFaceEnrollmentLink } = useCreateFaceEnrollmentLink();
  const { settings: companySettings } = useCompanySettings();
  const { enabled: wlEnabled } = useWhiteLabel();

  const canManageTime = isAdminOrGestor() || (
    hasPermissionRecord
    && (hasPermission('fn:manage_timeclock') || hasPermission('fn:manage_employees'))
  );

  const tabs: SettingsTab[] = useMemo(() => {
    const base: SettingsTab[] = [
      { value: 'list', label: t.tabs.list, icon: UserRound },
      { value: 'pj', label: t.tabs.pj, icon: Building2 },
      { value: 'teams', label: t.tabs.teams, icon: UsersRound },
    ];
    if (canManageTime) {
      base.push({ value: 'timeclock', label: t.tabs.timeclock, icon: Clock });
    }
    base.push(
      { value: 'behavioral', label: t.tabs.behavioral, icon: Brain },
      { value: 'organogram', label: t.tabs.organogram, icon: Network },
      { value: 'processes', label: MESSAGES[locale].app.processes.tabLabel, icon: Workflow },
    );
    return base;
  }, [canManageTime, t, locale]);

  // Load movements for selected employee
  const activeEmployeeId = movementEmployee?.id || paymentEmployee?.id || extractEmployee?.id;
  const { movements, addMovement, createVale, deleteMovement } = useEmployeeMovements(activeEmployeeId);

  useEffect(() => {
    if (movementEmployee && movementType === 'vale') {
      valeIdempotencyKeyRef.current = crypto.randomUUID();
    }
  }, [movementEmployee, movementType]);

  // Fetch ALL movements for balance calculation on cards
  const {
    data: allMovements = [],
    isLoading: isMovementsLoading,
    isError: isMovementsError,
    refetch: refetchAllMovements,
  } = useQuery({
    queryKey: ['all-employee-movements'],
    // Saldo/vale/bônus só aparecem para RH; não há por que baixar os
    // movimentos (que carregam salário em payment_details) para os demais.
    enabled: canManageEmployees,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('employee_movements')
        .select('*')
        .order('movement_order', { ascending: false });
      if (error) throw error;
      return data as EmployeeMovement[];
    },
  });

  // Calculate balances for all employees using real movements
  const balanceMap = useMemo(() => {
    const map = new Map();
    const grouped = new Map<string, EmployeeMovement[]>();
    
    for (const m of allMovements) {
      if (!grouped.has(m.employee_id)) grouped.set(m.employee_id, []);
      grouped.get(m.employee_id)!.push(m);
    }
    
    employees.forEach(e => {
      const empMovements = grouped.get(e.id) || [];
      map.set(e.id, calculateEmployeeBalance(empMovements, e.salary ?? 0));
    });
    return map;
  }, [employees, allMovements]);

  // Active employee balance (with real movements)
  const activeBalance = useMemo(() => {
    if (!activeEmployeeId) return calculateEmployeeBalance([], 0);
    const emp = employees.find(e => e.id === activeEmployeeId);
    return calculateEmployeeBalance(movements, emp?.salary || 0);
  }, [activeEmployeeId, movements, employees]);

  // Aba Funcionários: só informal/CLT. PJ/MEI tem aba própria (abaixo) — o
  // CEO pediu explicitamente que a lista não misture os dois.
  const filtered = useMemo(() => {
    const result = activeEmployees.filter(e =>
      e.employment_regime !== 'pj' &&
      (fuzzyIncludes(e.name, search) || fuzzyIncludes(e.position, search))
    );
    switch (sort) {
      case 'az': result.sort((a, b) => a.name.localeCompare(b.name)); break;
      case 'newest': result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()); break;
      case 'oldest': result.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()); break;
    }
    return result;
  }, [activeEmployees, search, sort]);

  const employeePagination = useDataPagination(filtered, 10, 'employees-list');
  const selectedEmployee = useMemo(
    () => activeEmployees.find((employee) => employee.id === selectedEmployeeId && employee.employment_regime !== 'pj') ?? null,
    [activeEmployees, selectedEmployeeId],
  );
  const employeeCreatedAtById = useMemo(
    () => new Map(activeEmployees.map((employee) => [employee.id, new Date(employee.created_at).getTime()])),
    [activeEmployees],
  );
  const employeeListSortOptions = useMemo<ListDetailSortOption[]>(() => [
    {
      value: 'az',
      label: t.toolbar.sortAz,
      shortLabel: t.toolbar.sortAz,
      compare: (a, b) => a.title.localeCompare(b.title, locale, { sensitivity: 'base' }),
    },
    {
      value: 'newest',
      label: t.toolbar.sortNewest,
      shortLabel: t.toolbar.sortNewest,
      compare: (a, b) => (employeeCreatedAtById.get(b.id) ?? 0) - (employeeCreatedAtById.get(a.id) ?? 0),
    },
    {
      value: 'oldest',
      label: t.toolbar.sortOldest,
      shortLabel: t.toolbar.sortOldest,
      compare: (a, b) => (employeeCreatedAtById.get(a.id) ?? 0) - (employeeCreatedAtById.get(b.id) ?? 0),
    },
  ], [employeeCreatedAtById, locale, t.toolbar.sortAz, t.toolbar.sortNewest, t.toolbar.sortOldest]);

  // Aba PJ/MEI: só regime 'pj'. Busca por nome ou CNPJ (fuzzyIncludes já
  // normaliza acento/ordem — mesma régua única de busca do resto do app).
  const filteredPj = useMemo(() => {
    const result = activeEmployees.filter(e =>
      e.employment_regime === 'pj' &&
      (fuzzyIncludes(e.name, pjSearch) || fuzzyIncludes(e.pj_cnpj, pjSearch))
    );
    switch (pjSort) {
      case 'az': result.sort((a, b) => a.name.localeCompare(b.name)); break;
      case 'newest': result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()); break;
      case 'oldest': result.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()); break;
    }
    return result;
  }, [activeEmployees, pjSearch, pjSort]);

  const { activeContractsMap } = useActiveEmployeeContractsMap();

  // Gera (idempotente) o slug do ponto público e copia o link de entrada no ato.
  // `wasEnabled` = estado anterior; só notifica/copia quando o ponto ACABOU de
  // ser ativado (evita toast em toda edição de funcionário que já tinha link).
  const ensurePontoLink = useCallback(async (employeeId: string, wasEnabled: boolean) => {
    try {
      const { data: slug, error } = await supabase.rpc('generate_ponto_slug', { p_employee_id: employeeId });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      if (!wasEnabled && typeof slug === 'string' && slug) {
        const permanentLink = `${window.location.origin}/ponto/${slug}`;
        let link = permanentLink;
        let isActivationLink = false;

        const { data: faceStatus, error: faceStatusError } = await supabase.rpc(
          'get_employee_face_template_status',
          { p_employee_id: employeeId },
        );
        const enrolled = !faceStatusError && (faceStatus as { enrolled?: boolean } | null)?.enrolled === true;

        if (!enrolled) {
          try {
            const enrollment = await createFaceEnrollmentLink(employeeId);
            const activationLink = enrollment?.token
              ? buildPointActivationLink(enrollment.token)
              : null;
            if (activationLink) {
              link = activationLink;
              isActivationLink = true;
            }
          } catch {
            // O ponto não pode ficar indisponível se a ativação facial falhar.
            // O link permanente continua sendo o fallback seguro e funcional.
          }
        }

        try {
          await navigator.clipboard.writeText(link);
          toast({
            title: isActivationLink ? t.toasts.activationLinkCopied : t.toasts.linkCopied,
            description: link,
            duration: 10000,
          });
        } catch {
          toast({
            title: isActivationLink ? t.toasts.activationLinkGenerated : t.toasts.pontoLinkGenerated,
            description: link,
            duration: 10000,
          });
        }
      }
    } catch (err: any) {
      toast({ variant: 'destructive', title: t.toasts.pontoLinkError, description: getErrorMessage(err) });
    }
  }, [createFaceEnrollmentLink, queryClient, toast, t]);

  const handleCreateOrUpdate = async (data: Partial<Employee> & {
    _createAccess?: boolean;
    _password?: string;
    _accessRole?: EmployeeAccessRole;
    _accessPermissions?: string[];
    _accessPresetId?: string | null;
  }) => {
    const {
      _createAccess,
      _password,
      _accessRole = 'tecnico',
      _accessPermissions = [],
      _accessPresetId,
      ...employeeData
    } = data;
    // Durante a criação de acesso, somente a edge privilegiada escreve user_id.
    // Isso preserva um vínculo que tenha sido concluído no servidor caso a
    // resposta de rede se perca e o usuário clique em salvar novamente.
    const employeeWriteData = _createAccess
      ? Object.fromEntries(Object.entries(employeeData).filter(([key]) => key !== 'user_id')) as Partial<Employee>
      : employeeData;

    const pontoWasEnabled = editingEmployee?.ponto_enabled ?? false;
    let savedEmployee: Employee;

    try {
      if (editingEmployee) {
        savedEmployee = await updateEmployee.mutateAsync({ id: editingEmployee.id, ...employeeWriteData }) as Employee;
      } else if (pendingCreatedEmployeeId) {
        savedEmployee = await updateEmployee.mutateAsync({ id: pendingCreatedEmployeeId, ...employeeWriteData }) as Employee;
      } else {
        savedEmployee = await createEmployee.mutateAsync(employeeWriteData) as Employee;
        setPendingCreatedEmployeeId(savedEmployee.id);
      }

      if (_createAccess) {
        if (!employeeData.email || !_password) throw new Error('Informe e-mail e senha temporária para criar o acesso.');
        await createAccess.mutateAsync({
          employeeId: savedEmployee.id,
          email: employeeData.email,
          password: _password,
          fullName: employeeData.name || savedEmployee.name,
          phone: employeeData.phone,
          avatarUrl: employeeData.photo_url,
          role: _accessRole,
          permissions: _accessPermissions,
          presetId: _accessPresetId,
        });
        toast({
          title: t.toasts.accessCreated,
          description: t.toasts.accessCreatedDesc.replace('{email}', employeeData.email).replace('{password}', _password),
          duration: 15000,
        });
      }

      if (employeeData.ponto_enabled) await ensurePontoLink(savedEmployee.id, pontoWasEnabled);

      const linkedUserId = _createAccess ? null : (employeeData.user_id || editingEmployee?.user_id);
      if (linkedUserId && employeeData.photo_url) {
        await supabase.from('profiles').update({ avatar_url: employeeData.photo_url }).eq('user_id', linkedUserId);
      }

      setPendingCreatedEmployeeId(null);
      setFormOpen(false);
      setEditingEmployee(null);
    } catch (error) {
      const message = getErrorMessage(error);
      toast({
        variant: 'destructive',
        title: _createAccess ? 'Não foi possível concluir o acesso' : 'Não foi possível salvar o funcionário',
        description: message,
      });
      throw error;
    }
  };

  const registerFinancialTransaction = useCallback(async (input: {
    type: 'entrada' | 'saida';
    amount: number;
    description: string;
    notes?: string;
    accountId?: string;
    employeeId?: string;
    payrollKind?: 'salary' | 'vale' | 'bonus' | 'rescission';
    /** Bruto do ciclo (antes do abatimento de vales) — só folha preenche. */
    accrualAmount?: number;
    /** Centro de custo (obra/projeto/setor) escolhido na hora do pagamento. Sempre opcional. */
    costCenterId?: string | null;
    /**
     * `'Funcionários'` é o default (CLT/informal, inalterado). PJ/MEI manda o
     * NOME já resolvido pelo `EmployeePaymentModal`
     * (`resolveDefaultPjCategoryName`/`CategorySelectField`) — decisão do CEO:
     * pagamento de PJ não entra na folha, pra não inflar o custo de pessoal na
     * DRE. NUNCA um literal solto aqui: `financial_transactions.category` é
     * cópia de texto (não FK) e um nome que não existe em
     * `financial_categories` da empresa nasce órfão (sem cor/ícone, fora do
     * DRE — ver `src/lib/finance-system-categories.ts`).
     */
    category?: string;
  }) => {
    const today = todayInTz(timezone);
    try {
      const { getCurrentUserCompanyId } = await import('@/hooks/useUserCompany');
      const company_id = await getCurrentUserCompanyId();
      const { error } = await insertTransactionTolerant({
        transaction_type: input.type,
        amount: input.amount,
        description: input.description,
        category: input.category || 'Funcionários',
        transaction_date: today,
        paid_date: today,
        is_paid: true,
        notes: input.notes,
        account_id: input.accountId || null,
        created_by: user?.id,
        company_id,
        employee_id: input.employeeId ?? null,
        payroll_kind: input.payrollKind ?? null,
        cost_center_id: input.costCenterId ?? null,
        ...(typeof input.accrualAmount === 'number' ? { accrual_amount: input.accrualAmount } : {}),
      });

      if (error) {
        console.error('Erro ao registrar despesa de funcionário:', error);
        toast({
          variant: 'destructive',
          title: t.toasts.errorExpense,
          description: getErrorMessage(error),
        });
        throw error;
      }

      queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['account-balances'] });
    } catch (err: any) {
      // Toast já foi exibido no branch acima. Re-emite só se for erro inesperado.
      if (!err?.message?.startsWith('Erro ao')) {
        console.error('Falha inesperada ao registrar despesa:', err);
        toast({
          variant: 'destructive',
          title: t.toasts.errorExpense,
          description: getErrorMessage(err, 'Erro desconhecido. Tente novamente.'),
        });
      }
      throw err;
    }
  }, [queryClient, user?.id, toast, t, timezone]);

  const handleMovement = async (data: { amount: number; description?: string; subType?: string; accountId?: string; costCenterId?: string | null }) => {
    if (!movementEmployee) return;

    // If falta_banco, just record a non-financial movement
    const isBancoHoras = movementType === 'falta' && data.subType === 'banco';
    const effectiveType = isBancoHoras ? 'falta_banco' : movementType;

    const bal = activeBalance;
    let newBalance = bal.currentBalance;
    if (!isBancoHoras) {
      if (movementType === 'vale' || movementType === 'falta') newBalance -= data.amount;
      else newBalance += data.amount;
    }

    const emp = movementEmployee; // capture pra evitar stale closure após await

    // Vale é uma operação única de domínio: a RPC grava o movimento do RH e
    // a saída financeira na mesma transação. Bônus e falta continuam locais
    // ao funcionário; só viram caixa no pagamento da folha. Erros sobem para
    // o modal preservar payload e chave idempotente no retry.
    if (movementType === 'vale') {
      if (!data.accountId) return; // o modal já valida e exibe a mensagem
      await createVale.mutateAsync({
        employee_id: emp.id,
        account_id: data.accountId,
        amount: data.amount,
        description: data.description,
        cost_center_id: data.costCenterId,
        idempotency_key: valeIdempotencyKeyRef.current,
        transaction_date: todayInTz(timezone),
      });
    } else {
      await addMovement.mutateAsync({
        employee_id: emp.id,
        type: effectiveType,
        amount: data.amount,
        balance_after: isBancoHoras ? bal.currentBalance : newBalance,
        description: data.description,
        created_by: user?.id,
      });
    }
    setMovementEmployee(null);
  };

  const handlePayment = async (payload: PaymentPayload) => {
    if (!paymentEmployee) return;
    const emp = paymentEmployee; // capture reference to avoid stale closure
    const sal = emp.salary ?? 0;
    const subtotal = sal + activeBalance.totalBonus - activeBalance.totalFaltas;
    // `payload.amount` é o valor efetivamente pago (source of truth): no informal
    // == toPay de antes (subtotal - valeDiscount); no CLT == líquido do snapshot.
    const toPay = payload.amount;
    const remainingVales = activeBalance.totalVales - payload.valeDiscount;

    // Valor de COMPETÊNCIA do ciclo: o que o funcionário custou, ANTES de
    // abater o que ele já levou em vale. `toPay` é caixa (o que sai da conta
    // agora); somar de volta o vale descontado devolve o custo do ciclo.
    //   informal → salário + bônus − faltas
    //   CLT      → líquido do holerite antes do desconto de vales
    // Sem isso a folha paga entra na DRE em Competência pelo líquido e o custo
    // do mês some junto com o vale (que a DRE exclui em Competência, porque lá
    // ele não é fato gerador — é adiantamento).
    // ⚠️ Limite conhecido (NÃO é regressão, é o comportamento de hoje): no CLT
    // a competência fica no LÍQUIDO, não no bruto — INSS/IRRF/VT retidos não
    // têm lançamento próprio em lugar nenhum do sistema ainda.
    const accrualAmount = Number((toPay + payload.valeDiscount).toFixed(2));

    // Identidade congelada no momento do pagamento (empresa + funcionário).
    // Gravada junto ao payment_details para que o holerite CLT seja 100%
    // reproduzível ao ser reaberto pelo extrato, mesmo que cargo/CBO/matrícula
    // mudem depois.
    const identity = payload.mode === 'clt' ? buildHoleriteIdentity(companySettings, emp) : undefined;

    // PJ/MEI: mesma lógica, mas a identidade congelada é a do PRESTADOR
    // (razão social + CNPJ), pra reabrir o recibo de prestação de serviços
    // fielmente mesmo que a razão social/CNPJ mude depois.
    const competenciaStr = (() => {
      const d = todayInTz(timezone);
      return `${d.slice(5, 7)}/${d.slice(0, 4)}`;
    })();
    const pjIdentity = payload.mode === 'pj' ? {
      legalName: emp.pj_legal_name,
      cnpj: emp.pj_cnpj,
      invoiceNumber: payload.invoiceNumber ?? null,
      competencia: competenciaStr,
    } : undefined;

    const paymentDetails = {
      salary: sal,
      bonus: activeBalance.totalBonus,
      faltas: activeBalance.totalFaltas,
      subtotal,
      valeDiscount: payload.valeDiscount,
      remainingVales,
      amountPaid: toPay,
      accountId: payload.accountId,
      // Snapshot congelado do modo de pagamento — vive no MESMO payment_details
      // que hoje já vai pro movimento `ajuste` (é dali que o Extract lê).
      mode: payload.mode,
      holerite: payload.holeriteSnapshot ?? { mode: payload.mode === 'pj' ? 'pj' : 'informal' },
      // Identidade congelada: empresa + funcionário no momento do pagamento.
      // Permite reproduzir o holerite CLT fielmente via extrato.
      ...(identity ? { holeriteIdentity: identity } : {}),
      // Identidade congelada do prestador PJ/MEI (reaberta pelo extrato).
      ...(pjIdentity ? { pjProviderIdentity: pjIdentity } : {}),
    };

    // 1. Register payment movement
    addMovement.mutate({
      employee_id: emp.id,
      type: 'pagamento',
      amount: toPay,
      balance_after: 0,
      description: payload.description || (payload.mode === 'pj' ? 'Pagamento de serviço prestado' : 'Pagamento de salário'),
      payment_method: payload.accountId,
      created_by: user?.id,
    }, {
      onSuccess: async () => {
        try {
          // 2. Register adjustment to reset balance to salary
          const { error: ajusteError } = await supabase.from('employee_movements').insert({
            employee_id: emp.id,
            type: 'ajuste',
            amount: sal,
            balance_after: sal,
            description: 'Reset para salário base',
            payment_details: paymentDetails,
            created_by: user?.id,
          } as any);
          if (ajusteError) {
            console.error('Erro ao registrar ajuste:', ajusteError);
            toast({ variant: 'destructive', title: t.toasts.errorBalance, description: t.toasts.errorBalanceDesc });
          }

          // 3. Re-register remaining vales if partial discount
          if (remainingVales > 0) {
            const { error: valeError } = await supabase.from('employee_movements').insert({
              employee_id: emp.id,
              // Saldo carregado para o ciclo seguinte: não cria nova saída no
              // caixa, portanto é distinto de um vale financeiro.
              type: 'vale_residual',
              amount: remainingVales,
              balance_after: sal - remainingVales,
              description: 'Vales/Adiantamentos não descontados no pagamento',
              created_by: user?.id,
            } as any);
            if (valeError) {
              console.error('Erro ao relançar vales:', valeError);
              toast({ variant: 'destructive', title: t.toasts.errorRemainingAdvances });
            }
          }

          // 4. Quita uma folha pendente do funcionário (se existir) ou cria nova transação tipada
          const { data: pendingPayroll } = await supabase
            .from('financial_transactions')
            .select('id, amount')
            .eq('employee_id', emp.id)
            .eq('payroll_kind', 'salary')
            .eq('is_paid', false)
            .is('cancelled_at', null)
            .order('due_date', { ascending: true })
            .limit(1)
            .maybeSingle();

          if (pendingPayroll?.id) {
            // Atualiza a folha pendente em vez de criar nova linha (evita duplicar despesa)
            const today = todayInTz(timezone);
            // `amount` continua sendo o CAIXA (o que sai da conta) — é o que o
            // saldo bancário, o extrato e a DRE em Caixa leem. O bruto do ciclo
            // vai pra `accrual_amount`, que é o que a Competência lê.
            const { error: payErr } = await updateTransactionTolerant(pendingPayroll.id, {
              is_paid: true,
              paid_date: today,
              account_id: payload.accountId,
              amount: toPay,
              accrual_amount: accrualAmount,
              notes: payload.description,
              // A folha pendente nasce sem centro de custo (o cron que a gera
              // não tem de onde tirar); o usuário escolhe agora, na hora de pagar.
              cost_center_id: payload.costCenterId ?? null,
            });
            if (payErr) {
              console.error('Erro ao quitar folha pendente:', payErr);
              toast({ variant: 'destructive', title: t.toasts.errorPaymentFlow, description: getErrorMessage(payErr) });
            }
            queryClient.invalidateQueries({ queryKey: ['financial-transactions'] });
            queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
            queryClient.invalidateQueries({ queryKey: ['account-balances'] });
          } else {
            await registerFinancialTransaction({
              type: 'saida',
              amount: toPay,
              description: payload.mode === 'pj' ? `Pagamento de serviço, ${emp.name}` : `Pagamento de salário - ${emp.name}`,
              notes: payload.description,
              accountId: payload.accountId,
              employeeId: emp.id,
              // PJ/MEI não é folha: sem `payrollKind`, não entra nas métricas de
              // pendência de folha nem no agrupamento "salary" da DRE.
              payrollKind: payload.mode === 'pj' ? undefined : 'salary',
              // Caminho sem folha pendente: a linha já NASCE líquida, então sem
              // `accrual_amount` a Competência perderia o vale do ciclo.
              accrualAmount,
              costCenterId: payload.costCenterId,
              // PJ: nome já resolvido pelo modal (linha real de
              // `financial_categories`, nunca um literal inventado aqui). O
              // modal bloqueia o submit sem categoria escolhida — o fallback
              // pra 'Funcionários' é só defesa contra estado impossível, pra
              // o pagamento nunca travar por falta de categoria.
              category: payload.mode === 'pj' ? (payload.category || 'Funcionários') : 'Funcionários',
            });
          }
        } catch (err) {
          console.error('Erro no fluxo de pagamento:', err);
          toast({ variant: 'destructive', title: t.toasts.errorPaymentFlow, description: t.toasts.errorPaymentFlowDesc });
        }

        queryClient.invalidateQueries({ queryKey: ['employee-movements'] });
        queryClient.invalidateQueries({ queryKey: ['all-employee-movements'] });
        setPaymentEmployee(null);

        // CLT: abre o holerite (documento legal) diretamente a partir do snapshot.
        if (payload.mode === 'clt' && payload.holeriteSnapshot) {
          const html = generateHoleriteHtml(buildHoleriteData(payload.holeriteSnapshot, identity ?? buildHoleriteIdentity(companySettings, emp)));
          const blob = new Blob([html], { type: 'text/html' });
          const url = URL.createObjectURL(blob);
          const win = window.open(url, '_blank');
          if (win) {
            win.onload = () => URL.revokeObjectURL(url);
          } else {
            URL.revokeObjectURL(url);
            toast({
              title: t.toasts.paymentRegistered,
              description: t.toasts.popupBlockedDesc,
            });
          }
          return;
        }

        // Informal: mantém o fluxo atual do recibo simples (dialog de confirmação).
        setReceiptConfirmData({
          employee: emp,
          movement: {
            type: 'pagamento',
            amount: toPay,
            balance_after: 0,
            // Mesma expressão da linha 822 (o movimento gravado no banco) —
            // reabrir o recibo tinha esse texto chumbado, mentindo "salário"
            // num pagamento PJ que o banco já registrava certo (achado em QA).
            description: payload.description || (payload.mode === 'pj' ? 'Pagamento de serviço prestado' : 'Pagamento de salário'),
            payment_method: payload.accountId,
            payment_details: paymentDetails,
            created_at: new Date().toISOString(),
            id: '',
          },
        });
      },
    });
  };

  const handleUpdatePhoto = useCallback((empId: string, url: string) => {
    updateEmployee.mutate({ id: empId, photo_url: url });
  }, [updateEmployee]);

  const handleArchiveWithUser = useCallback(async (employee: Employee) => {
    try {
      // Arquiva primeiro: a RPC ainda enxerga user_id e consegue limpar equipes
      // e OS de forma transacional. A edge delete_user desvincula esse user_id.
      await archiveEmployee.mutateAsync(employee.id);
    } catch {
      // O hook ja exibe o erro. Sem arquivamento confirmado, nao apaga o usuario.
      return;
    }

    if (employee.user_id) {
      try {
        const response = await supabase.functions.invoke('manage-user', {
          body: { action: 'delete_user', user_id: employee.user_id },
        });
        if (response.error) throw new Error(response.error.message);
        const fnData = response.data;
        if (fnData?.error) throw new Error(fnData.error);
      } catch (err: any) {
        toast({ variant: 'destructive', title: t.toasts.errorDeleteUser, description: getErrorMessage(err) });
      }
    }
  }, [archiveEmployee, toast, t]);

  const fmtCurrency = (v: number) => formatMoney(v, currency, locale);

  // `employee_movements.payment_method` grava o accountId (uuid) — fica
  // assim pra sempre, é referência estável e mudar exigiria migration pro
  // histórico. O que muda é só a EXIBIÇÃO: resolve o nome aqui, no render do
  // recibo, com a MESMA régua de `EmployeeExtract.accountName` (conta
  // apagada ou id desconhecido cai no fallback "Conta bancária", nunca mostra
  // o uuid cru nem fica vazio). Mesmo hook de contas que a tela já carrega
  // (`useFinancialAccounts`) — nenhuma consulta nova ao Supabase.
  const accountName = (accountId?: string | null) => {
    if (!accountId) return '';
    const acc = allAccounts.find((a) => a.id === accountId);
    return acc?.name || t.extract.fallbacks.bankAccount;
  };

  const openNewEmployee = () => { setPendingCreatedEmployeeId(null); setEditingEmployee(null); setFormOpen(true); };
  const copyEmployeePontoLink = useCallback(async (employee: Employee) => {
    if (!employee.ponto_slug) return;
    const link = `${window.location.origin}/ponto/${employee.ponto_slug}`;
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: t.toasts.linkCopied, description: link });
    } catch {
      toast({ variant: 'destructive', title: t.toasts.linkCopyFailed, description: link });
    }
  }, [t, toast]);
  const isEmployeeListLoading = isLoading || isMovementsLoading;
  const isEmployeeListError = isError || isMovementsError;
  const retryEmployeeList = useCallback(() => {
    void Promise.all([refetch(), refetchAllMovements()]);
  }, [refetch, refetchAllMovements]);

  return (
    <div className={cn('space-y-6 min-w-0 w-full max-w-full overflow-x-hidden', isMobile && 'pb-24')}>
      <MobilePageHeader
        title={t.page.title}
        subtitle={t.page.subtitle}
        icon={Briefcase}
        actions={
          isMobile ? (
            <Badge variant="secondary" className="text-[10px]">{headerEmployeeCount}</Badge>
          ) : (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{headerEmployeeCount}</Badge>
              {activeTab === 'list' && (
                <>
                  <ViewModeToggle value={viewMode} onChange={setViewMode} showLabels />
                  {canManageEmployees && (
                    <Button onClick={openNewEmployee} className="gap-1.5">
                      <Plus className="h-4 w-4" /> {t.toolbar.newEmployee}
                    </Button>
                  )}
                </>
              )}
            </div>
          )
        }
      />

      <SettingsSidebarLayout variant="underline" tabs={tabs} activeTab={activeTab} onTabChange={handleTabChange}>
        {activeTab === 'list' ? (
          <div className="space-y-4">
            {!isMobile && viewMode === 'list' ? (
              <ListDetailLayout
                items={isEmployeeListLoading || isEmployeeListError ? [] : activeEmployees
                  .filter((employee) => employee.employment_regime !== 'pj')
                  .map((employee) => {
                    const balance = balanceMap.get(employee.id) || calculateEmployeeBalance([], employee.salary ?? 0);
                    return {
                      id: employee.id,
                      title: employee.name,
                      subtitle: [employee.position, employee.phone].filter(Boolean).join(' · ') || undefined,
                      searchText: [employee.cpf, employee.email, employee.address, employee.matricula, employee.cbo].filter(Boolean).join(' '),
                      leading: <EmployeePhotoAvatar name={employee.name} src={employee.photo_url} className="h-10 w-10" />,
                      trailing: canManageEmployees ? (
                        <Badge
                          variant={balance.currentBalance >= 0 ? 'success' : 'destructive'}
                          className="px-1.5 py-0 text-[10px] tabular-nums"
                        >
                          {fmtCurrency(balance.currentBalance)}
                        </Badge>
                      ) : undefined,
                    };
                  })}
                listTitle={t.listDetail.listTitle}
                storageKey="employees-list-detail"
                sortOptions={employeeListSortOptions}
                searchPlaceholder={t.toolbar.searchPlaceholder}
                emptyLabel={t.empty.noResults}
                selectedId={selectedEmployeeId ?? undefined}
                onSelect={setSelectedEmployeeId}
              >
                {isEmployeeListLoading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-52 w-full" />
                  </div>
                ) : isEmployeeListError ? (
                  <EmptyState
                    icon={<Users className="h-12 w-12 text-destructive" />}
                    title={t.listDetail.loadError}
                    description={MESSAGES[locale].app.common.genericError}
                    action={{ label: t.listDetail.retry, onClick: retryEmployeeList }}
                  />
                ) : selectedEmployee ? (
                  <EmployeeListDetail
                    employee={selectedEmployee}
                    balance={balanceMap.get(selectedEmployee.id) || calculateEmployeeBalance([], selectedEmployee.salary ?? 0)}
                    onEdit={() => { setEditingEmployee(selectedEmployee); setFormOpen(true); }}
                    onArchive={() => setEmployeeToArchive(selectedEmployee)}
                    onMovement={(type) => { setMovementType(type); setMovementEmployee(selectedEmployee); }}
                    onPayment={() => setPaymentEmployee(selectedEmployee)}
                    onExtract={() => setExtractEmployee(selectedEmployee)}
                    onCopyTimeclockLink={() => copyEmployeePontoLink(selectedEmployee)}
                    canManage={canManageEmployees}
                  />
                ) : activeEmployees.every((employee) => employee.employment_regime === 'pj') ? (
                  <EmptyState
                    icon={<Users className="h-12 w-12" />}
                    title={t.empty.noEmployees}
                    description={t.empty.noEmployeesDescriptionDesktop}
                  />
                ) : (
                  <EmptyState
                    icon={<Users className="h-12 w-12" />}
                    title={t.listDetail.selectPrompt}
                    description={t.listDetail.selectPromptDescription}
                  />
                )}
              </ListDetailLayout>
            ) : !isMobile ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder={t.toolbar.searchPlaceholder}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={sort} onValueChange={setSort}>
                    <SelectTrigger className="w-full sm:w-[160px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="az">{t.toolbar.sortAz}</SelectItem>
                      <SelectItem value="newest">{t.toolbar.sortNewest}</SelectItem>
                      <SelectItem value="oldest">{t.toolbar.sortOldest}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isEmployeeListLoading ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                    {[1, 2, 3].map((item) => <Skeleton key={item} className="h-48 w-full" />)}
                  </div>
                ) : isEmployeeListError ? (
                  <EmptyState
                    icon={<Users className="h-12 w-12 text-destructive" />}
                    title={t.listDetail.loadError}
                    description={MESSAGES[locale].app.common.genericError}
                    action={{ label: t.listDetail.retry, onClick: retryEmployeeList }}
                  />
                ) : filtered.length === 0 ? (
                  <EmptyState
                    icon={<Users className="h-12 w-12" />}
                    title={search ? t.empty.noResults : t.empty.noEmployees}
                    description={search ? t.empty.noResultsDescription : t.empty.noEmployeesDescriptionDesktop}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                    {filtered.map((employee) => (
                      <EmployeeCard
                        key={employee.id}
                        employee={employee}
                        balance={balanceMap.get(employee.id) || calculateEmployeeBalance([], employee.salary ?? 0)}
                        onEdit={() => { setEditingEmployee(employee); setFormOpen(true); }}
                        onArchive={() => archiveEmployee.mutate(employee.id)}
                        onArchiveWithUser={employee.user_id ? () => handleArchiveWithUser(employee) : undefined}
                        onMovement={(type) => { setMovementType(type); setMovementEmployee(employee); }}
                        onPayment={() => setPaymentEmployee(employee)}
                        onExtract={() => setExtractEmployee(employee)}
                        canManage={canManageEmployees}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : selectedEmployee ? (
              <EmployeeListDetail
                employee={selectedEmployee}
                balance={balanceMap.get(selectedEmployee.id) || calculateEmployeeBalance([], selectedEmployee.salary ?? 0)}
                onBack={() => setSelectedEmployeeId(null)}
                onEdit={() => { setEditingEmployee(selectedEmployee); setFormOpen(true); }}
                onArchive={() => setEmployeeToArchive(selectedEmployee)}
                onMovement={(type) => { setMovementType(type); setMovementEmployee(selectedEmployee); }}
                onPayment={() => setPaymentEmployee(selectedEmployee)}
                onExtract={() => setExtractEmployee(selectedEmployee)}
                onCopyTimeclockLink={() => copyEmployeePontoLink(selectedEmployee)}
                canManage={canManageEmployees}
              />
            ) : (
              <>
                <MobileListToolbar
                  searchValue={search}
                  onSearchChange={setSearch}
                  searchPlaceholder={t.toolbar.searchPlaceholderMobile}
                  trailing={<ViewModeToggle value={viewMode} onChange={setViewMode} />}
                >
                  <Select value={sort} onValueChange={setSort}>
                    <SelectTrigger className="h-10 w-[150px] shrink-0"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="az">{t.toolbar.sortAz}</SelectItem>
                      <SelectItem value="newest">{t.toolbar.sortNewest}</SelectItem>
                      <SelectItem value="oldest">{t.toolbar.sortOldest}</SelectItem>
                    </SelectContent>
                  </Select>
                </MobileListToolbar>

                {isEmployeeListLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-[72px] w-full" />)}
                  </div>
                ) : isEmployeeListError ? (
                  <EmptyState
                    icon={<Users className="h-12 w-12 text-destructive" />}
                    title={t.listDetail.loadError}
                    description={MESSAGES[locale].app.common.genericError}
                    action={{ label: t.listDetail.retry, onClick: retryEmployeeList }}
                  />
                ) : filtered.length === 0 ? (
                  <EmptyState
                    icon={<Users className="h-12 w-12" />}
                    title={search ? t.empty.noResults : t.empty.noEmployees}
                    description={search ? t.empty.noResultsDescription : t.empty.noEmployeesDescriptionMobile}
                  />
                ) : viewMode === 'grid' ? (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {employeePagination.paginatedItems.map((employee) => (
                        <EmployeeCard
                          key={employee.id}
                          employee={employee}
                          balance={balanceMap.get(employee.id) || calculateEmployeeBalance([], employee.salary ?? 0)}
                          onEdit={() => { setEditingEmployee(employee); setFormOpen(true); }}
                          onArchive={() => archiveEmployee.mutate(employee.id)}
                          onArchiveWithUser={employee.user_id ? () => handleArchiveWithUser(employee) : undefined}
                          onMovement={(type) => { setMovementType(type); setMovementEmployee(employee); }}
                          onPayment={() => setPaymentEmployee(employee)}
                          onExtract={() => setExtractEmployee(employee)}
                          canManage={canManageEmployees}
                        />
                      ))}
                    </div>
                    <DataTablePagination
                      page={employeePagination.page}
                      totalPages={employeePagination.totalPages}
                      totalItems={employeePagination.totalItems}
                      from={employeePagination.from}
                      to={employeePagination.to}
                      pageSize={employeePagination.pageSize}
                      onPageChange={employeePagination.setPage}
                      onPageSizeChange={employeePagination.setPageSize}
                    />
                  </>
                ) : (
                  <>
                    <div className="overflow-hidden rounded-xl border bg-card">
                      {employeePagination.paginatedItems.map((emp) => {
                    const balance = balanceMap.get(emp.id) || calculateEmployeeBalance([], emp.salary ?? 0);
                    const balancePositive = balance.currentBalance >= 0;

                    const itemActions: ItemAction[] = !canManageEmployees ? [] : [
                      {
                        key: 'extract',
                        label: t.actions.view,
                        icon: <FileText className="h-4 w-4" />,
                        onClick: () => setExtractEmployee(emp),
                      },
                      {
                        key: 'vale',
                        label: t.actions.advance,
                        icon: <Banknote className="h-4 w-4" />,
                        onClick: () => { setMovementType('vale'); setMovementEmployee(emp); },
                      },
                      {
                        key: 'bonus',
                        label: t.actions.bonus,
                        icon: <Gift className="h-4 w-4" />,
                        onClick: () => { setMovementType('bonus'); setMovementEmployee(emp); },
                      },
                      {
                        key: 'falta',
                        label: t.actions.absence,
                        icon: <AlertCircle className="h-4 w-4" />,
                        onClick: () => { setMovementType('falta'); setMovementEmployee(emp); },
                      },
                      {
                        key: 'payment',
                        label: t.actions.payment,
                        icon: <CreditCard className="h-4 w-4" />,
                        onClick: () => setPaymentEmployee(emp),
                      },
                      {
                        key: 'edit',
                        label: t.actions.edit,
                        icon: <Pencil className="h-4 w-4" />,
                        variant: 'edit' as const,
                        onClick: () => { setEditingEmployee(emp); setFormOpen(true); },
                      },
                      {
                        key: 'archive',
                        label: t.actions.delete,
                        icon: <Archive className="h-4 w-4" />,
                        variant: 'destructive' as const,
                        onClick: () => setEmployeeToArchive(emp),
                      },
                    ];

                    if (emp.ponto_enabled && emp.ponto_slug) {
                      itemActions.splice(Math.max(itemActions.length - 2, 0), 0, {
                        key: 'ponto-link',
                        label: t.actions.timeclockLink,
                        icon: <Clock className="h-4 w-4" />,
                        onClick: () => copyEmployeePontoLink(emp),
                      });
                    }

                    const subtitleParts = [
                      emp.position,
                      canManageEmployees && emp.salary != null ? fmtCurrency(emp.salary) : null,
                    ].filter(Boolean);

                    return (
                      <MobileListItem
                        key={emp.id}
                        onClick={() => setSelectedEmployeeId(emp.id)}
                        actions={itemActions}
                        leading={
                          <EmployeePhotoAvatar name={emp.name} src={emp.photo_url} className="h-10 w-10" />
                        }
                        title={emp.name}
                        subtitle={subtitleParts.join(' • ')}
                        trailing={canManageEmployees ? (
                          <Badge
                            variant={balancePositive ? 'success' : 'destructive'}
                            className="text-[10px] px-2 py-0.5 whitespace-nowrap"
                          >
                            {fmtCurrency(balance.currentBalance)}
                          </Badge>
                        ) : undefined}
                      />
                    );
                  })}
                    </div>
                    <DataTablePagination
                      page={employeePagination.page}
                      totalPages={employeePagination.totalPages}
                      totalItems={employeePagination.totalItems}
                      from={employeePagination.from}
                      to={employeePagination.to}
                      pageSize={employeePagination.pageSize}
                      onPageChange={employeePagination.setPage}
                      onPageSizeChange={employeePagination.setPageSize}
                    />
                  </>
                )}
              </>
            )}
          </div>
        ) : activeTab === 'pj' ? (
          // -------------------------------------------------------------------
          // Aba PJ/MEI: mesmo cadastro (employees.employment_regime = 'pj'),
          // lista SEPARADA. Colunas próprias (CNPJ, contrato, valor, vigência)
          // em vez de salário/ponto — nenhum dos dois se aplica a prestador.
          // -------------------------------------------------------------------
          <div className="space-y-4">
            {isMobile ? (
              <MobileListToolbar
                searchValue={pjSearch}
                onSearchChange={setPjSearch}
                searchPlaceholder={t.pjTab.searchPlaceholderMobile}
              >
                <Select value={pjSort} onValueChange={setPjSort}>
                  <SelectTrigger className="h-10 w-[150px] shrink-0"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="az">{t.toolbar.sortAz}</SelectItem>
                    <SelectItem value="newest">{t.toolbar.sortNewest}</SelectItem>
                    <SelectItem value="oldest">{t.toolbar.sortOldest}</SelectItem>
                  </SelectContent>
                </Select>
              </MobileListToolbar>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t.pjTab.searchPlaceholder}
                    value={pjSearch}
                    onChange={e => setPjSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={pjSort} onValueChange={setPjSort}>
                  <SelectTrigger className="w-full sm:w-[160px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="az">{t.toolbar.sortAz}</SelectItem>
                    <SelectItem value="newest">{t.toolbar.sortNewest}</SelectItem>
                    <SelectItem value="oldest">{t.toolbar.sortOldest}</SelectItem>
                  </SelectContent>
                </Select>
                {canManageEmployees && (
                  <Button onClick={openNewEmployee} className="gap-1.5">
                    <Plus className="h-4 w-4" /> {t.pjTab.toolbarNew}
                  </Button>
                )}
              </div>
            )}

            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => <div key={i} className="h-[72px] rounded-lg bg-muted animate-pulse" />)}
              </div>
            ) : filteredPj.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-12 w-12" />}
                title={pjSearch ? t.empty.noResults : t.pjTab.empty.title}
                description={pjSearch ? t.empty.noResultsDescription : t.pjTab.empty.description}
              />
            ) : isMobile ? (
              <div className="rounded-xl border bg-card overflow-hidden">
                {filteredPj.map((emp) => {
                  const contract = activeContractsMap.get(emp.id);
                  const itemActions: ItemAction[] = !canManageEmployees ? [] : [
                    { key: 'extract', label: t.actions.view, icon: <FileText className="h-4 w-4" />, onClick: () => setExtractEmployee(emp) },
                    { key: 'payment', label: t.actions.payment, icon: <CreditCard className="h-4 w-4" />, onClick: () => setPaymentEmployee(emp) },
                    { key: 'edit', label: t.actions.edit, icon: <Pencil className="h-4 w-4" />, variant: 'edit' as const, onClick: () => { setEditingEmployee(emp); setFormOpen(true); } },
                    { key: 'archive', label: t.actions.delete, icon: <Archive className="h-4 w-4" />, variant: 'destructive' as const, onClick: () => setEmployeeToArchive(emp) },
                  ];
                  // Sem RH: nem CNPJ nem valor do contrato (remuneração do prestador).
                  const subtitleParts = canManageEmployees
                    ? [emp.pj_cnpj, contract ? `${fmtCurrency(contract.amount)} ${t.pjTab.billingSuffix[contract.billing_type]}` : t.pjTab.noContract].filter(Boolean)
                    : [contract ? null : t.pjTab.noContract].filter(Boolean);
                  return (
                    <MobileListItem
                      key={emp.id}
                      onClick={canManageEmployees ? () => setExtractEmployee(emp) : undefined}
                      actions={itemActions}
                      leading={
                        <EmployeePhotoAvatar name={emp.name} src={emp.photo_url} className="h-10 w-10" />
                      }
                      title={emp.name}
                      subtitle={subtitleParts.join(' • ')}
                      trailing={contract ? <ContractVigenciaStatusBadge contract={contract} timezone={timezone} /> : undefined}
                    />
                  );
                })}
              </div>
            ) : (
              <EmployeesPjListView
                employees={filteredPj}
                activeContractsMap={activeContractsMap}
                onEdit={(emp) => { setEditingEmployee(emp); setFormOpen(true); }}
                onArchive={(emp) => setEmployeeToArchive(emp)}
                onPayment={(emp) => setPaymentEmployee(emp)}
                onExtract={(emp) => setExtractEmployee(emp)}
                canManage={canManageEmployees}
              />
            )}
          </div>
        ) : activeTab === 'teams' ? (
          <TeamsPanel />
        ) : activeTab === 'behavioral' ? (
          <EmployeeDiscOverview
            employees={employees}
            selectedEmployeeId={resolvedProfileEmployeeId}
            onSelectEmployee={handleSelectProfileEmployee}
          />
        ) : activeTab === 'timeclock' && canManageTime ? (
          <AdminTimePanel />
        ) : activeTab === 'organogram' ? (
          <OrgChartTab
            openChartId={resolvedOrgChartId}
            onSelectChart={handleSelectOrgChart}
          />
        ) : activeTab === 'processes' ? (
          <ProcessesTab
            openProcessId={resolvedProcessId}
            onSelectProcess={handleSelectProcess}
          />
        ) : null}
      </SettingsSidebarLayout>

      {/* FAB mobile-only — só nas tabs de lista (Funcionários e PJ/MEI). Desktop usa botão inline na toolbar. */}
      {isMobile && canManageEmployees && (activeTab === 'pj' || (activeTab === 'list' && !selectedEmployee)) && (
        <FABButton
          icon={<Plus className="h-5 w-5" />}
          label={activeTab === 'pj' ? t.pjTab.fabLabel : t.toolbar.fabLabel}
          onClick={openNewEmployee}
        />
      )}

      {/* Dialogs */}
      <EmployeeFormDialog
        // Só RH abre o cadastro: sem os dados de RH carregados, salvar
        // gravaria salário/CPF/PIX vazios por cima dos verdadeiros.
        open={formOpen && canManageEmployees}
        onOpenChange={o => { setFormOpen(o); if (!o) { setEditingEmployee(null); setPendingCreatedEmployeeId(null); } }}
        employee={editingEmployee}
        onSubmit={handleCreateOrUpdate}
        isPending={createEmployee.isPending || updateEmployee.isPending || createAccess.isPending}
        onCreateForDisc={async (data) => {
          const newEmp = await createEmployee.mutateAsync(data as any);
          return { id: newEmp.id, name: newEmp.name };
        }}
        defaultRegime={activeTab === 'pj' ? 'pj' : undefined}
      />

      {canManageEmployees && movementEmployee && (
        <EmployeeMovementModal
          open={!!movementEmployee}
          onOpenChange={o => { if (!o) setMovementEmployee(null); }}
          type={movementType}
          employeeName={movementEmployee.name}
          currentBalance={activeBalance.currentBalance}
          onSubmit={handleMovement}
          isPending={addMovement.isPending || createVale.isPending}
          employeeId={movementEmployee.id}
          salary={movementEmployee.salary ?? 0}
          cashBankAccounts={cashBankAccounts}
        />
      )}

      {canManageEmployees && paymentEmployee && (
        <EmployeePaymentModal
          key={paymentEmployee.id}
          open={!!paymentEmployee}
          onOpenChange={o => { if (!o) setPaymentEmployee(null); }}
          employeeName={paymentEmployee.name}
          salary={paymentEmployee.salary ?? 0}
          balance={activeBalance}
          employeeRegime={paymentEmployee.employment_regime}
          dependentsCount={paymentEmployee.dependents_count ?? 0}
          vtEnabled={paymentEmployee.vt_enabled ?? false}
          vtMonthlyValue={paymentEmployee.vt_monthly_value ?? 0}
          pjActiveContract={(() => {
            const c = activeContractsMap.get(paymentEmployee.id);
            return c ? { amount: c.amount, billing_type: c.billing_type } : null;
          })()}
          onSubmit={handlePayment}
          isPending={addMovement.isPending}
        />
      )}

      {canManageEmployees && extractEmployee && (
        <EmployeeExtract
          open={!!extractEmployee}
          onOpenChange={o => { if (!o) setExtractEmployee(null); }}
          employeeName={extractEmployee.name}
          employeeSalary={extractEmployee.salary ?? 0}
          movements={movements}
          balance={activeBalance}
          onDeleteMovement={id => deleteMovement.mutate({ id, movements, salary: extractEmployee.salary ?? 0 })}
        />
      )}

      {/* Confirmação de arquivamento (mobile/lista usam esta, centralizada na page) */}
      <AlertDialog open={!!employeeToArchive} onOpenChange={o => { if (!o) setEmployeeToArchive(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {employeeToArchive?.user_id
                ? t.deleteConfirm.descriptionWithUser
                : t.deleteConfirm.descriptionSimple}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel>{t.deleteConfirm.cancelLabel}</AlertDialogCancel>
            {employeeToArchive?.user_id && (
              <AlertDialogAction
                onClick={() => {
                  if (employeeToArchive) {
                    handleArchiveWithUser(employeeToArchive);
                    setEmployeeToArchive(null);
                  }
                }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {t.deleteConfirm.deleteWithUser}
              </AlertDialogAction>
            )}
            <AlertDialogAction
              onClick={() => {
                if (employeeToArchive) {
                  archiveEmployee.mutate(employeeToArchive.id);
                  setEmployeeToArchive(null);
                }
              }}
            >
              {employeeToArchive?.user_id ? t.deleteConfirm.deleteEmployee : t.deleteConfirm.deleteLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!receiptConfirmData} onOpenChange={o => { if (!o) setReceiptConfirmData(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.receiptConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.receiptConfirm.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.receiptConfirm.cancelLabel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (receiptConfirmData) {
                // PJ/MEI: troca o cabeçalho "funcionário" por "prestador" usando a
                // identidade congelada no momento do pagamento (payment_details).
                const details = receiptConfirmData.movement?.payment_details as
                  | { pjProviderIdentity?: { legalName?: string | null; cnpj?: string | null; invoiceNumber?: string | null; competencia?: string } }
                  | undefined;
                // Recibo mostra o NOME da conta, nunca o uuid cru que
                // `payment_method` grava no banco (bug antigo, achado em QA).
                // `generateReceiptHTML` lê `movement.payment_method` direto
                // quando nenhum `payment` explícito é passado — resolve o
                // nome ANTES, sem alterar o que já foi gravado no movimento.
                const resolvedMovement = {
                  ...receiptConfirmData.movement,
                  payment_method: accountName(receiptConfirmData.movement.payment_method) || t.extract.fallbacks.bankAccount,
                };
                const html = generateReceiptHTML({
                  employeeName: receiptConfirmData.employee.name,
                  salary: receiptConfirmData.employee.salary || 0,
                  movement: resolvedMovement,
                  companySettings,
                  whiteLabel: wlEnabled,
                  generatedByName: profile?.full_name || undefined,
                  locale,
                  timeZone: timezone,
                  ...(details?.pjProviderIdentity ? { pjProvider: details.pjProviderIdentity } : {}),
                });
                const blob = new Blob([html], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const win = window.open(url, '_blank');
                if (win) win.onload = () => URL.revokeObjectURL(url);
              }
              setReceiptConfirmData(null);
            }}>{t.receiptConfirm.confirmLabel}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
