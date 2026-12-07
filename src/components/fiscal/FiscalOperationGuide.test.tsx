import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FiscalOperationGuide } from './FiscalOperationGuide';

vi.mock('@/contexts/AppLocaleContext', () => ({
  useAppLocaleContext: () => ({
    locale: 'pt-br',
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
  }),
}));

function openGuide(context: React.ComponentProps<typeof FiscalOperationGuide>['context']) {
  const view = render(<FiscalOperationGuide context={context} />);
  fireEvent.click(screen.getByRole('button', { name: /Como funciona/ }));
  return view;
}

describe('FiscalOperationGuide', () => {
  it('explica o fluxo real de NF-e até os documentos autorizados', () => {
    openGuide('nfe');
    expect(screen.getAllByText('Crie a NF-e')).toHaveLength(2);
    expect(screen.getAllByText('Envie à SEFAZ')).toHaveLength(2);
    expect(screen.getAllByText(/XML e o DANFE/)).toHaveLength(2);
  });

  it('mantém recebidas limitado a sincronização, manifestação e vínculos existentes', () => {
    const { container } = openGuide('received');
    expect(screen.getAllByText('Registre a manifestação')).toHaveLength(2);
    expect(screen.getAllByText('Vincule à operação')).toHaveLength(2);
    expect(container.textContent).not.toMatch(/CC-e|inutiliza|exportação contábil/i);
  });

  it('explica comparação e ajuste rastreável do estoque fiscal', () => {
    openGuide('inventory');
    expect(screen.getAllByText('Compare os saldos')).toHaveLength(2);
    expect(screen.getAllByText('Ajuste com evidência')).toHaveLength(2);
    expect(screen.getAllByText(/sem apagar o histórico/)).toHaveLength(2);
  });

  it('preserva layouts próprios para desktop e mobile com os quatro passos', () => {
    const { container } = openGuide('nfse');
    expect(screen.getAllByText(/Passo [1-4]/)).toHaveLength(8);
    expect(container.querySelector('.md\\:flex')).not.toBeNull();
    expect(container.querySelector('.md\\:hidden')).not.toBeNull();
  });
});
