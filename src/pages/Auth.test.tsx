import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Auth from './Auth';

const { signInWithPassword, registerSession, toast } = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  registerSession: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false, signInWithGoogle: vi.fn() }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { signInWithPassword, signOut: vi.fn().mockResolvedValue({ error: null }) },
    rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
    from: () => ({ select: () => ({ eq: () => ({ neq: async () => ({ data: [] }) }) }) }),
  },
}));
vi.mock('@/lib/postLogin', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/postLogin')>(),
  bootstrapPostLoginSession: registerSession,
  findRecentOtherSessions: vi.fn().mockResolvedValue([]),
  resolvePostLoginRedirect: vi.fn(),
}));
vi.mock('@/integrations/supabase/authStorage', () => ({
  clearStoredAuthSession: vi.fn(),
  setAuthSessionPersistence: vi.fn(),
}));
vi.mock('@/lib/pwa', () => ({ clearCachesAndReload: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/auth/LoginShowcase', () => ({ LoginShowcase: () => null }));
vi.mock('@/components/layout/SystemFooter', () => ({ SystemFooter: () => null }));
vi.mock('@/components/i18n/LanguageSelector', () => ({ default: () => null }));
vi.mock('@/lib/trackUsage', () => ({ trackUsage: vi.fn() }));

async function submitLogin() {
  render(<MemoryRouter><Auth /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'comercial@example.com' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-ficticia' } });
  fireEvent.click(screen.getByRole('button', { name: /^Entrar$/ }));
}

describe('Auth: erros no login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal('ResizeObserver', class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('mostra orientação de conexão e libera nova tentativa quando o login lança erro de rede', async () => {
    signInWithPassword.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await submitLogin();

    expect(await screen.findByRole('alert')).toHaveTextContent('Verifique sua rede e tente novamente.');
    await waitFor(() => expect(screen.getByRole('button', { name: /^Entrar$/ })).toBeEnabled());
    expect(registerSession).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('também trata a conexão interrompida ao concluir uma autenticação válida', async () => {
    signInWithPassword.mockResolvedValueOnce({ data: { user: { id: 'usuario-ficticio' } }, error: null });
    registerSession.mockRejectedValueOnce(new TypeError('Load failed'));
    await submitLogin();

    expect(await screen.findByRole('alert')).toHaveTextContent('Verifique sua rede e tente novamente.');
    expect(toast).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Entrar$/ })).toBeEnabled();
  });

  it('explica credenciais inválidas quando o Auth só retorna um código', async () => {
    signInWithPassword.mockResolvedValueOnce({ data: {}, error: { code: 'invalid_credentials' } });
    await submitLogin();

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou senha incorretos.');
    expect(registerSession).not.toHaveBeenCalled();
  });
});
