import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  FileText,
  Plus,
  Settings,
  Shield,
  Loader2,
  Inbox,
  RefreshCw,
  ReceiptText,
  Boxes,
} from 'lucide-react';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { FABButton } from '@/components/mobile/FABButton';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SettingsSidebarLayout, type SettingsTab } from '@/components/SettingsSidebarLayout';
import { DateRangeFilter, useDateRangeFilter } from '@/components/ui/DateRangeFilter';
import { EmptyState } from '@/components/mobile/EmptyState';
import { useAuth } from '@/contexts/AuthContext';
import { useCompanyModules } from '@/hooks/useCompanyModules';
import { useUserCompany } from '@/hooks/useUserCompany';
import { useFiscalSettings, isFiscalReadyToEmit } from '@/hooks/useFiscalSettings';
import { useFiscalConfigs } from '@/hooks/useFiscalConfigs';
import { useNfse, useNfseListPolling, type NfseEmission } from '@/hooks/useNfse';
import {
  nfseNeedsOfficialRefresh,
  resolveNfseDisplayStatus,
} from '@/lib/fiscal/nfseStatusTruth';
import { useNfseEmissionsPaged } from '@/hooks/useNfseEmissionsPaged';
import { NfseQuotaBadge } from '@/components/fiscal/NfseQuotaBadge';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { FISCAL_SCREEN_PERMISSION } from '@/components/fiscal/fiscalPermissions';
import { isNfseTerminal } from '@/components/fiscal/nfseStatus';
import { NovaNotaModal } from '@/components/fiscal/NovaNotaModal';
import {
  NfseDetailModal,
  type NfseDetailAction,
} from '@/components/fiscal/NfseDetailModal';
import { NfseVisaoGeral } from '@/components/fiscal/NfseVisaoGeral';
import { NfseStatsCards, type NfseStats } from '@/components/fiscal/NfseStatsCards';
import { nfseRowToEmission, type NfseListRow } from '@/components/fiscal/nfseRow';
import { NfseListTab } from '@/components/fiscal/NfseListTab';
import { NotasRecebidasTab } from '@/components/fiscal/inboundNotes/NotasRecebidasTab';
import { AutoEmissoesTab } from '@/components/fiscal/AutoEmissoesTab';
import { GoodsFiscalTab } from '@/components/fiscal/goods/GoodsFiscalTab';
import { FiscalInventoryWorkspace } from '@/components/fiscal/inventory/FiscalInventoryWorkspace';
import { SimplesOpcaoPergunta } from '@/components/fiscal/SimplesOpcaoPergunta';
import { FiscalCertificateExpirationBanner } from '@/components/fiscal/FiscalCertificateExpirationBanner';
import { FiscalActionsMenu } from '@/components/fiscal/export/FiscalActionsMenu';
import { FiscalExportDialog } from '@/components/fiscal/export/FiscalExportDialog';
import type { FiscalSettingsSection } from '@/pages/FiscalSettings';
import {
  FiscalOperationGuide,
  type FiscalGuideContext,
} from '@/components/fiscal/FiscalOperationGuide';
import { resolveAppSlug } from '@/lib/i18n/appRouteSlugs';

type FiscalTab = 'visao-geral' | 'nfe' | 'nfce' | 'nfse' | 'estoque-fiscal' | 'recebidas' | 'automaticas';

/** Quantas notas o atalho "Últimas emissões" mostra. */
const RECENT_LIMIT = 5;

/**
 * Data-pura (YYYY-MM-DD) a partir do Date LOCAL.
 * `toISOString()` converteria pra UTC e jogaria o dia 1º às 00h de Brasília
 * pro dia 30 do mês anterior — o recorte de período viria errado por um dia.
 */
function toIsoDate(d: Date | undefined): string | null {
  if (!d) return null;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export default function NotasFiscais() {
  const isMobile = useIsMobile();
  const location = useLocation();
  const navigate = useNavigate();
  const { hasScreenAccess } = useAuth();
  const { hasModule, isLoading: modulesLoading } = useCompanyModules();
  const { companyId } = useUserCompany();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.nfse;
  const fiscalRoute = resolveAppSlug(location.pathname, locale);
  const { emissions, isLoading, refetch: refetchEmissions } = useNfse();
  const { settings, readyToEmit, isLoading: settingsLoading } = useFiscalSettings();

  // "Config fiscal completa" = município no Padrão Nacional + A1 próprio válido
  // (critério único em useFiscalSettings). Com mais de um CNPJ, basta um
  // emitente ativo pronto: o modal escolhe por qual emitir.
  const { configs: fiscalConfigs, isMultiEmitente } = useFiscalConfigs();
  const anyAdditionalReady = isMultiEmitente && fiscalConfigs.some((config) => config.ativo && isFiscalReadyToEmit({
    fiscal_ambiente: config.fiscal_ambiente,
    pode_emitir: config.pode_emitir,
    certificado_ref: config.has_certificate ? 'custodia' : null,
    certificate_expires_at: config.certificate_expires_at,
    regime_tributario: config.regime_tributario,
  }));
  const fiscalConfigured = readyToEmit || anyAdditionalReady;
  // Mostrar as abas/listagem assim que HÁ atividade fiscal (A1, cobertura
  // OU qualquer nota/rascunho), mesmo antes da prontidão — senão um rascunho
  // salvo fica invisível até o onboarding concluir. A ação de EMITIR continua
  // travada por `fiscalConfigured` (canEmit).
  const hasFiscalActivity =
    settings.pode_emitir || !!settings.certificado_ref || emissions.length > 0 || anyAdditionalReady;

  const [searchParams] = useSearchParams();
  const routeDefaultTab: FiscalTab = fiscalRoute === 'fiscalNfce'
    ? 'nfce'
    : fiscalRoute === 'fiscalNfse'
      ? 'nfse'
      : fiscalRoute === 'fiscalInventory'
        ? 'estoque-fiscal'
        : 'nfe';
  const [tab, setTab] = useState<FiscalTab>(routeDefaultTab);
  const [novaOpen, setNovaOpen] = useState(false);
  const [selected, setSelected] = useState<NfseEmission | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailAction, setDetailAction] = useState<NfseDetailAction | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const openFiscalSettings = (section: FiscalSettingsSection = 'certificado') => {
    navigate(`/notas-fiscais/configuracoes?tab=${section}`);
  };

  useEffect(() => {
    setTab(routeDefaultTab);
  }, [routeDefaultTab]);

  // ── Período (header) ───────────────────────────────────────────────────────
  // Abre em "Todos os tempos": quem tem poucas notas no mês não pode achar que
  // a tela está vazia. O mesmo recorte alimenta os cards e a listagem.
  const { preset, range, setPreset, setRange } = useDateRangeFilter('all');
  const dateStart = useMemo(() => toIsoDate(range.from), [range.from]);
  const dateEnd = useMemo(() => toIsoDate(range.to), [range.to]);

  // Compatibilidade com atalhos antigos: redireciona para a página inteira na
  // seção solicitada, preservando deep-links já distribuídos aos clientes.
  useEffect(() => {
    if (searchParams.get('config') === '1') {
      const settingsTab = searchParams.get('tab');
      navigate(
        {
          pathname: '/notas-fiscais/configuracoes',
          search: settingsTab ? `?tab=${settingsTab}` : '',
        },
        { replace: true },
      );
    }
  }, [navigate, searchParams]);

  // ── Indicadores do topo ────────────────────────────────────────────────────
  // Contados sobre a lista COMPLETA da empresa (`useNfse`), não sobre uma
  // página: card de indicador que conta só a página vira número mentiroso.
  //
  // O recorte de período usa a competência quando ela vem no dado e cai no
  // `created_at` quando não vem — hoje a consulta da lista completa não traz a
  // competência, então na prática o filtro do card ainda é pela data de criação.
  const stats = useMemo<NfseStats>(() => {
    let autorizadas = 0;
    let processando = 0;
    let rejeitadas = 0;
    let canceladas = 0;

    for (const e of emissions) {
      const ref = e.data_competencia || e.created_at;
      if (ref) {
        const day = String(ref).slice(0, 10);
        if (dateStart && day < dateStart) continue;
        if (dateEnd && day > dateEnd) continue;
      }
      switch (e.status) {
        // Cancelamento pedido mas ainda não efetivado: a nota continua válida e
        // com efeito fiscal, então conta junto das autorizadas.
        case 'autorizada':
        case 'cancelamento_pendente':
          autorizadas += 1;
          break;
        case 'processando':
        case 'pendente':
          processando += 1;
          break;
        case 'rejeitada':
        case 'falhou':
          rejeitadas += 1;
          break;
        case 'cancelada':
          canceladas += 1;
          break;
        default:
          break;
      }
    }
    return { autorizadas, processando, rejeitadas, canceladas };
  }, [emissions, dateStart, dateEnd]);

  // ── Últimas emissões (Visão Geral) ─────────────────────────────────────────
  // Vem da RPC paginada (e não da lista do `useNfse`) porque só ela devolve a
  // COMPETÊNCIA e a descrição do serviço — os dois campos que faltavam pro
  // atalho mostrar a mesma data da listagem e um título que não repete o nome
  // do cliente.
  const {
    rows: recentRows,
    loading: recentLoading,
    fetch: fetchRecent,
    refetch: refetchRecent,
  } = useNfseEmissionsPaged();

  useEffect(() => {
    fetchRecent({
      dateStart,
      dateEnd,
      sortKey: 'created_at',
      sortDir: 'desc',
      page: 1,
      pageSize: RECENT_LIMIT,
    });
  }, [fetchRecent, dateStart, dateEnd]);

  // Notas não-terminais e autorizações cuja confirmação envelheceu → consulta
  // oficial automática enquanto a tela está aberta. Uma autorização já
  // comprovada mantém o selo correto durante a atualização em segundo plano.
  const pendingIds = useMemo(
    () =>
      emissions
        .filter((e) =>
          !isNfseTerminal(resolveNfseDisplayStatus(e)) || nfseNeedsOfficialRefresh(e),
        )
        .slice(0, 10)
        .map((e) => e.id),
    [emissions],
  );
  useNfseListPolling(pendingIds);

  // Pós-emissão: abre o detalhe da nota recém-criada já em polling automático.
  const handleEmitted = (created?: NfseEmission | null) => {
    refetchRecent();
    if (created) openDetail(created);
  };

  // ---- Gate duplo (módulo `nfe` + permissão de tela) ----
  if (!modulesLoading && (!hasModule('nfe') || !hasScreenAccess(FISCAL_SCREEN_PERMISSION))) {
    return (
      <div className="container max-w-3xl py-4">
        <Alert variant="destructive">
          <Shield className="h-4 w-4" />
          <AlertDescription>
            {t.access.noAccess}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const openDetail = (e: NfseEmission, action: NfseDetailAction | null = null) => {
    setSelected(e);
    setDetailAction(action);
    setDetailOpen(true);
  };

  const openDetailFromRow = (row: NfseListRow) => openDetail(nfseRowToEmission(row));

  // Seletor de período — mesmo estado nas duas superfícies.
  const periodFilter = (
    <DateRangeFilter
      value={range}
      preset={preset}
      onPresetChange={setPreset}
      onRangeChange={setRange}
    />
  );

  // Ações secundárias da tela reunidas num botão só (padrão do menu "Ações" de
  // Clientes e Fornecedores da EcoSistema): exportação contábil e configuração
  // fiscal, que segue como página inteira com deep-link para cada seção.
  const actionsMenu = (
    <FiscalActionsMenu
      onExport={() => setExportOpen(true)}
      onOpenSettings={() => openFiscalSettings()}
    />
  );

  // Ação principal (Nova Nota) — botão normal no desktop, ao lado de
  // "Configurações fiscais". No mobile vira FAB (ver render abaixo).
  const novaNotaButton = (
    <Button className="gap-2" onClick={() => setNovaOpen(true)}>
      <Plus className="h-4 w-4" />
      {t.actions.newNote}
    </Button>
  );

  const navTabs: SettingsTab[] = fiscalRoute === 'fiscalNfe'
    ? [
        { value: 'nfe', label: 'Emissão de NF-e', icon: FileText },
        { value: 'recebidas', label: t.tabs.received, icon: Inbox },
      ]
    : fiscalRoute === 'fiscalNfse'
      ? [
          { value: 'nfse', label: t.tabs.list, icon: FileText },
          { value: 'automaticas', label: t.tabs.automatic, icon: RefreshCw },
        ]
      : [];

  const pageMeta = fiscalRoute === 'fiscalNfce'
    ? { title: 'NFC-e', subtitle: 'Emissão modelo 65 integrada às vendas do PDV.', icon: ReceiptText }
    : fiscalRoute === 'fiscalNfse'
      ? { title: 'NFS-e e Serviços', subtitle: 'Emissões de serviço manuais e automáticas.', icon: FileText }
      : fiscalRoute === 'fiscalInventory'
        ? { title: 'Relatório/Estoque Fiscal', subtitle: 'Posição, movimentações e conciliação do estoque fiscal.', icon: Boxes }
          : { title: 'NF-e', subtitle: 'Emissão modelo 55 e documentos recebidos.', icon: FileText };

  const guideContext: FiscalGuideContext = tab === 'recebidas'
    ? 'received'
    : tab === 'estoque-fiscal'
      ? 'inventory'
      : fiscalRoute === 'fiscalNfce'
        ? 'nfce'
        : fiscalRoute === 'fiscalNfse'
          ? 'nfse'
          : 'nfe';

  // Estado vazio guiado: config incompleta → manda configurar; config OK sem
  // notas → manda emitir. Vale pras duas abas enquanto ainda sem notas emitidas.
  const renderGuidedEmpty = () => {
    if (!fiscalConfigured) {
      return (
        <EmptyState
          icon={<Settings className="h-10 w-10" />}
          title={t.empty.configTitle}
          description={t.empty.configDescription}
          action={{ label: t.empty.configAction, onClick: () => openFiscalSettings() }}
        />
      );
    }
    return (
      <EmptyState
        icon={<FileText className="h-10 w-10" />}
        title={t.empty.noNotesTitle}
        description={t.empty.noNotesDescription}
        action={{ label: t.empty.noNotesAction, onClick: () => setNovaOpen(true) }}
      />
    );
  };

  const anyLoading = isLoading || settingsLoading;
  // Mostramos o estado guiado único só quando ainda não configurado.
  // Se configurado, mostramos sempre as abas (a listagem tem seu próprio estado vazio).
  const showGuidedEmpty = !anyLoading && !hasFiscalActivity;

  const fiscalContent = tab === 'nfe' ? (
    <GoodsFiscalTab model={55} />
  ) : tab === 'nfce' ? (
    <GoodsFiscalTab model={65} />
  ) : tab === 'estoque-fiscal' ? (
    <FiscalInventoryWorkspace />
  ) : tab === 'recebidas' ? (
    <NotasRecebidasTab />
  ) : tab === 'automaticas' ? (
    <AutoEmissoesTab />
  ) : showGuidedEmpty ? (
    renderGuidedEmpty()
  ) : tab === 'visao-geral' ? (
    <NfseVisaoGeral
      rows={recentRows}
      loading={recentLoading}
      onOpenDetail={openDetailFromRow}
    />
  ) : (
    <NfseListTab
      canEmit={fiscalConfigured}
      dateStart={dateStart}
      dateEnd={dateEnd}
    />
  );

  return (
    <div className={cn('space-y-6', isMobile && 'pb-24 space-y-4')}>
      <MobilePageHeader
        title={pageMeta.title}
        subtitle={pageMeta.subtitle}
        icon={pageMeta.icon}
        actions={
          <>
            {/* No mobile o seletor de período desce pra linha do medidor: com
                três botões o header quebrava em duas fileiras e sobrava um
                buraco antes do conteúdo. */}
            {!isMobile && periodFilter}
            {actionsMenu}
            {!isMobile && tab === 'nfse' && novaNotaButton}
          </>
        }
      />

      <SimplesOpcaoPergunta />
      <FiscalCertificateExpirationBanner
        companyId={companyId}
        certificateRef={settings.certificado_ref}
        expiresAt={settings.certificate_expires_at}
        onOpenSettings={() => openFiscalSettings('certificado')}
      />

      {/* Medidor de consumo mensal de NFS-e (+ período, no mobile) */}
      <div className={cn('flex flex-wrap items-center gap-2', tab !== 'nfse' && tab !== 'visao-geral' && 'hidden')}>
        <NfseQuotaBadge companyId={companyId} />
        {isMobile && periodFilter}
      </div>

      <FiscalOperationGuide context={guideContext} />

      {anyLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* Indicadores ACIMA do menu de abas: valem só pras abas de EMISSÃO
              (Notas Fiscais / Relatório fiscal) — "Notas recebidas" é outro
              fluxo (o que fornecedores emitem contra o cliente), sem relação
              com esses contadores. */}
          {(tab === 'nfse' || tab === 'visao-geral') && !showGuidedEmpty && (
            <NfseStatsCards stats={stats} loading={isLoading} />
          )}

          {navTabs.length > 0 ? (
            <SettingsSidebarLayout
              variant="underline"
              tabs={navTabs}
              activeTab={tab}
              onTabChange={(v) => setTab(v as FiscalTab)}
            >
              {fiscalContent}
            </SettingsSidebarLayout>
          ) : fiscalContent}
        </>
      )}

      {/* Ação principal da tela: emitir. No mobile fica flutuando (FAB) pra
          continuar ao alcance mesmo com a lista rolada; no desktop já existe o
          botão inline no header (novaNotaButton), então não duplicamos aqui. */}
      {isMobile && tab === 'nfse' && (
        <FABButton
          icon={<Plus className="h-5 w-5" />}
          label={t.actions.newNote}
          onClick={() => setNovaOpen(true)}
        />
      )}

      {/* Modal Nova Nota (header) */}
      <NovaNotaModal
        open={novaOpen}
        onOpenChange={setNovaOpen}
        onEmitted={handleEmitted}
        onSaved={() => {
          refetchEmissions();
          refetchRecent();
        }}
      />
      <FiscalExportDialog open={exportOpen} onOpenChange={setExportOpen} />
      <NfseDetailModal
        emission={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        initialAction={detailAction}
        onChanged={() => {
          refetchEmissions();
          refetchRecent();
        }}
      />
    </div>
  );
}
