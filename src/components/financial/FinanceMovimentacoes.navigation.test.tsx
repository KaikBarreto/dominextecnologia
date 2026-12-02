import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  accounts: [] as Array<Record<string, unknown>>,
  accountsLoading: false,
  isMobile: false,
}));

vi.mock('@/hooks/use-mobile', () => ({
  useIsMobile: () => mocks.isMobile,
  useIsCompact: () => false,
}));
vi.mock('@/contexts/AppLocaleContext', () => ({
  useAppLocaleContext: () => ({ locale: 'pt-br', currency: 'BRL' }),
}));
vi.mock('@/hooks/useFinancialAccounts', () => ({
  useFinancialAccounts: () => ({
    accounts: mocks.accounts,
    balances: Object.fromEntries(mocks.accounts.map((account) => [account.id, 0])),
    cardBillTotals: {},
    isLoading: mocks.accountsLoading,
    canManageBankAccounts: true,
    deleteAccount: { mutateAsync: vi.fn() },
    transfer: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/useCanManageFinanceTransactions', () => ({
  useCanManageFinanceTransactions: () => true,
}));
vi.mock('@/hooks/useRecalculateBills', () => ({
  useRecalculateBills: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useUserPreferences', () => ({
  useUserPreferences: () => ({
    includeCardPurchasesInMovements: false,
    setIncludeCardPurchasesInMovements: vi.fn(),
  }),
}));

vi.mock('./TransactionListPanel', () => ({
  TransactionListPanel: ({ title }: { title: string }) => <div data-testid="transaction-list">{title}</div>,
}));
vi.mock('./AccountFormDialog', () => ({
  AccountFormDialog: ({ open, defaultType }: { open: boolean; defaultType: string }) => open ? (
    <div role="dialog" aria-label={defaultType === 'cartao' ? 'Cadastro de cartão' : 'Cadastro de conta'}>
      {defaultType}
    </div>
  ) : null,
}));
vi.mock('./AdjustBalanceDialog', () => ({
  AdjustBalanceDialog: ({ open, account }: { open: boolean; account?: { name?: string } | null }) => open ? (
    <div role="dialog" aria-label={`Ajustar saldo de ${account?.name ?? 'conta'}`} />
  ) : null,
}));
vi.mock('./CreditCardBillPanel', () => ({ CreditCardBillPanel: () => null }));
vi.mock('./TransferFormDialog', () => ({ TransferFormDialog: () => null }));
vi.mock('./ImportSpreadsheetDialog', () => ({ ImportSpreadsheetDialog: () => null }));
vi.mock('./BankInstitutionCombobox', () => ({ BankLogo: () => null }));
vi.mock('@/components/reconciliation/ReconciliationTab', () => ({
  ReconciliationTab: ({ onBack, backLabel }: { onBack?: () => void; backLabel?: string }) => (
    <div>
      <h3>Fluxo de conciliação OFX</h3>
      <button type="button" onClick={onBack}>{backLabel}</button>
    </div>
  ),
}));

import { FinanceMovimentacoes } from './FinanceMovimentacoes';

function renderMovements() {
  return render(
    <FinanceMovimentacoes
      transactions={[]}
      allTransactions={[]}
      isLoading={false}
      onNew={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn().mockResolvedValue(undefined)}
    />,
  );
}

describe('FinanceMovimentacoes — ações de contas e conciliação', () => {
  beforeEach(() => {
    mocks.accounts = [];
    mocks.accountsLoading = false;
    mocks.isMobile = false;
  });

  it('mantém a conta sistêmica sem criação manual e permite cadastrar banco e cartão', () => {
    renderMovements();

    expect(screen.getByLabelText('0 contas de dinheiro em espécie')).toBeInTheDocument();
    expect(screen.getByLabelText('0 contas bancárias')).toBeInTheDocument();
    expect(screen.getByLabelText('0 cartões')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Novo caixa de dinheiro em espécie' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Nova conta bancária' }));
    expect(screen.getByRole('dialog', { name: 'Cadastro de conta' })).toHaveTextContent('banco');

    fireEvent.click(screen.getByRole('button', { name: 'Novo cartão de crédito' }));
    expect(screen.getByRole('dialog', { name: 'Cadastro de cartão' })).toHaveTextContent('cartao');
  });

  it('mantém dinheiro físico, contas bancárias e cartões em grupos distintos', async () => {
    mocks.accounts = [
      { id: 'cash-1', name: 'Cofre da loja', type: 'caixa', is_active: true, initial_balance: 0 },
      { id: 'bank-1', name: 'Itaú', type: 'banco', is_active: true, initial_balance: 0 },
      { id: 'card-1', name: 'Visa', type: 'cartao', is_active: true, initial_balance: 0 },
    ];
    renderMovements();

    expect(screen.getByText('Dinheiro em espécie / Cofre')).toBeInTheDocument();
    expect(screen.getByText('Contas Bancárias')).toBeInTheDocument();
    expect(screen.getByText('Cartões')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cofre da loja Saldo/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Itaú Saldo/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Visa Fatura/ })).toBeInTheDocument();
    const cashActions = screen.getByRole('button', { name: 'Ações de Cofre da loja' });
    expect(cashActions).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ações de Itaú' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ações de Visa' })).toBeInTheDocument();

    cashActions.focus();
    fireEvent.keyDown(cashActions, { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: 'Ajustar saldo' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Transferir' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Excluir' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Ajustar saldo' }));
    expect(screen.getByRole('dialog', { name: 'Ajustar saldo de Cofre da loja' })).toBeInTheDocument();
  });

  it('abre a conciliação por ação principal e retorna à visão geral', () => {
    renderMovements();

    expect(screen.queryByRole('button', { name: 'Conciliação' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conciliação bancária (OFX)' }));

    expect(screen.getByText('Fluxo de conciliação OFX')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para Visão geral' }));

    expect(screen.getByTestId('transaction-list')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Conciliação bancária (OFX)' })).toBeInTheDocument();
  });

  it('mantém a entrada e o retorno da conciliação acessíveis no mobile', () => {
    mocks.isMobile = true;
    renderMovements();

    fireEvent.click(screen.getByRole('button', { name: 'Conciliação bancária (OFX)' }));

    expect(screen.getByText('Fluxo de conciliação OFX')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para Visão geral' }));
    expect(screen.getByTestId('transaction-list')).toBeInTheDocument();
  });

  it('não apresenta vazio durante o carregamento da lista de contas', () => {
    mocks.accountsLoading = true;
    renderMovements();

    expect(screen.getByRole('status', { name: 'Carregando contas e cartões' })).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma conta encontrada.')).not.toBeInTheDocument();
  });

  it('retorna da conciliação para a conta previamente selecionada', () => {
    mocks.accounts = [{
      id: 'account-1',
      name: 'Banco Dominex',
      type: 'banco',
      is_active: true,
      initial_balance: 0,
      color: '#0f172a',
    }];
    renderMovements();

    fireEvent.click(screen.getByRole('button', { name: /Banco Dominex Saldo/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conciliação bancária (OFX)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para Banco Dominex' }));

    expect(screen.getByTestId('transaction-list')).toHaveTextContent('Banco Dominex');
  });
});
