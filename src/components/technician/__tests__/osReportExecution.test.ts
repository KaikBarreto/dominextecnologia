import { describe, expect, it } from 'vitest';
import { resolveOsReportExecutionTimeline } from '../osReportExecution';

describe('resolveOsReportExecutionTimeline', () => {
  it('prioriza check-in e check-out reais', () => {
    expect(resolveOsReportExecutionTimeline({
      check_in_time: '2026-12-04T10:00:00.000Z',
      check_out_time: '2026-12-04T12:30:00.000Z',
      started_at: '2026-12-04T09:00:00.000Z',
      completed_at: '2026-12-04T13:00:00.000Z',
    })).toEqual({
      checkInAt: '2026-12-04T10:00:00.000Z',
      checkOutAt: '2026-12-04T12:30:00.000Z',
      checkInSource: 'check_in',
      checkOutSource: 'check_out',
      durationMs: 9_000_000,
    });
  });

  it('usa início e conclusão da execução quando check-in/out não existem', () => {
    expect(resolveOsReportExecutionTimeline({
      check_in_time: null,
      check_out_time: null,
      started_at: '2026-12-04T14:15:00.000Z',
      completed_at: '2026-12-04T15:00:00.000Z',
    })).toEqual({
      checkInAt: '2026-12-04T14:15:00.000Z',
      checkOutAt: '2026-12-04T15:00:00.000Z',
      checkInSource: 'started_at',
      checkOutSource: 'completed_at',
      durationMs: 2_700_000,
    });
  });

  it('mantém somente o instante disponível sem inventar o outro', () => {
    expect(resolveOsReportExecutionTimeline({
      check_in_time: null,
      check_out_time: null,
      started_at: '2026-12-04T14:15:00.000Z',
      completed_at: null,
    })).toEqual({
      checkInAt: '2026-12-04T14:15:00.000Z',
      checkOutAt: null,
      checkInSource: 'started_at',
      checkOutSource: null,
      durationMs: null,
    });
  });

  it('não exibe duração negativa para dados legados inconsistentes', () => {
    expect(resolveOsReportExecutionTimeline({
      check_in_time: '2026-12-04T16:00:00.000Z',
      check_out_time: '2026-12-04T15:00:00.000Z',
      started_at: null,
      completed_at: null,
    }).durationMs).toBeNull();
  });
});
