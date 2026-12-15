import { describe, expect, it } from 'vitest';
import { mapGotrueError } from '../authErrorMessages';
import { ptBr } from '@/lib/i18n/messages/pt-br';

const dict = ptBr.auth.gotrueErrors;

describe('mapGotrueError', () => {
  it.each([
    { code: 'invalid_credentials' },
    new Error('Invalid login credentials'),
  ])('orienta a revisar as credenciais sem depender da mensagem do servidor: %o', (error) => {
    expect(mapGotrueError(error, dict)).toBe(dict.invalidCredentials);
  });

  it('identifica e-mail não confirmado pelo código do Auth', () => {
    expect(mapGotrueError({ code: 'email_not_confirmed' }, dict)).toBe(dict.emailNotConfirmed);
  });

  it.each([
    { status: 429 },
    { code: 'over_request_rate_limit' },
    { code: 'over_email_send_rate_limit' },
    { code: 'over_sms_send_rate_limit' },
    new Error('For security purposes, you can only request this after 60 seconds.'),
  ])('explica o bloqueio temporário de tentativas: %o', (error) => {
    expect(mapGotrueError(error, dict)).toBe(dict.rateLimited);
  });

  it.each([
    new TypeError('Failed to fetch'),
    new TypeError('Load failed'),
    new TypeError('Network error'),
    new TypeError('fetch failed'),
    { name: 'AuthRetryableFetchError', status: 0 },
  ])('identifica falhas de conexão, inclusive as lançadas durante o login: %o', (error) => {
    expect(mapGotrueError(error, dict)).toBe(dict.networkError);
  });

  it.each([
    null,
    undefined,
    { status: 500, message: 'Internal server error querying auth.users' },
    new Error('permission denied for table active_sessions'),
  ])('preserva o fallback localizado sem expor detalhes internos: %o', (error) => {
    expect(mapGotrueError(error, dict)).toBe(dict.generic);
  });
});
