import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calculateProposalTotals, createProposalUnit } from '@/lib/publicProposal';
import { ProposalReferral } from './ProposalReferral';
import { ProposalPrice } from './ProposalPrice';

const totals = calculateProposalTotals([createProposalUnit('Matriz', 'start')], [{ code: 'start', price: 547 }], [], 0, { monthlyDiscount: { mode: 'amount', value: 150 } });
const props = { totals, billingPeriod: 'annual' as const, units: [{ id: 'matriz', nome: 'Matriz', planLabel: 'Start', users: 2 }], pricesHidden: false, isLoading: false, onBack: vi.fn() };
afterEach(cleanup);

describe('apresentação da indicação Dominex', () => {
  it('mostra a mesma base do resumo e separa a economia extra do desconto comercial', () => {
    const { unmount } = render(<ProposalPrice totals={totals} period="annual" />);
    expect(screen.getByText('R$ 6.564,00')).toHaveProperty('tagName', 'S');
    expect(screen.getByText('R$ 3.811,20')).toBeInTheDocument();
    expect(screen.getByText('R$ 2.752,80')).toBeInTheDocument();
    unmount();
    render(<ProposalReferral {...props} />);
    const referred = within(screen.getByRole('region', { name: 'Seu indicado' }));
    expect(referred.getByText('R$ 6.564,00')).toHaveProperty('tagName', 'S');
    expect(referred.getByText('R$ 3.811,20', { selector: 'dd' })).toBeInTheDocument();
    expect(referred.getByText('R$ 3.430,08')).toBeInTheDocument();
    expect(referred.getByText('R$ 3.133,92').parentElement).toHaveTextContent('Seu indicado economiza');
    expect(referred.getByText('R$ 381,12')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Sua assinatura'), { target: { value: 'monthly' } });
    expect(screen.getByText('R$ 182,62')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar meu plano' }));
    expect(props.onBack).toHaveBeenCalledOnce();
  });
  it('oculta os preços, créditos e saldo mesmo depois de trocar ciclos', () => {
    const { container } = render(<ProposalReferral {...props} pricesHidden />);
    fireEvent.change(screen.getByLabelText('Sua assinatura'), { target: { value: 'monthly' } });
    expect(container.textContent).not.toMatch(/R\$|381,12|182,62/);
    expect(screen.getByText(/Valores ocultos/)).toBeInTheDocument();
  });
  it('aguarda o catálogo e orienta quando não há assinatura', () => {
    const { container, rerender } = render(<ProposalReferral {...props} isLoading />);
    expect(screen.getByRole('status', { name: 'Calculando benefícios da indicação' })).toBeInTheDocument();
    expect(container.textContent).not.toContain('R$');
    rerender(<ProposalReferral {...props} totals={calculateProposalTotals([], [], [], 0)} />);
    expect(screen.getByRole('status')).toHaveTextContent('Monte um plano com valor de assinatura');
    expect(screen.queryByLabelText('Sua assinatura')).not.toBeInTheDocument();
  });
});
