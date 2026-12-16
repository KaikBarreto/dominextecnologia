import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSalesKnowledgeDeadline } from './useSalesKnowledgeDeadline';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
describe('relógio do prazo comercial', () => {
  it('usa o horário do servidor e ignora mudanças do relógio do participante', () => {
    vi.useFakeTimers();
    const monotonic = vi.spyOn(performance, 'now').mockReturnValue(1200);
    const data = { closes_at: '2026-12-17T03:00:00Z', server_now: '2026-12-17T02:59:50Z', client_received_at: 1200 };
    const { result, rerender } = renderHook(() => useSalesKnowledgeDeadline(data));
    expect(result.current.remaining).toBe(10000);
    vi.setSystemTime(new Date('2020-01-01'));
    monotonic.mockReturnValue(6200);
    rerender();
    expect(result.current.remaining).toBe(5000);
    monotonic.mockReturnValue(12200);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toEqual({ remaining: 0, closed: true });
  });
  it('não bloqueia avaliações sem prazo', () => {
    const { result } = renderHook(() => useSalesKnowledgeDeadline({ closes_at: null }));
    expect(result.current).toEqual({ remaining: null, closed: false });
  });
});
