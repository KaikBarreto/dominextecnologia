import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { InventoryItem } from '@/hooks/useInventory';
import { DEFAULT_INVENTORY_EXPORT_COLUMNS } from '@/utils/inventoryExportColumns';
import { InventoryExportDialog } from './InventoryExportDialog';

vi.mock('@/contexts/AppLocaleContext', () => ({
  useAppLocaleContext: () => ({ locale: 'pt-br' }),
}));

vi.mock('@/hooks/use-mobile', () => ({
  useIsCompact: () => false,
}));

const items = [
  {
    id: 'material-1',
    name: 'Cabo flexível',
    description: 'Cabo de cobre flexível 2,5 mm²',
    sku: 'CAB-25',
    unit: 'm',
    quantity: 12,
  },
  {
    id: 'material-2',
    name: 'Disjuntor',
    sku: 'DIS-32',
    unit: 'un',
    quantity: 4,
  },
] as InventoryItem[];

describe('InventoryExportDialog', () => {
  it('abre com todas as colunas marcadas, incluindo descrição e NCM', async () => {
    render(
      <InventoryExportDialog
        open
        onOpenChange={() => undefined}
        format="pdf"
        items={items}
        onConfirm={() => undefined}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(`${DEFAULT_INVENTORY_EXPORT_COLUMNS.length} colunas selecionadas`)).toBeInTheDocument();
    });
    expect(screen.getByRole('checkbox', { name: 'Descrição' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'NCM' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'NCM' })).toHaveClass(
      'data-[state=checked]:bg-foreground',
      'data-[state=checked]:text-background',
    );
    expect(screen.getByRole('button', { name: 'Exportar PDF' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Exportar PDF' })).toHaveClass(
      'bg-foreground',
      'text-background',
    );
  });

  it('bloqueia a exportação sem coluna e envia somente as colunas escolhidas', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <InventoryExportDialog
        open
        onOpenChange={onOpenChange}
        format="excel"
        items={items}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Selecione ao menos uma coluna');
    expect(screen.getByRole('button', { name: 'Exportar Excel' })).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'NCM' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));

    expect(onConfirm).toHaveBeenCalledWith(items, ['ncm']);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
