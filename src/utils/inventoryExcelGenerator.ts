import type { LocaleCode } from '@/lib/i18n/locales';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatMoney } from '@/lib/format';
import { todayInTz } from '@/lib/timezone';
import {
  DEFAULT_INVENTORY_EXPORT_COLUMNS,
  getInventoryExportColumnDefinitions,
  getInventoryExportRawValue,
  type InventoryExportColumnId,
  type InventoryReportRow,
} from '@/utils/inventoryExportColumns';

/**
 * Gera um `.xlsx` do Estoque com as mesmas colunas do PDF.
 *
 * O `xlsx` (SheetJS) é importado de forma lazy (`await import`) pra não pesar o
 * bundle inicial — só carrega quando o usuário confirma "Exportar Excel".
 */

interface GenerateInventoryExcelParams {
  title: string;
  rows: InventoryReportRow[];
  /** Colunas do relatório, na ordem canônica definida para Estoque. */
  selectedColumns?: readonly InventoryExportColumnId[];
  /** Locale do usuário (de useAppLocaleContext). */
  locale: LocaleCode;
  /** Código ISO 4217 da moeda da empresa (ex.: 'BRL', 'USD'). */
  currency: string;
  /** Nome do local de estoque exportado (opcional). */
  stockName?: string | null;
  /**
   * Fuso IANA DA EMPRESA (`useAppLocaleContext().timezone`). Rótulo de exibição
   * (nome do arquivo) — não toca saldo/kardex. Vazio/inválido cai em
   * America/Sao_Paulo via `todayInTz`.
   */
  timezone?: string | null;
}

export async function generateInventoryExcel({
  title,
  rows,
  selectedColumns = DEFAULT_INVENTORY_EXPORT_COLUMNS,
  locale,
  currency,
  stockName,
  timezone,
}: GenerateInventoryExcelParams): Promise<void> {
  const XLSX = await import('xlsx');
  const tr = MESSAGES[locale].app.inventory.report;
  const columns = getInventoryExportColumnDefinitions(tr, selectedColumns);

  if (columns.length === 0) return;

  const fmtCurrency = (v: number) => formatMoney(v, currency, locale);

  let totalEstoque = 0;
  for (const r of rows) {
    totalEstoque += (r.quantity || 0) * (r.cost_price || 0);
  }

  const aoa: (string | number | null)[][] = [];

  // Cabeçalho do arquivo
  aoa.push([title]);
  if (stockName) {
    aoa.push([`${tr.stockLabel ?? 'Local'}: ${stockName}`]);
  }
  aoa.push([tr.excelTotalLabel, fmtCurrency(totalEstoque)]);
  aoa.push([]);

  // Cabeçalho da tabela
  const headerRow = columns.map((column) => column.label);
  aoa.push(headerRow);

  // Índice da linha de dados (para colorir depois)
  const dataStartRow = aoa.length; // 0-based index of first data row

  const belowMinRows: number[] = [];

  for (const r of rows) {
    const qty = r.quantity || 0;
    const isBelowMin = r.min_quantity != null && qty < r.min_quantity;
    const dataRow = columns.map((column) => getInventoryExportRawValue(r, column.id));
    if (isBelowMin) belowMinRows.push(aoa.length);
    aoa.push(dataRow);
  }

  const totalColumnIndex = columns.findIndex((column) => column.id === 'total');
  if (totalColumnIndex >= 0) {
    aoa.push([]);
    const footerRow: (string | number)[] = new Array(headerRow.length).fill('');
    footerRow[totalColumnIndex] = totalEstoque;
    if (totalColumnIndex > 0) footerRow[totalColumnIndex - 1] = tr.footerGrandTotal;
    aoa.push(footerRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Destaque vermelho nas linhas abaixo do mínimo
  for (const rowIdx of belowMinRows) {
    for (let c = 0; c < headerRow.length; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: rowIdx, c });
      if (ws[cellRef]) {
        ws[cellRef].s = {
          font: { color: { rgb: 'B91C1C' } },
          fill: { fgColor: { rgb: 'FEF2F2' }, patternType: 'solid' },
        };
      }
    }
  }

  // Larguras de coluna
  ws['!cols'] = columns.map((column) => ({ wch: column.excelWidth }));

  // Merge do título
  const titleMergeEnd = headerRow.length - 1;
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: titleMergeEnd } }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, tr.excelSheetName);

  const slug = title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-');
  XLSX.writeFile(wb, `${slug}-${todayInTz(timezone)}.xlsx`);
}
