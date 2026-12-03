import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { QuotesHeaderActions } from './Quotes';

describe('QuotesHeaderActions', () => {
  it('expõe as ações de configuração e criação sem alterar seus fluxos', () => {
    const onConfigure = vi.fn();
    const onNewQuote = vi.fn();

    render(
      <QuotesHeaderActions
        configureLabel="Configurar Proposta"
        newQuoteLabel="Novo Orçamento"
        onConfigure={onConfigure}
        onNewQuote={onNewQuote}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Configurar Proposta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Novo Orçamento' }));

    expect(onConfigure).toHaveBeenCalledOnce();
    expect(onNewQuote).toHaveBeenCalledOnce();
  });
});

describe('Quotes — ação principal da ordem de serviço', () => {
  const source = readFileSync('src/pages/Quotes.tsx', 'utf8');

  it('exibe Gerar OS diretamente no orçamento aprovado em desktop e mobile', () => {
    const directActions = source.match(/canCreateOS && q\.status === 'aprovado' && !q\.converted_to_os_id/g) ?? [];
    expect(directActions.length).toBeGreaterThanOrEqual(2);
    expect(source).toContain('title={tq.convertOsHint}');
    expect(source).toContain('{tq.actionConvertOS}');
    expect(source).toContain('setDistributingQuote(q)');
  });

  it('troca a ação direta para Abrir OS após a conversão', () => {
    const openActions = source.match(/q\.converted_to_os_id && \(/g) ?? [];
    expect(openActions.length).toBeGreaterThanOrEqual(2);
    expect(source).toContain('{tq.actionOpenOS}');
    expect(source).toContain("navigate(`/ordens-servico?os=${encodeURIComponent(q.converted_to_os_id!)}`)");
  });
});
