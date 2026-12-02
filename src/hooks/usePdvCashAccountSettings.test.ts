import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn() },
}));

vi.mock('@/hooks/pdvReportCache', () => ({
  usePdvAuthorizedQueryScope: () => ({ ready: false, key: ['pending'] }),
}));

import { projectPdvCashAccountSettings } from './usePdvCashAccountSettings';

describe('projectPdvCashAccountSettings', () => {
  it('projeta a única conta sistêmica e os caixas abertos', () => {
    expect(projectPdvCashAccountSettings({
      selected_account: { id: 'cash-1', name: 'Dinheiro em espécie / Cofre' },
      accounts: [
        { id: 'cash-1', name: 'Dinheiro em espécie / Cofre' },
      ],
      open_sessions: 2,
    })).toEqual({
      selectedAccount: { id: 'cash-1', name: 'Dinheiro em espécie / Cofre' },
      accounts: [
        { id: 'cash-1', name: 'Dinheiro em espécie / Cofre' },
      ],
      openSessions: 2,
    });
  });

  it('aceita empresa ainda sem conta escolhida', () => {
    expect(projectPdvCashAccountSettings({
      selected_account: null,
      accounts: [],
      open_sessions: '0',
    })).toEqual({ selectedAccount: null, accounts: [], openSessions: 0 });
  });

  it('falha fechado quando o servidor não confirma as opções ou as sessões', () => {
    expect(() => projectPdvCashAccountSettings({ accounts: null, open_sessions: 0 })).toThrow('Não foi possível carregar');
    expect(() => projectPdvCashAccountSettings({ accounts: [], open_sessions: -1 })).toThrow('Não foi possível confirmar');
  });
});
