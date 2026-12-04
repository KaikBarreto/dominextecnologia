import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LeadCaptureFormDialog } from './LeadCaptureFormDialog';
import type { LeadCaptureForm } from '@/hooks/useLeadCaptureForms';

vi.mock('@/contexts/AppLocaleContext', () => ({ useAppLocaleContext: () => ({ locale: 'pt-br' }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks/usePublicFormQuestions', () => ({
  toQuestionDraft: (q: unknown) => q,
  usePublicFormQuestions: () => ({
    questions: [], isSuccess: false, isFetching: false, isError: false, refetch: vi.fn(),
    saveQuestions: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

function renderDialog() {
  return render(
    <LeadCaptureFormDialog open onOpenChange={vi.fn()} form={null} onSubmit={vi.fn()} isLoading={false} />,
  );
}

describe('LeadCaptureFormDialog (wizard)', () => {
  it('abre na etapa Formulário com os dois cartões de finalidade', () => {
    renderDialog();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /Cadastra cliente/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: /Formulário personalizado/ }).getAttribute('aria-checked')).toBe('false');
  });

  it('troca a finalidade pelo cartão', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('radio', { name: /Formulário personalizado/ }));
    expect(screen.getByRole('radio', { name: /Formulário personalizado/ }).getAttribute('aria-checked')).toBe('true');
  });

  it('barra o avanço sem título e libera com título', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: /Avançar/ }));
    expect(screen.getByRole('alert').textContent).toBe('Informe um título para o formulário');
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Pesquisa' } });
    fireEvent.click(screen.getByRole('button', { name: /Avançar/ }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Nome')).toBeTruthy();
  });

  it('mostra o resumo do rascunho a partir da etapa 2', () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Pesquisa de satisfação' } });
    fireEvent.click(screen.getByRole('button', { name: /Avançar/ }));
    const aside = screen.getByRole('complementary', { name: 'Resumo do formulário' });
    expect(aside.textContent).toContain('Pesquisa de satisfação');
    expect(aside.textContent).toContain('17 de 17 campos ligados');
    expect(aside.textContent).toContain('Ainda sem perguntas');
    expect(aside.textContent).toContain('Link público');
  });

  it('identifica a ação de cadastro no resumo em vez de dizer só respostas', () => {
    const form = { id: 'test-form', title: 'Cadastro da equipe', purpose: 'generic', registration_mode: 'supplier', field_config: { name: { enabled: true, required: true } } } as unknown as LeadCaptureForm;
    render(<LeadCaptureFormDialog open onOpenChange={vi.fn()} form={form} onSubmit={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Dados do cliente' }));
    const aside = screen.getByRole('complementary', { name: 'Resumo do formulário' });
    expect(aside.textContent).toContain('Cadastrar fornecedor');
    expect(aside.textContent).not.toContain('Só respostas');
  });
});


describe('atalhos de cadastro no editor canônico', () => {
  it('prepara cliente com nome e campos nativos antes de salvar', () => {
    const submit = vi.fn();
    render(<LeadCaptureFormDialog open onOpenChange={vi.fn()} form={null} initialMode="customer" onSubmit={submit} />);
    expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe('Cadastrar cliente');
    expect(screen.getByRole('radio', { name: /Cadastra cliente/ }).getAttribute('aria-checked')).toBe('true');
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Avançar/ }));
    expect(screen.getByText('17 de 17 campos ligados')).toBeTruthy();
  });

  it('prepara fornecedor sem misturar os campos nativos de cliente', () => {
    render(<LeadCaptureFormDialog open onOpenChange={vi.fn()} form={null} initialMode="supplier" onSubmit={vi.fn()} />);
    expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe('Cadastrar fornecedor');
    expect(screen.getByRole('radio', { name: /Formulário personalizado/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Avançar/ }));
    const aside = screen.getByRole('complementary', { name: 'Resumo do formulário' });
    expect(aside.textContent).toContain('Cadastrar fornecedor');
    expect(aside.textContent).toContain('0 de 17 campos ligados');
  });
});
