export interface InventoryReportRow {
  name: string;
  description: string | null;
  sku: string | null;
  fiscal_ncm: string | null;
  category: string | null;
  quantity: number | null;
  /** Estoque mínimo definido para este item no local exportado. */
  min_quantity?: number | null;
  unit: string | null;
  cost_price: number | null;
  sale_price: number | null;
}

export const INVENTORY_EXPORT_COLUMN_IDS = [
  'name',
  'description',
  'sku',
  'ncm',
  'category',
  'quantity',
  'unit',
  'minQuantity',
  'costUnit',
  'saleUnit',
  'total',
] as const;

export type InventoryExportColumnId = (typeof INVENTORY_EXPORT_COLUMN_IDS)[number];

export const DEFAULT_INVENTORY_EXPORT_COLUMNS: readonly InventoryExportColumnId[] =
  INVENTORY_EXPORT_COLUMN_IDS;

interface InventoryReportLabels {
  colName: string;
  colDescription: string;
  colSku: string;
  colNcm: string;
  colCategory: string;
  colQty: string;
  colUnit: string;
  colMinQty: string;
  colCostUnit: string;
  colSaleUnit: string;
  colTotal: string;
}

export interface InventoryExportColumnDefinition {
  id: InventoryExportColumnId;
  label: string;
  excelWidth: number;
  align: 'left' | 'center' | 'right';
  kind: 'text' | 'number' | 'money';
}

const COLUMN_CONFIG: Record<
  InventoryExportColumnId,
  Omit<InventoryExportColumnDefinition, 'id' | 'label'> & { labelKey: keyof InventoryReportLabels }
> = {
  name: { labelKey: 'colName', excelWidth: 32, align: 'left', kind: 'text' },
  description: { labelKey: 'colDescription', excelWidth: 40, align: 'left', kind: 'text' },
  sku: { labelKey: 'colSku', excelWidth: 16, align: 'left', kind: 'text' },
  ncm: { labelKey: 'colNcm', excelWidth: 14, align: 'left', kind: 'text' },
  category: { labelKey: 'colCategory', excelWidth: 20, align: 'left', kind: 'text' },
  quantity: { labelKey: 'colQty', excelWidth: 12, align: 'right', kind: 'number' },
  unit: { labelKey: 'colUnit', excelWidth: 10, align: 'center', kind: 'text' },
  minQuantity: { labelKey: 'colMinQty', excelWidth: 12, align: 'right', kind: 'number' },
  costUnit: { labelKey: 'colCostUnit', excelWidth: 14, align: 'right', kind: 'money' },
  saleUnit: { labelKey: 'colSaleUnit', excelWidth: 14, align: 'right', kind: 'money' },
  total: { labelKey: 'colTotal', excelWidth: 16, align: 'right', kind: 'money' },
};

export function getInventoryExportColumnDefinitions(
  labels: InventoryReportLabels,
  selected: readonly InventoryExportColumnId[] = DEFAULT_INVENTORY_EXPORT_COLUMNS,
): InventoryExportColumnDefinition[] {
  const selectedSet = new Set(selected);
  return INVENTORY_EXPORT_COLUMN_IDS.filter((id) => selectedSet.has(id)).map((id) => {
    const config = COLUMN_CONFIG[id];
    return {
      id,
      label: labels[config.labelKey],
      excelWidth: config.excelWidth,
      align: config.align,
      kind: config.kind,
    };
  });
}

export function getInventoryExportRawValue(
  row: InventoryReportRow,
  columnId: InventoryExportColumnId,
): string | number | null {
  switch (columnId) {
    case 'name': return row.name || '';
    case 'description': return row.description || '';
    case 'sku': return row.sku || '';
    case 'ncm': return row.fiscal_ncm || '';
    case 'category': return row.category || '';
    case 'quantity': return row.quantity ?? 0;
    case 'unit': return row.unit || '';
    case 'minQuantity': return row.min_quantity ?? null;
    case 'costUnit': return row.cost_price ?? null;
    case 'saleUnit': return row.sale_price ?? null;
    case 'total': return (row.quantity ?? 0) * (row.cost_price ?? 0);
  }
}
