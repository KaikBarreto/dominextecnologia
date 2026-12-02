import { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Portal as TooltipPortal } from '@radix-ui/react-tooltip';
import { fuzzyIncludes, cn } from '@/lib/utils';
import { useIsMobile, useMediaBreakpoint } from '@/hooks/use-mobile';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  DollarSign,
  Edit,
  Archive,
  ArchiveRestore,
  Trash2,
  MapPinOff,
  TrendingUp,
  TrendingDown,
  Boxes,
  Eye,
  FileDown,
  FileText,
  FileSpreadsheet,
  ChevronDown,
  History,
  ShoppingCart,
  FileUp,
  ArrowRightLeft,
  Settings,
  ClipboardList,
  BarChart3,
  ArrowLeft,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import { useInventory, type InventoryItem } from '@/hooks/useInventory';
import { useAccessibleInventoryIds } from '@/hooks/useAccessibleInventoryIds';
import { StockConfiguratorDialog } from '@/components/inventory/StockConfiguratorDialog';
import { useStocks, useStockManagement } from '@/hooks/useStocks';
import { StockLocationsTab } from '@/components/inventory/StockLocationsTab';
import { useMaterialGroups } from '@/hooks/useMaterialGroups';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { InventoryFormDialog } from '@/components/inventory/InventoryFormDialog';
import { StockTransferDialog } from '@/components/inventory/StockTransferDialog';
import { InventorySettingsDialog } from '@/components/inventory/InventorySettingsDialog';
import {
  InlineMovementDialog,
  type InlineMovementType,
} from '@/components/inventory/InlineMovementDialog';
import { RowActionsMenu } from '@/components/ui/RowActionsMenu';
import { useDataPagination } from '@/hooks/useDataPagination';
import { DataTablePagination } from '@/components/ui/DataTablePagination';
import { useTableSort } from '@/hooks/useTableSort';
import { SortableTableHead } from '@/components/ui/SortableTableHead';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { StatCarousel } from '@/components/mobile/StatCarousel';
import { FilterSheet } from '@/components/mobile/FilterSheet';
import { MobileListToolbar } from '@/components/mobile/MobileListToolbar';
import { FilterCheckboxGroup } from '@/components/mobile/FilterCheckboxGroup';
import { FilterButton } from '@/components/ui/FilterButton';
import { SearchField } from '@/components/ui/search-field-actions';
import { FABButton } from '@/components/mobile/FABButton';
import { MobileListItem, type ItemAction } from '@/components/mobile/MobileListItem';
import { EmptyState } from '@/components/mobile/EmptyState';
import {
  InventoryExportDialog,
  type ExportFormat,
  type InventoryExportColumnId,
} from '@/components/inventory/InventoryExportDialog';
import { generateInventoryReportPdf } from '@/utils/inventoryPdfGenerator';
import { generateInventoryExcel } from '@/utils/inventoryExcelGenerator';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { useWhiteLabel } from '@/hooks/useWhiteLabel';
import { useCompanyModules } from '@/hooks/useCompanyModules';
import { useToast } from '@/hooks/use-toast';
import { MobilePillTabs } from '@/components/mobile/MobilePillTabs';
import { InventoryKardexTab } from '@/components/inventory/InventoryKardexTab';
import { MaterialPurchasesTab } from '@/components/inventory/MaterialPurchasesTab';
import { NfeImportDialog } from '@/components/inventory/NfeImportDialog';
import { InventoryCountsTab } from '@/components/inventory/InventoryCountsTab';
import { StockPositionTab } from '@/components/inventory/StockPositionTab';
import { InventoryReportsTab } from '@/components/inventory/InventoryReportsTab';
import { formatMoney, formatNumber } from '@/lib/format';
import { InventoryItemThumbnail } from '@/components/inventory/InventoryItemThumbnail';
import {
  getGeneralLowStockLevelCount,
  getGeneralStockQuantity,
} from '@/lib/inventoryGeneralStock';
import { StockLocationNavigator } from '@/components/inventory/StockLocationNavigator';

/** Sentinela somente de UI; nunca é enviada ao banco como `stock_id`. */
const GENERAL_STOCK_VIEW = '__general_stock__';
const GENERAL_STOCK_UI = {
  'pt-br': {
    label: 'Estoque geral', selectTitle: 'Selecione um local de estoque',
    selectDescription: 'A visão geral é somente consolidada. Escolha Loja, Galpão, Van ou outro local antes de movimentar quantidades.',
    belowOne: 'local abaixo do mínimo', belowMany: 'locais abaixo do mínimo', perLocation: 'Por local',
    locationsTitle: 'Locais de estoque', availableOne: '1 local disponível', availableMany: '{count} locais disponíveis',
    consolidated: 'Visão consolidada', itemOne: '1 item', itemMany: '{count} itens',
    lowOne: '1 baixo', lowMany: '{count} baixos', backToLocations: 'Voltar aos locais', configure: 'Configurar local',
  },
  en: {
    label: 'Overall stock', selectTitle: 'Select an inventory location',
    selectDescription: 'The overall view is consolidated and read-only. Select a store, warehouse, van or another location before changing quantities.',
    belowOne: 'location below minimum', belowMany: 'locations below minimum', perLocation: 'By location',
    locationsTitle: 'Inventory locations', availableOne: '1 location available', availableMany: '{count} locations available',
    consolidated: 'Consolidated view', itemOne: '1 item', itemMany: '{count} items',
    lowOne: '1 low', lowMany: '{count} low', backToLocations: 'Back to locations', configure: 'Configure location',
  },
  es: {
    label: 'Stock general', selectTitle: 'Selecciona una ubicación de stock',
    selectDescription: 'La vista general es consolidada y de solo lectura. Selecciona una tienda, depósito, vehículo u otra ubicación antes de cambiar cantidades.',
    belowOne: 'ubicación bajo el mínimo', belowMany: 'ubicaciones bajo el mínimo', perLocation: 'Por ubicación',
    locationsTitle: 'Ubicaciones de stock', availableOne: '1 ubicación disponible', availableMany: '{count} ubicaciones disponibles',
    consolidated: 'Vista consolidada', itemOne: '1 artículo', itemMany: '{count} artículos',
    lowOne: '1 bajo', lowMany: '{count} bajos', backToLocations: 'Volver a ubicaciones', configure: 'Configurar ubicación',
  },
  fr: {
    label: 'Stock général', selectTitle: 'Sélectionnez un emplacement de stock',
    selectDescription: `La vue générale est consolidée et en lecture seule. Sélectionnez un magasin, dépôt, véhicule ou autre emplacement avant de modifier les quantités.`,
    belowOne: 'emplacement sous le minimum', belowMany: 'emplacements sous le minimum', perLocation: 'Par emplacement',
    locationsTitle: 'Emplacements de stock', availableOne: '1 emplacement disponible', availableMany: '{count} emplacements disponibles',
    consolidated: 'Vue consolidée', itemOne: '1 article', itemMany: '{count} articles',
    lowOne: '1 bas', lowMany: '{count} bas', backToLocations: 'Retour aux emplacements', configure: `Configurer l'emplacement`,
  },
} as const;

const ARCHIVE_UI = {
  'pt-br': { archive: 'Excluir material', restore: 'Restaurar material', archived: 'Excluído', show: 'Mostrar materiais excluídos', title: 'Excluir material', description: 'Excluir "{name}"? O material deixa de aparecer nas operações de todos os locais, mas o cadastro e o histórico ficam guardados e podem ser restaurados.', balanceWarning: 'Atenção: este material possui saldo consolidado de {balance}. A exclusão não zera nem movimenta esse saldo.', cancel: 'Cancelar', confirm: 'Excluir material', confirmWithBalance: 'Excluir mesmo assim', confirming: 'Excluindo…' },
  en: { archive: 'Delete material', restore: 'Restore material', archived: 'Deleted', show: 'Show deleted materials', title: 'Delete material', description: 'Delete "{name}"? The material will no longer appear in operations at any location, but its record and history will remain saved and can be restored.', balanceWarning: 'Warning: this material has a consolidated balance of {balance}. Deleting it will not zero out or move that balance.', cancel: 'Cancel', confirm: 'Delete material', confirmWithBalance: 'Delete anyway', confirming: 'Deleting…' },
  es: { archive: 'Eliminar material', restore: 'Restaurar material', archived: 'Eliminado', show: 'Mostrar materiales eliminados', title: 'Eliminar material', description: '¿Eliminar "{name}"? El material dejará de aparecer en las operaciones de todas las ubicaciones, pero su registro e historial se conservarán y podrán restaurarse.', balanceWarning: 'Atención: este material tiene un saldo consolidado de {balance}. La eliminación no pondrá en cero ni moverá ese saldo.', cancel: 'Cancelar', confirm: 'Eliminar material', confirmWithBalance: 'Eliminar de todos modos', confirming: 'Eliminando…' },
  fr: { archive: 'Supprimer le matériau', restore: 'Restaurer le matériau', archived: 'Supprimé', show: 'Afficher les matériaux supprimés', title: 'Supprimer le matériau', description: 'Supprimer « {name} » ? Le matériau ne figurera plus dans les opérations, quel que soit l’emplacement, mais sa fiche et son historique seront conservés et pourront être restaurés.', balanceWarning: 'Attention : ce matériau présente un solde consolidé de {balance}. La suppression ne remettra pas ce solde à zéro et ne le déplacera pas.', cancel: 'Annuler', confirm: 'Supprimer le matériau', confirmWithBalance: 'Supprimer quand même', confirming: 'Suppression…' },
} as const;

export interface InventoryProps { context?: 'general' | 'store' }

export default function Inventory({ context = 'general' }: InventoryProps) {
  const { scopeKey } = useStockManagement();
  return <InventoryContent key={`${scopeKey}:${context}`} context={context} />;
}

function InventoryContent({ context }: { context: 'general' | 'store' }) {
  const { ready, canManage, scopeKey } = useStockManagement();
  const [searchParams, setSearchParams] = useSearchParams();
  const storeContext = context === 'store';
  const location = useLocation();
  const navigate = useNavigate();
  const inventoryNavigation = location.state as {
    inventoryTab?: string;
    openNewPurchase?: boolean;
  } | null;
  const isMobile = useIsMobile();
  const isStockCompact = useMediaBreakpoint(1280);
  const { locale, currency, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.inventory;
  const generalStockUi = GENERAL_STOCK_UI[locale];
  const archiveUi = ARCHIVE_UI[locale];
  const {
    items: allItems,
    stockLevels: allStockLevels,
    stockLevelsLoaded,
    stockLevelsError,
    error: inventoryError,
    isLoading: inventoryLoading,
    setArchived,
    removeFromStock,
    getQuantityForStock,
    getMinQuantityForStock,
    getPresenceForStock,
  } = useInventory();
  const { accessibleIds, isLoading: isLoadingAccessible, error: accessibleError } = useAccessibleInventoryIds();
  const { stocks: allStocks, isLoading: stocksLoading, error: stocksError } = useStocks();
  const stocks = allStocks.filter(stock => !storeContext || stock.purpose === 'pdv');
  const visibleStockIds = new Set(stocks.map(stock => stock.id));
  const stockLevels = allStockLevels.filter(level => visibleStockIds.has(level.stock_id));
  // Loja não herda o default permissivo de presença do catálogo operacional.
  const storeItemIds = new Set(stockLevels.filter(level => level.is_present !== false).map(level => level.inventory_id));
  const isLoading = !ready || inventoryLoading || stocksLoading || isLoadingAccessible || (!stockLevelsLoaded && !stockLevelsError);
  const dataError = inventoryError || stocksError || accessibleError || stockLevelsError;
  // A RPC operacional exclui arquivados. A consulta histórica só os revela
  // quando há presença comprovada em um local autorizado neste contexto.
  const canReadItem = (item: InventoryItem) => accessibleIds.has(item.id)
    || (!!item.archived_at && stockLevels.some(level => level.inventory_id === item.id && level.is_present !== false));
  const items = !isLoading && !dataError ? allItems.filter(item => canReadItem(item) && (!storeContext || storeItemIds.has(item.id))) : [];
  const { groups } = useMaterialGroups();
  const { settings: companySettings } = useCompanySettings();
  const { enabled: whiteLabelEnabled } = useWhiteLabel();
  const { toast } = useToast();
  const { hasModule } = useCompanyModules();
  // Agrupamento Loja × Operacional dos locais — só existe com o módulo PDV.
  const pdvEnabled = hasModule('pdv');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [groupFilter, setGroupFilter] = useState<string[]>([]);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [localRemoval, setLocalRemoval] = useState<{ item: InventoryItem; stockId: string } | null>(null);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [itemToArchive, setItemToArchive] = useState<InventoryItem | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [nfeImportOpen, setNfeImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferItem, setTransferItem] = useState<InventoryItem | null>(null);
  /** Local pré-selecionado como origem quando a transferência vem de um atalho
   *  de presença bloqueada. null = comportamento padrão (usa activeStockId). */
  const [transferFromStockId, setTransferFromStockId] = useState<string | null>(null);
  const allowedTabs = storeContext ? ['estoque', 'locais'] : ['estoque', 'locais', 'historico', 'compras', 'inventarios', 'posicao', 'relatorio'];
  const requestedTab = searchParams.get('aba') ?? inventoryNavigation?.inventoryTab ?? 'estoque';
  const activeTab = allowedTabs.includes(requestedTab) ? requestedTab : 'estoque';
  const setActiveTab = (tab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('aba', tab);
    setSearchParams(next);
  };

  // Atalhos vindos do Caixa são consumidos uma única vez. Limpar o state
  // evita reabrir a compra caso a pessoa troque de aba e volte para Compras.
  useEffect(() => {
    if (!inventoryNavigation?.inventoryTab && !inventoryNavigation?.openNewPurchase) return;
    const next = new URLSearchParams(location.search);
    if (inventoryNavigation.inventoryTab) next.set('aba', inventoryNavigation.inventoryTab);
    navigate(`${location.pathname}?${next.toString()}`, { replace: true, state: null });
  }, [inventoryNavigation?.inventoryTab, inventoryNavigation?.openNewPurchase, location.pathname, location.search, navigate]);

  // Inline movement state
  const [inlineMovementOpen, setInlineMovementOpen] = useState(false);
  const [inlineMovementItem, setInlineMovementItem] = useState<InventoryItem | null>(null);
  const [inlineMovementType, setInlineMovementType] = useState<InlineMovementType>('entrada');

  // A visão consolidada é o primeiro contexto da aba. Um local real só passa a
  // ser ativo depois de escolha explícita — evita movimentar o depósito padrão
  // enquanto a pessoa acredita estar agindo sobre o total geral.
  const activeStockId = searchParams.get('local') ?? GENERAL_STOCK_VIEW;
  const setActiveStockId = (stockId: string) => {
    const next = new URLSearchParams(searchParams);
    if (stockId === GENERAL_STOCK_VIEW) next.delete('local');
    else next.set('local', stockId);
    setSearchParams(next);
  };
  const [stockDetailOpen, setStockDetailOpen] = useState(searchParams.has('local'));

  // Configurador de itens por local (engrenagem na pill)
  const [configuratorStockId, setConfiguratorStockId] = useState<string | null>(null);
  const [configuratorOpen, setConfiguratorOpen] = useState(false);

  const isGeneralStockView = activeStockId === GENERAL_STOCK_VIEW;
  const resolvedStockId = !isGeneralStockView && visibleStockIds.has(activeStockId) ? activeStockId : null;
  const invalidStockContext = !isGeneralStockView && !resolvedStockId;
  const canWrite = ready && canManage && !isLoading && !dataError && !invalidStockContext && stocks.length > 0;

  const authorizedLocationsKey = stocks.map(stock => stock.id).join('|');

  // Mudanças de local ou perda de acesso descartam diálogos do contexto anterior.
  useEffect(() => {
    setDialogOpen(false);
    setEditingItem(null);
    setInlineMovementOpen(false);
    setInlineMovementItem(null);
    setTransferOpen(false);
    setTransferItem(null);
    setArchiveDialogOpen(false);
    setItemToArchive(null);
    setConfiguratorOpen(false);
    setConfiguratorStockId(null);
    setSettingsOpen(false);
    setNfeImportOpen(false);
  }, [activeStockId, canManage, scopeKey, authorizedLocationsKey]);

  const getGeneralQuantity = (inventoryId: string) =>
    getGeneralStockQuantity(stockLevels, inventoryId);
  const getGeneralLowCount = (inventoryId: string) =>
    getGeneralLowStockLevelCount(stockLevels, inventoryId);

  const getScopedPresence = (inventoryId: string, stockId: string) => storeContext
    ? stockLevels.some(level => level.inventory_id === inventoryId && level.stock_id === stockId && level.is_present !== false)
    : getPresenceForStock(inventoryId, stockId);

  // Quantidade do item no estoque selecionado
  const getItemQty = (item: InventoryItem): number =>
    isGeneralStockView
      ? getGeneralQuantity(item.id)
      : resolvedStockId
      ? getQuantityForStock(item.id, resolvedStockId)
      : 0;

  // Mínimo do item no estoque selecionado
  const getItemMinQty = (item: InventoryItem): number | null =>
    resolvedStockId ? getMinQuantityForStock(item.id, resolvedStockId) : null;

  const isLowStockForActiveStock = (item: InventoryItem) => {
    if (isGeneralStockView) return getGeneralLowCount(item.id) > 0;
    const qty = getItemQty(item);
    const min = getItemMinQty(item);
    return min !== null && qty < min;
  };

  // Itens filtrados considerando busca, grupo, estoque ativo e filtro de estoque baixo
  const filteredItems = items.filter((item) => {
    const matchesSearch =
      fuzzyIncludes(item.name, searchQuery) ||
      fuzzyIncludes(item.sku, searchQuery) ||
      fuzzyIncludes(item.category, searchQuery);
    const matchesCategory =
      categoryFilter.length === 0 || categoryFilter.includes(item.category || '');
    const matchesGroup =
      groupFilter.length === 0 || groupFilter.includes(item.group_id || '');
    // filtro de estoque baixo só aplica se busca vazia (padrão busca universal)
    const matchesLowStock = !lowStockOnly || searchQuery ? true : isLowStockForActiveStock(item);
    // Filtro de presença: quando há um local selecionado e NÃO há busca ativa,
    // mostra só os materiais presentes naquele local.
    // Com busca ativa, a busca é universal (ignora presença — [[feedback_busca_universal_telas_listagem]]).
    const matchesPresence =
      !resolvedStockId || searchQuery
        ? true
        : getScopedPresence(item.id, resolvedStockId);
    // Filtro de acesso por local: enquanto carrega, não esconde nada (evita flash).
    const matchesAccessible = canReadItem(item);
    const matchesArchived = showArchived ? true : !item.archived_at;
    return !invalidStockContext && matchesSearch && matchesCategory && matchesGroup && matchesLowStock && matchesPresence && matchesAccessible && matchesArchived;
  });

  // Enriquece cada item com effectiveQty (saldo do local ativo) para que a
  // ordenação pela coluna "Quantidade" bata com o que a coluna exibe.
  const filteredItemsWithEffectiveQty = filteredItems.map((item) => ({
    ...item,
    quantity: getItemQty(item),
  }));
  const { sortedItems, sortConfig, handleSort } = useTableSort(filteredItemsWithEffectiveQty);
  const pagination = useDataPagination(sortedItems);

  // Categorias presentes nos itens (filtro legado)
  const categories = Array.from(
    new Set(items.map((i) => i.category).filter((c): c is string => Boolean(c && c.trim()))),
  ).sort();

  const formatCurrency = (value: number) => formatMoney(value, currency, locale);
  const formatQuantity = (value: number, unit: string | null | undefined) =>
    `${formatNumber(value, locale, { maximumFractionDigits: 4 })} ${unit?.trim() || t.unitFallback}`;

  const requireSpecificStock = () => {
    toast({
      title: generalStockUi.selectTitle,
      description: generalStockUi.selectDescription,
    });
  };

  const handleEdit = (item: InventoryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!canWrite) return;
    setEditingItem(item);
    setDialogOpen(true);
  };

  const handleArchiveClick = (item: InventoryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!canWrite) return;
    if (item.archived_at) {
      setArchived.mutate({ id: item.id, archived: false });
      return;
    }
    setItemToArchive(item);
    setArchiveDialogOpen(true);
  };

  /** Abre o dialog de transferência a partir do menu de ações (origem = activeStockId normal). */
  const handleTransferClick = (item: InventoryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!canWrite) return;
    setTransferFromStockId(null);
    setTransferItem(item);
    setTransferOpen(true);
  };

  /** Abre o dialog de transferência a partir de atalho de presença bloqueada,
   *  pré-selecionando fromStockId como origem. */
  const handleTransferFromBlockedStock = (item: InventoryItem, fromStockId: string) => {
    if (!canWrite || !visibleStockIds.has(fromStockId)) return;
    setTransferFromStockId(fromStockId);
    setTransferItem(item);
    setTransferOpen(true);
  };

  const handleInlineMovement = (item: InventoryItem, type: InlineMovementType, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!canWrite) return;
    setInlineMovementItem(item);
    setInlineMovementType(type);
    setInlineMovementOpen(true);
  };

  const handleRemoveFromLocation = (item: InventoryItem) => {
    if (canWrite && resolvedStockId) setLocalRemoval({ item, stockId: resolvedStockId });
  };

  const confirmLocalRemoval = async () => {
    if (!localRemoval || !canWrite || !stockLevelsLoaded) return;
    try {
      await removeFromStock.mutateAsync({ inventoryId: localRemoval.item.id, stockId: localRemoval.stockId });
      setLocalRemoval(null);
      toast({ title: 'Material removido deste local', description: 'O cadastro e o histórico continuam disponíveis nos demais locais.' });
    } catch {
      // A mutation canônica apresenta a orientação sem códigos internos.
    }
  };

  const handleConfirmArchive = async () => {
    if (canWrite && itemToArchive) {
      const allowNonzeroBalance = getGeneralQuantity(itemToArchive.id) !== 0;
      try {
        await setArchived.mutateAsync({
          id: itemToArchive.id,
          archived: true,
          allowNonzeroBalance,
        });
        setItemToArchive(null);
        setArchiveDialogOpen(false);
      } catch {
        // A mutation apresenta a trava operacional; o diálogo fica aberto.
      }
    }
  };

  const handleDialogClose = (open: boolean) => {
    setDialogOpen(open);
    if (!open) setEditingItem(null);
  };

  const openNewItem = () => {
    if (!canWrite) return;
    if (isGeneralStockView) {
      requireSpecificStock();
      return;
    }
    setEditingItem(null);
    setDialogOpen(true);
  };

  const openConfigurator = (stockId: string) => {
    if (!canWrite || !visibleStockIds.has(stockId)) return;
    setConfiguratorStockId(stockId);
    setConfiguratorOpen(true);
  };

  const selectStockContext = (stockId: string) => {
    setActiveStockId(stockId);
    if (isStockCompact) setStockDetailOpen(true);
  };

  const openExport = (format: ExportFormat) => {
    setExportFormat(format);
    setExportOpen(true);
  };

  const handleExportConfirm = async (
    selected: InventoryItem[],
    selectedColumns: InventoryExportColumnId[],
  ) => {
    const activeStock = stocks.find((s) => s.id === resolvedStockId);
    const rows = selected.map((i) => {
      const qty = isGeneralStockView
        ? getGeneralQuantity(i.id)
        : resolvedStockId
        ? getQuantityForStock(i.id, resolvedStockId)
        : 0;
      const min = resolvedStockId
        ? getMinQuantityForStock(i.id, resolvedStockId)
        : null;
      return {
        name: i.name,
        description: i.description ?? null,
        sku: i.sku ?? null,
        fiscal_ncm: i.fiscal_ncm ?? null,
        category: i.category ?? null,
        quantity: qty,
        min_quantity: min,
        unit: i.unit ?? null,
        cost_price: i.cost_price ?? null,
        sale_price: i.sale_price ?? null,
      };
    });
    const title = t.export.reportTitle;
    try {
      if (exportFormat === 'excel') {
        await generateInventoryExcel({
          title,
          rows,
          selectedColumns,
          locale,
          currency,
          stockName: isGeneralStockView ? generalStockUi.label : activeStock?.name,
          timezone,
        });
      } else {
        await generateInventoryReportPdf({
          company: companySettings,
          whiteLabel: whiteLabelEnabled,
          title,
          rows,
          selectedColumns,
          locale,
          currency,
          stockName: isGeneralStockView ? generalStockUi.label : activeStock?.name,
          timezone,
        });
      }
    } catch (err) {
      console.error('Falha ao exportar estoque:', err);
      toast({
        variant: 'destructive',
        title: t.export.errorTitle,
        description: t.export.errorDescription,
      });
    }
  };

  const exportDropdown = (compact = false) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl" aria-label={t.ariaLabels.exportStock}>
            <FileDown className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="gap-1 min-h-11 rounded-xl">
            <FileDown className="h-4 w-4" /> {t.actions.export} <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem
          onClick={() => openExport('pdf')}
          className="gap-2 cursor-pointer focus:bg-info focus:text-white hover:bg-info hover:text-white"
        >
          <FileText className="h-4 w-4" /> PDF
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openExport('excel')}
          className="gap-2 cursor-pointer focus:bg-success focus:text-white hover:bg-success hover:text-white"
        >
          <FileSpreadsheet className="h-4 w-4" /> Excel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  // Local específico: catálogo presente naquele local. Geral: catálogo que a
  // RPC de acesso autorizou. As quantidades consolidadas abaixo vêm SOMENTE de
  // `stockLevels`, já filtrado por RLS, nunca de `inventory.quantity`.
  const accessibleInventoryItems = items.filter((i) => {
    if (i.archived_at) return false;
    const accessible = accessibleIds.has(i.id) && !invalidStockContext;
    return accessible;
  });
  const activeStockItems = accessibleInventoryItems.filter((i) => {
    return isGeneralStockView || !resolvedStockId
      ? true
      : getScopedPresence(i.id, resolvedStockId);
  });
  const activeStatTotalItems = activeStockItems.length;
  const activeStatTotalValue = activeStockItems.reduce((acc, i) => {
    const qty = getItemQty(i);
    return acc + qty * (i.cost_price ?? 0);
  }, 0);
  const activeStatLowStock = activeStockItems.filter(isLowStockForActiveStock).length;
  const generalLowStockCount = accessibleInventoryItems.filter((item) => getGeneralLowCount(item.id) > 0).length;
  const stockNavigationItems = stocks.map((stock) => {
    const stockItems = accessibleInventoryItems.filter((item) => getScopedPresence(item.id, stock.id));
    const lowStockCount = stockItems.filter((item) => {
      const minimum = getMinQuantityForStock(item.id, stock.id);
      return minimum !== null && getQuantityForStock(item.id, stock.id) < minimum;
    }).length;
    return {
      id: stock.id,
      name: stock.name,
      groupLabel: pdvEnabled
        ? stock.purpose === 'pdv' ? t.stocks.groupStore : t.stocks.groupOperational
        : null,
      purpose: stock.purpose,
      isDefault: stock.is_default === true,
      itemCount: stockItems.length,
      lowStockCount,
    };
  });
  const activeStock = stocks.find((stock) => stock.id === resolvedStockId) ?? null;

  const pluralized = (count: number, singular: string, plural: string) =>
    count === 1 ? singular : plural.replace('{count}', String(count));
  const stockNavigatorLabels = {
    title: generalStockUi.locationsTitle,
    available: (count: number) => pluralized(count, generalStockUi.availableOne, generalStockUi.availableMany),
    consolidated: generalStockUi.consolidated,
    items: (count: number) => pluralized(count, generalStockUi.itemOne, generalStockUi.itemMany),
    lowStock: (count: number) => pluralized(count, generalStockUi.lowOne, generalStockUi.lowMany),
    configure: generalStockUi.configure,
  };

  // O card de KPI mobile (StatCarousel) tem largura fixa (~112px) e imprime o
  // valor em fonte grande sem truncar — "R$ 12.345,67" estoura a pílula. No
  // mobile usamos notação compacta ("R$ 12 mil") só para esse valor; desktop
  // (grid com mais espaço) mantém o formato completo.
  const investedDisplay = isMobile
    ? new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        notation: 'compact',
        maximumFractionDigits: 0,
      }).format(activeStatTotalValue)
    : formatMoney(activeStatTotalValue, currency, locale);

  const statItems = [
    {
      key: 'total',
      label: t.stats.totalItems,
      count: activeStatTotalItems,
      icon: <Boxes className="h-4 w-4" />,
      accentColor: 'hsl(var(--primary))',
    },
    {
      key: 'cost',
      label: t.stats.invested,
      count: activeStatTotalValue,
      displayValue: investedDisplay,
      icon: <DollarSign className="h-4 w-4" />,
      accentColor: 'hsl(var(--info))',
    },
    {
      key: 'low',
      label: t.stats.lowStock,
      count: activeStatLowStock,
      icon: <AlertTriangle className="h-4 w-4" />,
      accentColor: 'hsl(var(--warning))',
    },
  ];

  const activeFilterCount =
    (searchQuery ? 1 : 0) +
    (categoryFilter.length > 0 ? 1 : 0) +
    (groupFilter.length > 0 ? 1 : 0) +
    (lowStockOnly ? 1 : 0) +
    (showArchived ? 1 : 0);

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter([]);
    setGroupFilter([]);
    setLowStockOnly(false);
    setShowArchived(false);
  };

  const filterContent = (
    <>
      {/* Filtro de estoque baixo */}
      <div className="space-y-2">
        <label
          htmlFor="inventory-low-stock-only"
          className="flex items-center gap-2.5 cursor-pointer w-full text-left"
        >
          <Checkbox
            id="inventory-low-stock-only"
            checked={lowStockOnly}
            onCheckedChange={(v) => setLowStockOnly(!!v)}
          />
          <span className="text-sm font-medium flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
            {t.filters.lowStockOnly}
          </span>
        </label>
      </div>
      <div className="space-y-2">
        <label
          htmlFor="inventory-show-archived"
          className="flex w-full cursor-pointer items-center gap-2.5 text-left"
        >
          <Checkbox
            id="inventory-show-archived"
            checked={showArchived}
            onCheckedChange={(value) => setShowArchived(!!value)}
          />
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Archive className="h-3.5 w-3.5" />
            {archiveUi.show}
          </span>
        </label>
      </div>
      {groups.length > 0 && (
        <FilterCheckboxGroup
          label={t.groupFilter.label}
          options={groups.map((g) => ({
            value: g.id,
            label: g.name,
            color: g.color ?? undefined,
          }))}
          selected={groupFilter}
          onChange={setGroupFilter}
          emptyLabel={t.groupFilter.empty}
        />
      )}
      {categories.length > 0 && (
        <FilterCheckboxGroup
          label={t.filters.category}
          options={categories.map((cat) => ({ value: cat, label: cat }))}
          selected={categoryFilter}
          onChange={setCategoryFilter}
          emptyLabel={t.filters.categoryEmpty}
        />
      )}
    </>
  );

  // Há filtros disponíveis (inclui low-stock toggle)
  const hasAnyFilter = true;

  // Navegação principal horizontal em todas as larguras. No mobile usamos
  // rótulos curtos para preservar leitura sem comprimir as abas.
  const inventoryTabs = [
    { value: 'estoque', label: storeContext ? 'Produtos' : t.tabs.current, icon: Boxes },
    { value: 'locais', label: 'Locais', icon: Package },
    { value: 'historico', label: isMobile ? t.tabs.kardexShort : t.tabs.kardex, icon: History },
    { value: 'compras', label: isMobile ? t.tabs.purchasesShort : t.tabs.purchases, icon: ShoppingCart },
    { value: 'inventarios', label: t.tabs.inventories, icon: ClipboardList },
    { value: 'posicao', label: isMobile ? t.tabs.positionShort : t.tabs.position, icon: BarChart3 },
    { value: 'relatorio', label: t.tabs.report, icon: FileSpreadsheet },
  ].filter(tab => allowedTabs.includes(tab.value));

  // Subabas dos depósitos dentro da aba Estoque Atual — mobile renderiza pílulas
  // próprias com flex-wrap (ver bloco isMobile abaixo); desktop usa abas underline.

  // Botões Importar XML e Configurações — ficam no canto superior direito do header (sempre)
  const headerRightButtons = (
    <div className="flex flex-wrap items-center gap-1.5">
      {storeContext && <TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild><Button variant="outline" className="h-9 w-9 shrink-0 sm:w-auto sm:px-3" aria-label="Abrir gestão completa" onClick={() => navigate('/estoque')}><ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Abrir gestão completa</span></Button></TooltipTrigger><TooltipContent>Abrir gestão completa</TooltipContent></Tooltip></TooltipProvider>}
      {!storeContext && canManage && <><Button
        variant="outline"
        className="h-9 w-9 lg:w-auto lg:px-3 shrink-0 rounded-xl gap-1.5"
        aria-label={t.ariaLabels.importXml}
        onClick={() => setNfeImportOpen(true)}
      >
        <FileUp className="h-4 w-4 shrink-0" />
        <span className="hidden lg:inline">{t.actions.importXml}</span>
      </Button>
      <Button
        variant="outline"
        className="h-9 w-9 lg:w-auto lg:px-3 shrink-0 rounded-xl gap-1.5"
        onClick={() => setSettingsOpen(true)}
        aria-label={t.actions.settings}
      >
        <Settings className="h-4 w-4 shrink-0" />
        <span className="hidden lg:inline">{t.actions.settings}</span>
      </Button></>}
    </div>
  );

  // Ícone de alerta abaixo do mínimo com tooltip
  const LowStockIcon = ({ item }: { item: InventoryItem }) => {
    const qty = getItemQty(item);
    const min = getItemMinQty(item);
    const lowLocations = isGeneralStockView ? getGeneralLowCount(item.id) : 0;
    if (isGeneralStockView ? lowLocations === 0 : min === null || qty >= min) return null;
    const tooltip = isGeneralStockView
      ? `${lowLocations} ${lowLocations === 1 ? generalStockUi.belowOne : generalStockUi.belowMany}`
      : t.lowStockTooltip
        .replace('{qty}', formatQuantity(qty, item.unit))
        .replace('{min}', formatQuantity(min ?? 0, item.unit));
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="shrink-0 cursor-help" tabIndex={0} aria-label={tooltip}>
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </span>
          </TooltipTrigger>
          <TooltipContent side="right">
            {tooltip}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  return (
    <div
      className={cn(
        'space-y-6 min-w-0 w-full max-w-full overflow-x-hidden',
        // FAB (só na aba "estoque") flutua a h-12 (48px) a partir de 96px do
        // fundo — sem folga extra, ele cobre o nome do último material da
        // lista. pb-40 (160px) garante que a última linha fique sempre visível
        // acima do botão.
        isMobile && (activeTab === 'estoque' ? 'pb-40' : 'pb-24'),
      )}
    >
      <MobilePageHeader
        title={storeContext ? 'Estoque da loja' : t.header.title}
        subtitle={storeContext ? 'Produtos e saldos da loja.' : t.header.subtitle}
        icon={Package}
        actions={headerRightButtons}
        compactOnMobile
      />

      <MobilePillTabs
        variant="underline"
        level="screen"
        className="mx-0"
        tabs={inventoryTabs.map((tab) => {
          const Icon = tab.icon;
          return {
            value: tab.value,
            label: tab.label,
            icon: <Icon className="h-4 w-4" />,
          };
        })}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      <div className="min-w-0">

        {/* ===================== ABA: ESTOQUE ATUAL ===================== */}
        {isLoading ? <div role="status" className="space-y-3"><p className="text-sm text-muted-foreground">Carregando estoque...</p><Skeleton className="h-32 w-full" /></div> : dataError ? <div role="alert" className="space-y-3"><p>Não foi possível confirmar os locais e saldos. Atualize a página e tente novamente.</p><Button variant="outline" onClick={() => { window.location.reload(); }}>Tentar novamente</Button></div> : invalidStockContext ? <EmptyState icon={<Package className="h-10 w-10" />} title="Local indisponível" description="Este local não pertence a este contexto ou seu acesso mudou. Selecione um local autorizado para continuar." /> : null}
        {!isLoading && !dataError && invalidStockContext && <Button variant="outline" onClick={() => setActiveStockId(GENERAL_STOCK_VIEW)}>Ver locais disponíveis</Button>}
        {!isLoading && !dataError && !invalidStockContext && activeTab === 'locais' && <StockLocationsTab stocks={stocks} context={context} pdvEnabled={pdvEnabled} canManage={canManage} selectedId={resolvedStockId} onSelect={setActiveStockId} onConfigure={openConfigurator} />}
        {!isLoading && !dataError && !invalidStockContext && stocks.length === 0 && activeTab === 'estoque' && <div className="space-y-3"><EmptyState icon={<Package className="h-10 w-10" />} title={storeContext ? 'Nenhum local de loja disponível' : 'Nenhum local de estoque disponível'} description={canManage ? 'Crie um local para cadastrar produtos e organizar seus saldos.' : 'Peça ao administrador acesso a um local.'} />{canManage && <Button onClick={() => setActiveTab('locais')}>Gerenciar locais</Button>}</div>}
        {!isLoading && !dataError && !invalidStockContext && stocks.length > 0 && activeTab === 'estoque' && (
          <div
            className={cn(
              'grid min-w-0 items-start gap-4',
              stocks.length > 0 && !isStockCompact && 'xl:grid-cols-[17rem_minmax(0,1fr)]',
            )}
          >
            {stocks.length > 0 && (!isStockCompact || !stockDetailOpen) && (
              <StockLocationNavigator
                generalId={GENERAL_STOCK_VIEW}
                generalLabel={generalStockUi.label}
                generalItemCount={accessibleInventoryItems.length}
                generalLowStockCount={generalLowStockCount}
                items={stockNavigationItems}
                selectedId={isGeneralStockView ? GENERAL_STOCK_VIEW : resolvedStockId ?? GENERAL_STOCK_VIEW}
                labels={stockNavigatorLabels}
                onSelect={selectStockContext}
                onConfigure={canWrite ? openConfigurator : undefined}
                className={cn(
                  isStockCompact && 'mx-auto w-full max-w-2xl',
                  !isStockCompact && 'sticky top-4',
                )}
              />
            )}

            {(!isStockCompact || stockDetailOpen || stocks.length === 0) && (
              <div className="min-w-0 space-y-4">
                {isStockCompact && stocks.length > 0 && (
                  <div className="flex min-w-0 items-center gap-2 border-b pb-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setStockDetailOpen(false)}
                      className="h-9 shrink-0 gap-1.5 px-2"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      {generalStockUi.backToLocations}
                    </Button>
                    <span className="min-w-0 border-l pl-3 text-sm font-semibold">
                      {isGeneralStockView ? generalStockUi.label : activeStock?.name}
                    </span>
                  </div>
                )}

                <StatCarousel items={statItems} loading={isLoading} variant="saturated" />

            {/* No mobile a busca continua em uma faixa própria para preservar
                alvos de toque. No desktop ela divide o cabeçalho do detalhe. */}
            {isMobile && (
              <MobileListToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder={t.search.placeholderShort}
                trailing={exportDropdown(true)}
              >
                {hasAnyFilter && (
                  <FilterSheet
                    triggerLabel={t.filters.button}
                    activeCount={activeFilterCount}
                    onClear={clearFilters}
                    triggerClassName="h-10"
                  >
                    {filterContent}
                  </FilterSheet>
                )}
              </MobileListToolbar>
            )}

            {/* Lista */}
            {isMobile ? (
              <>
                {isLoading ? (
                  <div className="space-y-2">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <EmptyState
                    icon={<Package className="h-12 w-12" />}
                    title={
                      searchQuery || categoryFilter.length > 0 || groupFilter.length > 0 || lowStockOnly || showArchived
                        ? t.empty.noneFoundTitle
                        : t.empty.noneTitle
                    }
                    description={
                      searchQuery || categoryFilter.length > 0 || groupFilter.length > 0 || lowStockOnly || showArchived
                        ? t.empty.noneFoundDescription
                        : t.empty.noneDescriptionMobile
                    }
                  />
                ) : (
                  <>
                    <div className="rounded-xl border bg-card overflow-hidden">
                      {pagination.paginatedItems.map((item) => {
                        const qty = getItemQty(item);
                        const min = getItemMinQty(item);
                        const belowMin = isLowStockForActiveStock(item);
                        const itemGroup = groups.find((g) => g.id === item.group_id);

                        const itemActions: ItemAction[] = !canWrite ? [] : item.archived_at ? [
                          {
                            key: 'restore',
                            label: archiveUi.restore,
                            icon: <ArchiveRestore className="h-4 w-4" />,
                            onClick: () => handleArchiveClick(item),
                          },
                        ] : [
                          {
                            key: 'view',
                            label: t.rowActions.view,
                            icon: <Eye className="h-4 w-4" />,
                            onClick: () => handleEdit(item),
                          },
                          ...(canWrite
                            ? [
                                {
                                  key: 'edit',
                                  label: t.rowActions.edit,
                                  icon: <Edit className="h-4 w-4" />,
                                  variant: 'edit' as const,
                                  onClick: () => handleEdit(item),
                                },
                                {
                                  key: 'entrada',
                                  label: t.rowActions.registerEntrada,
                                  icon: <TrendingUp className="h-4 w-4" />,
                                  onClick: () => handleInlineMovement(item, 'entrada'),
                                },
                                {
                                  key: 'saida',
                                  label: t.rowActions.registerSaida,
                                  icon: <TrendingDown className="h-4 w-4" />,
                                  onClick: () => handleInlineMovement(item, 'saida'),
                                },
                              ]
                            : []),
                          ...(canWrite && stocks.length > 1
                            ? [{
                                key: 'transfer',
                                label: t.rowActions.transfer,
                                icon: <ArrowRightLeft className="h-4 w-4" />,
                                onClick: () => handleTransferClick(item),
                              }]
                            : []),
                          ...(resolvedStockId ? [{
                            key: 'remove-local', label: 'Remover deste local',
                            icon: <MapPinOff className="h-4 w-4" />, variant: 'destructive' as const,
                            onClick: () => handleRemoveFromLocation(item),
                          }] : []),
                          {
                            key: 'archive',
                            label: archiveUi.archive,
                            icon: <Trash2 className="h-4 w-4" />,
                            variant: 'destructive' as const,
                            onClick: () => handleArchiveClick(item),
                          },
                        ];

                        const subtitleParts: string[] = [];
                        if (itemGroup) subtitleParts.push(itemGroup.name);
                        else if (item.category) subtitleParts.push(item.category);
                        subtitleParts.push(formatQuantity(qty, item.unit));
                        if (isGeneralStockView) {
                          const lowLocations = getGeneralLowCount(item.id);
                          if (lowLocations > 0) {
                            subtitleParts.push(
                              `${lowLocations} ${lowLocations === 1 ? generalStockUi.belowOne : generalStockUi.belowMany}`,
                            );
                          }
                        } else if (min !== null) {
                          subtitleParts.push(`${t.minShort} ${formatQuantity(min, item.unit)}`);
                        }

                        return (
                          <MobileListItem
                            key={item.id}
                            onClick={!canWrite || item.archived_at ? undefined : () => handleEdit(item)}
                            actions={itemActions}
                            leading={
                              <InventoryItemThumbnail
                                name={item.name}
                                imageUrl={item.image_url}
                                accentColor={itemGroup?.color}
                              />
                            }
                            title={
                              <div className="flex min-w-0 items-start gap-2 whitespace-normal">
                                <span className="min-w-0 line-clamp-2 leading-5" title={item.name}>{item.name}</span>
                                {item.sku && (
                                  <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                                    {item.sku}
                                  </span>
                                )}
                                {belowMin && (
                                  <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                                )}
                                {item.archived_at && (
                                  <Badge className="bg-foreground text-background">{archiveUi.archived}</Badge>
                                )}
                              </div>
                            }
                            subtitle={subtitleParts.join(' · ')}
                            trailing={
                              belowMin ? (
                                <Badge
                                  variant="destructive"
                                  className="text-[10px] px-2 py-0.5 whitespace-nowrap"
                                >
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                  {t.badge.low}
                                </Badge>
                              ) : undefined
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
                )}
              </>
            ) : (
              <Card>
                <CardHeader className="space-y-0 border-b p-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <CardTitle className="flex min-w-[10rem] max-w-[13rem] flex-1 items-center gap-2 text-xl leading-tight">
                      <Package className="h-5 w-5 shrink-0" />
                      <span className="min-w-0 break-words">
                        {isGeneralStockView ? generalStockUi.label : activeStock?.name ?? t.cardTitle}
                      </span>
                    </CardTitle>
                    <SearchField
                      containerClassName="min-w-[11rem] max-w-[18rem] flex-[1.4]"
                      placeholder={t.search.placeholderShort}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      actions={hasAnyFilter ? (
                        <FilterButton
                          activeCount={activeFilterCount}
                          onClear={clearFilters}
                          embedded
                        >
                          {filterContent}
                        </FilterButton>
                      ) : undefined}
                    />
                    <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                      {exportDropdown(true)}
                      {canWrite && <Button
                        className="h-10 gap-2 bg-primary px-3 text-primary-foreground hover:bg-primary/90"
                        onClick={openNewItem}
                      >
                        <Plus className="h-4 w-4" />
                        {t.actions.register}
                      </Button>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  {isLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <EmptyState
                      size="compact"
                      icon={<Package className="h-12 w-12" />}
                      title={
                        searchQuery || categoryFilter.length > 0 || groupFilter.length > 0 || lowStockOnly || showArchived
                          ? t.empty.noneFoundTitle
                          : t.empty.noneTitle
                      }
                      description={
                        searchQuery || categoryFilter.length > 0 || groupFilter.length > 0 || lowStockOnly || showArchived
                          ? t.empty.noneFoundDescription
                          : t.empty.noneDescriptionDesktop
                      }
                    />
                  ) : (
                    <>
                      <div className="overflow-x-auto [container-type:inline-size]">
                        <TooltipProvider delayDuration={250}>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <SortableTableHead sortKey="name" sortConfig={sortConfig} onSort={handleSort}>{t.table.name}</SortableTableHead>
                              <SortableTableHead sortKey="sku" sortConfig={sortConfig} onSort={handleSort}>{t.table.sku}</SortableTableHead>
                              <SortableTableHead sortKey="category" sortConfig={sortConfig} onSort={handleSort}>{t.table.category}</SortableTableHead>
                              <SortableTableHead
                                sortKey="quantity"
                                sortConfig={sortConfig}
                                onSort={handleSort}
                                className="w-24 min-w-[6rem] whitespace-nowrap px-2 text-right"
                              >
                                {t.table.quantity}
                              </SortableTableHead>
                              <TableHead className="text-right">{t.table.minQty}</TableHead>
                              <SortableTableHead sortKey="cost_price" sortConfig={sortConfig} onSort={handleSort} className="text-right">{t.table.costUnit}</SortableTableHead>
                              <TableHead className="sticky right-0 z-10 w-[100px] bg-card text-right">{t.table.actions}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {pagination.paginatedItems.map((item) => {
                              const qty = getItemQty(item);
                              const min = getItemMinQty(item);
                              const belowMin = isLowStockForActiveStock(item);
                              const itemGroup = groups.find((g) => g.id === item.group_id);
                              return (
                                <TableRow key={item.id}>
                                  <TableCell className="font-medium">
                                    <div className="flex min-h-10 w-[clamp(8rem,25cqw,20rem)] items-center gap-2.5">
                                      <InventoryItemThumbnail
                                        name={item.name}
                                        imageUrl={item.image_url}
                                        accentColor={itemGroup?.color}
                                        className="h-9 w-9"
                                      />
                                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                        <LowStockIcon item={item} />
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span tabIndex={0} className="min-w-0 flex-1 line-clamp-2 cursor-help break-words rounded-sm leading-5 outline-none focus-visible:ring-1 focus-visible:ring-ring">{item.name}</span>
                                          </TooltipTrigger>
                                          <TooltipPortal>
                                            <TooltipContent side="right" align="center" sideOffset={10} collisionPadding={16} className="max-w-[min(24rem,calc(100vw-2rem))] whitespace-normal break-words [overflow-wrap:anywhere]">
                                              {item.name}
                                            </TooltipContent>
                                          </TooltipPortal>
                                        </Tooltip>
                                        {item.archived_at && (
                                          <Badge className="bg-foreground text-background">{archiveUi.archived}</Badge>
                                        )}
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="whitespace-nowrap text-muted-foreground">{item.sku || '-'}</TableCell>
                                  <TableCell>
                                    {itemGroup ? (
                                      <div className="flex items-center gap-1.5">
                                        <div
                                          className="h-2.5 w-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: itemGroup.color ?? '#6B7280' }}
                                        />
                                        <Badge variant="secondary">{itemGroup.name}</Badge>
                                      </div>
                                    ) : item.category ? (
                                      <Badge variant="secondary">{item.category}</Badge>
                                    ) : null}
                                  </TableCell>
                                  <TableCell className="w-24 min-w-[6rem] whitespace-nowrap px-2 text-right tabular-nums">
                                    <span className={belowMin ? 'text-destructive font-semibold' : ''}>
                                      {formatNumber(qty, locale, { maximumFractionDigits: 4 })}
                                    </span>
                                    {' '}{item.unit || t.unitFallback}
                                  </TableCell>
                                  <TableCell className="text-right text-muted-foreground">
                                    {isGeneralStockView
                                      ? generalStockUi.perLocation
                                      : min !== null
                                        ? formatQuantity(min, item.unit)
                                        : '-'}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {item.cost_price ? formatCurrency(item.cost_price) : '-'}
                                  </TableCell>
                                  <TableCell className="sticky right-0 bg-card text-right">
                                    <RowActionsMenu
                                      actions={!canWrite ? [] : [
                                        ...(!item.archived_at && canWrite
                                          ? [
                                              { label: t.rowActions.edit, icon: Edit, variant: 'edit' as const, onClick: () => handleEdit(item) },
                                              { label: t.rowActions.registerEntrada, icon: TrendingUp, variant: 'default' as const, onClick: () => handleInlineMovement(item, 'entrada') },
                                              { label: t.rowActions.registerSaida, icon: TrendingDown, variant: 'default' as const, onClick: () => handleInlineMovement(item, 'saida') },
                                            ]
                                          : []),
                                        ...(!item.archived_at && canWrite && stocks.length > 1
                                          ? [{ label: t.rowActions.transfer, icon: ArrowRightLeft, variant: 'default' as const, onClick: () => handleTransferClick(item) }]
                                          : []),
                                        ...(!item.archived_at && resolvedStockId ? [{
                                          label: 'Remover deste local', icon: MapPinOff, variant: 'delete' as const,
                                          onClick: () => handleRemoveFromLocation(item),
                                        }] : []),
                                        item.archived_at
                                          ? { label: archiveUi.restore, icon: ArchiveRestore, variant: 'default', onClick: () => handleArchiveClick(item) }
                                          : { label: archiveUi.archive, icon: Trash2, variant: 'delete', onClick: () => handleArchiveClick(item) },
                                      ]}
                                    />
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                        </TooltipProvider>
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
                  )}
                </CardContent>
              </Card>
            )}
              </div>
            )}
          </div>
        )}

        {/* ===================== ABA: HISTÓRICO (KARDEX) ===================== */}
        {!storeContext && !isLoading && !dataError && !invalidStockContext && activeTab === 'historico' && <InventoryKardexTab />}

        {/* ===================== ABA: COMPRAS DE MATERIAL ===================== */}
        {!storeContext && !isLoading && !dataError && !invalidStockContext && activeTab === 'compras' && (
          <MaterialPurchasesTab openNewOnMount={inventoryNavigation?.openNewPurchase === true} />
        )}

        {/* ===================== ABA: INVENTÁRIOS ===================== */}
        {!storeContext && !isLoading && !dataError && !invalidStockContext && activeTab === 'inventarios' && <InventoryCountsTab />}

        {/* ===================== ABA: POSIÇÃO DE ESTOQUE ===================== */}
        {!storeContext && !isLoading && !dataError && !invalidStockContext && activeTab === 'posicao' && <StockPositionTab />}

        {/* ===================== ABA: RELATÓRIOS (COMPRAS + CURVA ABC) ===================== */}
        {!storeContext && !isLoading && !dataError && !invalidStockContext && activeTab === 'relatorio' && <InventoryReportsTab />}
      </div>

      {/* FAB mobile-only (só na aba de estoque) */}
      {canWrite && isMobile && activeTab === 'estoque' && stockDetailOpen && (
        <FABButton
          icon={<Plus className="h-5 w-5" />}
          label={t.actions.fabLabel}
          onClick={openNewItem}
        />
      )}

      {/* Form Dialog (criar/editar material) */}
      <InventoryFormDialog
        open={dialogOpen && canWrite && (!!editingItem || !!resolvedStockId)}
        onOpenChange={handleDialogClose}
        item={editingItem}
        activeStockId={resolvedStockId}
        quantityStockIds={stocks.map(stock => stock.id)}
        onOpenTransfer={handleTransferFromBlockedStock}
      />

      {/* Dialog de transferência entre depósitos */}
      <StockTransferDialog
        open={transferOpen && canWrite && !!resolvedStockId}
        onOpenChange={(v) => {
          setTransferOpen(v);
          if (!v) { setTransferItem(null); setTransferFromStockId(null); }
        }}
        item={transferItem}
        activeStockId={resolvedStockId}
        initialFromStockId={transferFromStockId}
      />

      {/* Dialog de configurações (grupos + depósitos) */}
      <InventorySettingsDialog open={settingsOpen && canManage} onOpenChange={setSettingsOpen} />

      {/* Importação via XML de NF-e */}
      <NfeImportDialog open={nfeImportOpen && canWrite} onOpenChange={setNfeImportOpen} />

      {/* Seleção de materiais p/ exportar */}
      <InventoryExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        format={exportFormat}
        items={activeStockItems}
        onConfirm={handleExportConfirm}
        activeStockId={isGeneralStockView ? GENERAL_STOCK_VIEW : resolvedStockId}
        getQuantityForStock={(inventoryId, stockId) =>
          stockId === GENERAL_STOCK_VIEW
            ? getGeneralQuantity(inventoryId)
            : getQuantityForStock(inventoryId, stockId)
        }
      />

      {/* Movimentação inline (entrada/saída) */}
      <InlineMovementDialog
        open={inlineMovementOpen && canWrite && !!resolvedStockId}
        onOpenChange={(v) => {
          setInlineMovementOpen(v);
          if (!v) setInlineMovementItem(null);
        }}
        item={inlineMovementItem}
        movementType={inlineMovementType}
        activeStockId={resolvedStockId}
      />

      {/* Configurador de itens por local (engrenagem na pill) */}
      {canWrite && configuratorOpen && configuratorStockId && stocks.find((s) => s.id === configuratorStockId) && (
        <StockConfiguratorDialog
          open={configuratorOpen}
          onOpenChange={(v) => {
            setConfiguratorOpen(v);
            if (!v) setConfiguratorStockId(null);
          }}
          stock={stocks.find((s) => s.id === configuratorStockId)!}
          onOpenTransfer={handleTransferFromBlockedStock}
        />
      )}

      <AlertDialog open={!!localRemoval} onOpenChange={(open) => { if (!open && !removeFromStock.isPending) setLocalRemoval(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover material deste local</AlertDialogTitle>
            <AlertDialogDescription>
              Remover “{localRemoval?.item.name}” de “{stocks.find((stock) => stock.id === localRemoval?.stockId)?.name}”? O cadastro, o histórico e os outros locais serão preservados.
              {localRemoval && getQuantityForStock(localRemoval.item.id, localRemoval.stockId) !== 0 ? ' Transfira ou registre a saída do saldo deste local antes de remover.' : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeFromStock.isPending}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" disabled={!stockLevelsLoaded || removeFromStock.isPending || !localRemoval || getQuantityForStock(localRemoval.item.id, localRemoval.stockId) !== 0} onClick={() => void confirmLocalRemoval()}>
              {removeFromStock.isPending ? 'Removendo…' : 'Remover deste local'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Arquivamento preserva Kardex, compras, reservas e relatórios. */}
      <AlertDialog
        open={archiveDialogOpen && canWrite}
        onOpenChange={(open) => {
          if (!setArchived.isPending) setArchiveDialogOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{archiveUi.title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  {archiveUi.description.replace('{name}', itemToArchive?.name ?? '')}
                </p>
                {itemToArchive && getGeneralQuantity(itemToArchive.id) !== 0 && (
                  <div className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                    <p>
                      {archiveUi.balanceWarning.replace(
                        '{balance}',
                        formatQuantity(getGeneralQuantity(itemToArchive.id), itemToArchive.unit),
                      )}
                    </p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={setArchived.isPending}>{archiveUi.cancel}</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={setArchived.isPending || !itemToArchive}
              onClick={() => void handleConfirmArchive()}
            >
              {setArchived.isPending
                ? archiveUi.confirming
                : itemToArchive && getGeneralQuantity(itemToArchive.id) !== 0
                  ? archiveUi.confirmWithBalance
                  : archiveUi.confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
