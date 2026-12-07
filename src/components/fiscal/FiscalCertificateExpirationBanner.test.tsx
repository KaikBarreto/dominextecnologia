import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FiscalCertificateExpirationBanner,
} from './FiscalCertificateExpirationBanner';
import { getFiscalCertificateExpirationState } from './fiscalCertificateExpiration';

vi.mock('@/contexts/AppLocaleContext', () => ({
  useAppLocaleContext: () => ({
    locale: 'pt-br',
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
  }),
}));

const NOW = Date.parse('2026-12-06T12:00:00.000Z');

function renderBanner(expiresAt: string, overrides: Partial<React.ComponentProps<typeof FiscalCertificateExpirationBanner>> = {}) {
  const onOpenSettings = vi.fn();
  const view = render(
    <FiscalCertificateExpirationBanner
      companyId="company-1"
      certificateRef="certificate-1"
      expiresAt={expiresAt}
      onOpenSettings={onOpenSettings}
      now={NOW}
      {...overrides}
    />,
  );
  return { ...view, onOpenSettings };
}

describe('getFiscalCertificateExpirationState', () => {
  it('ignora datas ausentes, inválidas e certificados fora da janela de 30 dias', () => {
    expect(getFiscalCertificateExpirationState(null, NOW)).toBeNull();
    expect(getFiscalCertificateExpirationState('data-invalida', NOW)).toBeNull();
    expect(getFiscalCertificateExpirationState('2027-01-20T12:00:00.000Z', NOW)).toBeNull();
  });

  it('classifica aviso, risco crítico e vencimento sem arredondar um dia para baixo', () => {
    expect(getFiscalCertificateExpirationState('2026-12-26T12:00:00.000Z', NOW)).toMatchObject({
      band: 'warning',
      daysRemaining: 20,
    });
    expect(getFiscalCertificateExpirationState('2026-12-13T11:59:59.000Z', NOW)).toMatchObject({
      band: 'critical',
      daysRemaining: 7,
    });
    expect(getFiscalCertificateExpirationState('2026-12-06T11:59:59.000Z', NOW)).toMatchObject({
      band: 'expired',
      daysRemaining: 0,
    });
  });
});

describe('FiscalCertificateExpirationBanner', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('não renderiza sem certificado nem fora da janela de aviso', () => {
    const { rerender } = renderBanner('2027-01-20T12:00:00.000Z');
    expect(screen.queryByRole('alert')).toBeNull();

    rerender(
      <FiscalCertificateExpirationBanner
        companyId="company-1"
        certificateRef={null}
        expiresAt="2026-12-26T12:00:00.000Z"
        onOpenSettings={() => {}}
        now={NOW}
      />,
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('usa aviso saturado amarelo entre 8 e 30 dias e abre configurações', () => {
    const { onOpenSettings } = renderBanner('2026-12-26T12:00:00.000Z');
    expect(screen.getByRole('alert')).toHaveClass('bg-warning');
    const renewButton = screen.getByRole('button', { name: 'Renovar certificado' });
    expect(renewButton).toHaveClass('bg-white', 'text-zinc-950', 'hover:text-zinc-950');
    fireEvent.click(renewButton);
    expect(onOpenSettings).toHaveBeenCalledOnce();
  });

  it('usa aviso destrutivo até 7 dias e quando vencido', () => {
    const { rerender } = renderBanner('2026-12-13T12:00:00.000Z');
    expect(screen.getByRole('alert')).toHaveClass('bg-destructive');

    rerender(
      <FiscalCertificateExpirationBanner
        companyId="company-1"
        certificateRef="certificate-1"
        expiresAt="2026-12-05T12:00:00.000Z"
        onOpenSettings={() => {}}
        now={NOW}
      />,
    );
    expect(screen.getByRole('alert')).toHaveClass('bg-destructive');
    expect(screen.getByText(/As emissões ficam bloqueadas/)).toBeInTheDocument();
  });

  it('dispensa por empresa e assinatura, mas reaparece ao piorar a faixa', () => {
    const expiresAt = '2026-12-26T12:00:00.000Z';
    const { rerender } = renderBanner(expiresAt);
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar aviso' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(window.localStorage.getItem('dominex:fiscal-certificate-expiration:company-1'))
      .toBe(`certificate-1|${expiresAt}|warning`);

    rerender(
      <FiscalCertificateExpirationBanner
        companyId="company-1"
        certificateRef="certificate-1"
        expiresAt={expiresAt}
        onOpenSettings={() => {}}
        now={NOW}
      />,
    );
    expect(screen.queryByRole('alert')).toBeNull();

    rerender(
      <FiscalCertificateExpirationBanner
        companyId="company-1"
        certificateRef="certificate-1"
        expiresAt="2026-12-12T12:00:00.000Z"
        onOpenSettings={() => {}}
        now={NOW}
      />,
    );
    expect(screen.getByRole('alert')).toHaveClass('bg-destructive');
  });

  it('reaparece quando o certificado é substituído, mesmo com a mesma validade', () => {
    const expiresAt = '2026-12-26T12:00:00.000Z';
    const { rerender } = renderBanner(expiresAt);
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar aviso' }));

    rerender(
      <FiscalCertificateExpirationBanner
        companyId="company-1"
        certificateRef="certificate-2"
        expiresAt={expiresAt}
        onOpenSettings={() => {}}
        now={NOW}
      />,
    );

    expect(screen.getByRole('alert')).toHaveClass('bg-warning');
  });
});
