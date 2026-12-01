import { useMemo, useState, useEffect } from 'react';
import { FileText, FileSpreadsheet } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { InventoryItem } from '@/hooks/useInventory';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import {
  DEFAULT_INVENTORY_EXPORT_COLUMNS,
  getInventoryExportColumnDefinitions,
  type InventoryExportColumnId,
  type InventoryReportRow,
} from '@/utils/inventoryExportColumns';

export type ExportFormat = 'pdf' | 'excel';

interface InventoryExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Formato escolhido no dropdown — define qual gerador roda na confirmação. */
  format: ExportFormat | null;
  items: InventoryItem[];
  /** Recebe os itens e as colunas marcadas pra gerar o relatório. */
  onConfirm: (selected: InventoryItem[], columns: InventoryExportColumnId[]) => void;
  /** Local de estoque ativo (resolvedStockId). Quando informado, o badge exibe a
   *  quantidade desse local em vez da soma global. */
  activeStockId?: string | null;
  /** Resolver de quantidade por item/local — vem do hook useInventory. */
  getQuantityForStock?: (itemId: string, stockId: string) => number;
}

export function InventoryExportDialog({
  open,
  onOpenChange,
  format,
  items,
  onConfirm,
  activeStockId,
  getQuantityForStock,
}: InventoryExportDialogProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.inventory.exportDialog;
  const reportLabels = MESSAGES[locale].app.inventory.report;
  // Conjunto de IDs marcados. Todos marcados por padrão ao abrir.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedColumns, setSelectedColumns] = useState<Set<InventoryExportColumnId>>(
    new Set(DEFAULT_INVENTORY_EXPORT_COLUMNS),
  );

  useEffect(() => {
    if (open) {
      setSelectedIds(new Set(items.map((i) => i.id)));
      setSelectedColumns(new Set(DEFAULT_INVENTORY_EXPORT_COLUMNS));
    }
  }, [open, items]);

  const allSelected = items.length > 0 && selectedIds.size === items.length;
  const selectedCount = selectedIds.size;
  const allColumnsSelected = selectedColumns.size === DEFAULT_INVENTORY_EXPORT_COLUMNS.length;
  const selectedColumnCount = selectedColumns.size;
  const columnDefinitions = useMemo(
    () => getInventoryExportColumnDefinitions(reportLabels),
    [reportLabels],
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(items.map((i) => i.id)));
  const clearAll = () => setSelectedIds(new Set());

  const toggleColumn = (id: InventoryExportColumnId) => {
    setSelectedColumns((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllColumns = () => setSelectedColumns(new Set(DEFAULT_INVENTORY_EXPORT_COLUMNS));
  const clearAllColumns = () => setSelectedColumns(new Set());

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.id)),
    [items, selectedIds],
  );

  const confirmLabel = format === 'excel' ? t.exportExcel : t.exportPdf;
  const ConfirmIcon = format === 'excel' ? FileSpreadsheet : FileText;

  const handleConfirm = () => {
    if (selectedItems.length === 0 || selectedColumns.size === 0) return;
    const columns = DEFAULT_INVENTORY_EXPORT_COLUMNS.filter((id) => selectedColumns.has(id));
    onConfirm(selectedItems, columns);
    onOpenChange(false);
  };

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={t.title}
      description={t.description}
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            {selectedCount !== 1
              ? t.selectedCountPlural
                  .replace('{selected}', String(selectedCount))
                  .replace('{total}', String(items.length))
              : t.selectedCount
                  .replace('{selected}', String(selectedCount))
                  .replace('{total}', String(items.length))}
          </span>
          <Button
            onClick={handleConfirm}
            disabled={selectedCount === 0 || selectedColumnCount === 0}
            className="min-h-11 w-full gap-2 rounded-xl bg-foreground text-background hover:bg-foreground/90 hover:text-background focus-visible:ring-foreground sm:w-auto"
          >
            <ConfirmIcon className="h-4 w-4" />
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <section aria-labelledby="inventory-export-columns" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="inventory-export-columns" className="text-sm font-semibold">{t.columnsTitle}</h3>
              <p className="text-xs text-muted-foreground">
                {t.columnsSelected.replace('{count}', String(selectedColumnCount))}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg focus-visible:ring-foreground"
                onClick={selectAllColumns}
                disabled={allColumnsSelected}
              >
                {t.selectAllColumns}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg focus-visible:ring-foreground"
                onClick={clearAllColumns}
                disabled={selectedColumnCount === 0}
              >
                {t.clearAllColumns}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 rounded-xl border bg-card p-3 sm:grid-cols-3">
            {columnDefinitions.map((column) => (
              <label
                key={column.id}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted/50"
              >
                <Checkbox
                  checked={selectedColumns.has(column.id)}
                  onCheckedChange={() => toggleColumn(column.id)}
                  aria-label={column.label}
                  className="border-foreground data-[state=checked]:bg-foreground data-[state=checked]:text-background focus-visible:ring-foreground"
                />
                <span className="min-w-0 break-words">{column.label}</span>
              </label>
            ))}
          </div>
          {selectedColumnCount === 0 ? (
            <p role="alert" className="text-sm text-destructive">{t.selectColumnWarning}</p>
          ) : null}
        </section>

        <section aria-labelledby="inventory-export-materials" className="space-y-3">
          <h3 id="inventory-export-materials" className="text-sm font-semibold">{t.materialsTitle}</h3>
        {/* Ações em massa */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg focus-visible:ring-foreground"
            onClick={selectAll}
            disabled={allSelected}
          >
            {t.selectAll}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg focus-visible:ring-foreground"
            onClick={clearAll}
            disabled={selectedCount === 0}
          >
            {t.clearAll}
          </Button>
        </div>

        {/* Lista de materiais com checkbox */}
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t.noneToExport}
          </p>
        ) : (
          <div className="rounded-xl border bg-card divide-y">
            {items.map((item) => {
              const checked = selectedIds.has(item.id);
              const sub: string[] = [];
              if (item.sku) sub.push(item.sku);
              if (item.category) sub.push(item.category);
              return (
                <label
                  key={item.id}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors',
                    'hover:bg-muted/50',
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggle(item.id)}
                    aria-label={`${t.selectAll.split(' ')[0]} ${item.name}`}
                    className="border-foreground data-[state=checked]:bg-foreground data-[state=checked]:text-background focus-visible:ring-foreground"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    {sub.length > 0 && (
                      <p className="truncate text-xs text-muted-foreground">{sub.join(' • ')}</p>
                    )}
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-[11px]">
                    {activeStockId && getQuantityForStock
                      ? getQuantityForStock(item.id, activeStockId)
                      : (item.quantity ?? 0)}{' '}
                    {item.unit || 'un'}
                  </Badge>
                </label>
              );
            })}
          </div>
        )}
        </section>
      </div>
    </ResponsiveModal>
  );
}

// Re-export para compatibilidade com chamadores existentes
export type { InventoryReportRow };
export type { InventoryExportColumnId };
