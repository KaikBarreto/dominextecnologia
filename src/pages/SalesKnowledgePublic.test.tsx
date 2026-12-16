import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import SalesKnowledgePublic from './SalesKnowledgePublic';
import type { SalesKnowledgePublic as PublicData, SalesKnowledgeResult } from '@/lib/salesKnowledgeAssessment';

const mocks = vi.hoisted(() => ({ usePublic: vi.fn(), start: vi.fn(), submit: vi.fn(), refetch: vi.fn() }));
vi.mock('react-router-dom', () => ({ useParams: () => ({ code: 'exam-code' }) }));
vi.mock('@/hooks/useSalesKnowledgeAssessment', () => ({ useSalesKnowledgePublic: mocks.usePublic }));

const questions = [
  { id: 'q1', category: 'Mercado', question: 'Como qualificar uma empresa de piscinas?', options: ['Avaliar a operação', 'Descartar o contato', 'Prometer dosagem química', 'Exigir PMOC'] },
  { id: 'q2', category: 'Campo', question: 'Como orientar o salvamento em campo?', options: ['Validar a conexão', 'Prometer sincronização irrestrita', 'Usar somente o mapa', 'Ignorar o aviso'] },
];
const result: SalesKnowledgeResult = {
  participant_name: 'Pessoa Exemplo', title: 'Avaliação comercial Dominex', version: 1, correct_count: 1, total: 2, percentage: 50, submitted_at: '2026-12-15T12:00:00Z',
  questions: questions.map((q, i) => ({ ...q, correct: 0, selected: i, is_correct: i === 0, explanation: `Explicação confirmada ${i}`, source: 'DomiFlix e site' })),
};
let data: PublicData;
function setup(activeAttempt = true) {
  if (activeAttempt) sessionStorage.setItem('sales-knowledge:exam-code', JSON.stringify({ attemptId: '10000000-0000-4000-8000-000000000001', answers: {}, step: 0 }));
  mocks.usePublic.mockImplementation(() => ({ data, isLoading: false, isError: false, refetch: mocks.refetch,
    start: { mutateAsync: mocks.start, isPending: false }, submit: { mutateAsync: mocks.submit, isPending: false } }));
  return render(<SalesKnowledgePublic />);
}
describe('prova pública comercial', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  beforeEach(() => {
    vi.clearAllMocks(); sessionStorage.clear();
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollIntoView = vi.fn();
    data = { title: 'Avaliação comercial Dominex', version: 1, is_active: true, question_count: 2, questions };
  });
  it('não revela correção durante o preenchimento ou revisão e permite corrigir uma escolha', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha uma alternativa');
    fireEvent.click(screen.getByRole('radio', { name: 'Avaliar a operação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Como orientar o salvamento em campo?')).toBeInTheDocument();
    expect(screen.queryByText(/Resposta correta/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Prometer sincronização irrestrita' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir respostas' }));
    expect(screen.getByText('Confira suas respostas')).toBeInTheDocument();
    expect(screen.queryByText(/Explicação confirmada/)).not.toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Editar: 2\./ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Validar a conexão' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir respostas' }));
    mocks.submit.mockResolvedValue(result);
    fireEvent.click(screen.getByRole('button', { name: 'Entregar avaliação' }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({ q1: 0, q2: 0 }));
  });
  it('mantém escolhas após falha de envio e só mostra resultado confirmado', async () => {
    sessionStorage.setItem('sales-knowledge:exam-code', JSON.stringify({ attemptId: '10000000-0000-4000-8000-000000000001', answers: { q1: 0, q2: 1 }, step: 1 }));
    const view = setup(false);
    fireEvent.click(screen.getByRole('button', { name: 'Conferir respostas' }));
    mocks.submit.mockRejectedValue(new Error('falha de rede'));
    fireEvent.click(screen.getByRole('button', { name: 'Entregar avaliação' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('A entrega não foi confirmada'));
    expect(JSON.parse(sessionStorage.getItem('sales-knowledge:exam-code')!).answers).toEqual({ q1: 0, q2: 1 });
    expect(screen.queryByText('Resultado da avaliação')).not.toBeInTheDocument();
    data = { ...data, result };
    view.rerender(<SalesKnowledgePublic />);
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Explicação confirmada 0')).toBeInTheDocument();
    expect(screen.getByText('Explicação confirmada 1')).toBeInTheDocument();
    expect(screen.getAllByText(/Para revisar:/)).toHaveLength(2);
  });
  it('exige ciência de uso dos dados e envia somente identificação ao iniciar', async () => {
    data = { ...data, questions: undefined };
    setup(false);
    fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: 'Pessoa Exemplo' } });
    fireEvent.change(screen.getByLabelText('E-mail de trabalho'), { target: { value: 'pessoa@example.com' } });
    expect(screen.getByRole('button', { name: 'Começar avaliação' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    mocks.start.mockResolvedValue({ ...data, questions });
    fireEvent.click(screen.getByRole('button', { name: 'Começar avaliação' }));
    await waitFor(() => expect(mocks.start).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pessoa Exemplo', email: 'pessoa@example.com' })));
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it('exibe o prazo no fuso da prova e encerra durante a revisão, preservando o rascunho', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T02:59:58Z'));
    data = { ...data, closes_at: '2026-12-17T03:00:00Z', closes_timezone: 'America/Sao_Paulo' };
    sessionStorage.setItem('sales-knowledge:exam-code', JSON.stringify({ attemptId: '10000000-0000-4000-8000-000000000001', answers: { q1: 0, q2: 1 }, step: 1 }));
    setup(false);
    expect(screen.getByText(/16\/12\/2026.*23:59.*GMT-3/)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('02');
    fireEvent.click(screen.getByRole('button', { name: 'Conferir respostas' }));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('heading', { name: 'Prazo encerrado' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entregar avaliação' })).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('sales-knowledge:exam-code')!).answers).toEqual({ q1: 0, q2: 1 });
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it('bloqueia novos inícios pelo estado do servidor mesmo com relógio local atrasado', () => {
    data = { ...data, closes_at: '2099-12-17T03:00:00Z', is_closed: true };
    setup(false);
    expect(screen.getByRole('heading', { name: 'Prazo encerrado' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome completo')).not.toBeInTheDocument();
  });
  it('preserva resultados entregues depois do encerramento', () => {
    data = { ...data, closes_at: '2020-12-17T03:00:00Z', is_closed: true, result };
    setup();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Explicação confirmada 0')).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
  it('trata recusa por prazo no envio mesmo quando a atualização do servidor falha', async () => {
    sessionStorage.setItem('sales-knowledge:exam-code', JSON.stringify({ attemptId: '10000000-0000-4000-8000-000000000001', answers: { q1: 0, q2: 1 }, step: 1 }));
    setup(false);
    fireEvent.click(screen.getByRole('button', { name: 'Conferir respostas' }));
    mocks.submit.mockRejectedValue({ code: '22023', message: 'O prazo desta avaliação terminou.' });
    fireEvent.click(screen.getByRole('button', { name: 'Entregar avaliação' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Prazo encerrado' })).toBeInTheDocument());
    expect(mocks.refetch).toHaveBeenCalled();
    expect(JSON.parse(sessionStorage.getItem('sales-knowledge:exam-code')!).answers).toEqual({ q1: 0, q2: 1 });
  });
  it('pausa mantém o rascunho sem permitir entrega', () => {
    data = { ...data, is_active: false };
    setup();
    expect(screen.getByText('Esta avaliação está pausada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entregar avaliação' })).not.toBeInTheDocument();
    expect(sessionStorage.getItem('sales-knowledge:exam-code')).not.toBeNull();
  });
});
