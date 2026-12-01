import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INVENTORY_EXPORT_COLUMNS,
  getInventoryExportColumnDefinitions,
  getInventoryExportRawValue,
  type InventoryReportRow,
} from './inventoryExportColumns';

const labels = {
  colName: 'Nome',
  colDescription: 'Descrição',
  colSku: 'SKU',
  colNcm: 'NCM',
  colCategory: 'Categoria',
  colQty: 'Qtd.',
  colUnit: 'Un.',
  colMinQty: 'Mín.',
  colCostUnit: 'Custo unit.',
  colSaleUnit: 'Venda unit.',
  colTotal: 'Valor total',
};

const row: InventoryReportRow = {
  name: 'Cabo flexível',
  description: 'Cabo de cobre flexível 2,5 mm²',
  sku: 'CAB-25',
  fiscal_ncm: '85444900',
  category: 'Elétrica',
  quantity: 12,
  min_quantity: 3,
  unit: 'm',
  cost_price: 4.5,
  sale_price: 8,
};

describe('inventory export columns', () => {
  it('inclui descrição e NCM no conjunto padrão e na posição canônica', () => {
    expect(DEFAULT_INVENTORY_EXPORT_COLUMNS).toContain('description');
    expect(DEFAULT_INVENTORY_EXPORT_COLUMNS).toContain('ncm');
    expect(getInventoryExportColumnDefinitions(labels).map((column) => column.id)).toEqual([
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
    ]);
  });

  it('mantém a ordem canônica mesmo quando a seleção chega fora de ordem', () => {
    const columns = getInventoryExportColumnDefinitions(labels, ['total', 'ncm', 'description', 'name']);
    expect(columns.map((column) => column.id)).toEqual(['name', 'description', 'ncm', 'total']);
    expect(columns.map((column) => column.label)).toEqual(['Nome', 'Descrição', 'NCM', 'Valor total']);
  });

  it('retorna os valores de descrição, NCM e total para os geradores', () => {
    expect(getInventoryExportRawValue(row, 'description')).toBe('Cabo de cobre flexível 2,5 mm²');
    expect(getInventoryExportRawValue(row, 'ncm')).toBe('85444900');
    expect(getInventoryExportRawValue(row, 'total')).toBe(54);
  });

  it('preserva preços ausentes como nulos', () => {
    const withoutPrices = { ...row, cost_price: null, sale_price: null };
    expect(getInventoryExportRawValue(withoutPrices, 'costUnit')).toBeNull();
    expect(getInventoryExportRawValue(withoutPrices, 'saleUnit')).toBeNull();
  });
});
