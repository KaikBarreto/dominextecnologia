import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpcMock, ordersResult } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  ordersResult: { data: [] as unknown[], error: null as unknown },
}));

vi.mock('@/integrations/supabase/client', () => {
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'in', 'gte', 'lte']) query[method] = () => query;
  query.limit = () => Promise.resolve(ordersResult);
  return { supabase: { rpc: rpcMock, from: () => query } };
});

import {
  bookServiceOrderSchedule,
  buildScheduleOverrideReason,
  findScheduleConflicts,
  ScheduleConflictError,
} from './scheduleBooking';

describe('scheduleBooking', () => {
  beforeEach(() => {
    rpcMock.mockReset();
    rpcMock.mockResolvedValue({ data: {}, error: null });
  });

  it('mantém mensagem PT-BR para a UI', () => {
    expect(new ScheduleConflictError().message).toContain('atendimento nesse horário');
  });

  it('converte o relógio do tenant e envia o contrato único da RPC', async () => {
    await bookServiceOrderSchedule({
      service_order_id: 'os-1',
      resource_type: 'technician',
      resource_id: 'tech-1',
      scheduled_date: '2026-10-16',
      scheduled_time: '08:30',
      duration_minutes: 90,
      timezone: 'America/Sao_Paulo',
    });

    expect(rpcMock).toHaveBeenCalledWith('schedule_book_service_order', {
      p_service_order_id: 'os-1',
      p_resource_type: 'technician',
      p_resource_id: 'tech-1',
      p_starts_at: '2026-10-16T11:30:00.000Z',
      p_ends_at: '2026-10-16T13:00:00.000Z',
      p_override_justification: null,
    });
  });

  it('envia jornadas independentes para o RPC interno', async () => {
    const schedulePlan = [
      { date: '2026-10-20', time: '07:30', duration_minutes: 480 },
      { date: '2026-10-21', time: '09:00', duration_minutes: 360 },
    ];
    await bookServiceOrderSchedule({
      service_order_id: 'os-2',
      resource_type: 'technician',
      resource_id: 'tech-1',
      scheduled_date: '2026-10-20',
      scheduled_time: '07:30',
      duration_minutes: 480,
      schedule_plan: schedulePlan,
      timezone: 'America/Sao_Paulo',
    });

    expect(rpcMock).toHaveBeenCalledWith('schedule_book_service_order_plan', {
      p_service_order_id: 'os-2',
      p_resource_type: 'technician',
      p_resource_id: 'tech-1',
      p_starts_at: '2026-10-20T10:30:00.000Z',
      p_schedule_plan: schedulePlan,
      p_override_justification: null,
    });
  });

  it('bloqueia override sem justificativa suficiente antes de chamar a RPC', async () => {
    await expect(bookServiceOrderSchedule({
      service_order_id: 'os-1',
      resource_type: 'team',
      resource_id: 'team-1',
      scheduled_date: '2026-10-16',
      scheduled_time: '08:30',
      duration_minutes: 60,
      timezone: 'America/Sao_Paulo',
      schedule_override: true,
      schedule_override_reason: 'curta',
    })).rejects.toThrow('pelo menos 10 caracteres');

    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('normaliza conflito da RPC para o erro de domínio em PT-BR', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { code: 'P0001', message: 'public_api_schedule_conflict' },
    });

    await expect(bookServiceOrderSchedule({
      service_order_id: 'os-1',
      resource_type: 'team',
      resource_id: 'team-1',
      scheduled_date: '2026-10-16',
      scheduled_time: '08:30',
      duration_minutes: 60,
      timezone: 'America/Sao_Paulo',
    })).rejects.toBeInstanceOf(ScheduleConflictError);
  });
});

describe('findScheduleConflicts', () => {
  const resources = [
    { user_id: 'douglas', name: 'Douglas' },
    { user_id: 'jachson', name: 'Jachson' },
  ];

  beforeEach(() => {
    ordersResult.error = null;
    ordersResult.data = [
      { id: 'os-1291', order_number: 1291, scheduled_date: '2026-12-10', scheduled_time: '09:00:00',
        duration_minutes: 60, schedule_plan: [], technician_id: 'douglas', service_order_assignees: [] },
      { id: 'os-1292', order_number: 1292, scheduled_date: '2026-12-10', scheduled_time: '10:00:00',
        duration_minutes: 120, schedule_plan: [], technician_id: 'jachson', service_order_assignees: [] },
    ];
  });

  it('aponta o técnico que ficou marcado junto com o novo', async () => {
    const conflicts = await findScheduleConflicts({
      companyId: 'c1',
      slots: [{ date: '2026-12-10', time: '09:30', duration_minutes: 30 }],
      resources,
    });

    expect(conflicts).toEqual([
      expect.objectContaining({ order_number: 1291, assignee_names: ['Douglas'], scheduled_time: '09:00:00' }),
    ]);
  });

  it('não acusa horário encostado nem a própria OS em edição', async () => {
    expect(await findScheduleConflicts({
      companyId: 'c1',
      slots: [{ date: '2026-12-10', time: '10:00', duration_minutes: 30 }],
      resources: [resources[0]],
    })).toEqual([]);

    expect(await findScheduleConflicts({
      companyId: 'c1',
      slots: [{ date: '2026-12-10', time: '09:30', duration_minutes: 30 }],
      resources: [resources[0]],
      excludeServiceOrderId: 'os-1291',
    })).toEqual([]);
  });

  it('considera responsável adicional e os dias de uma OS de vários dias', async () => {
    ordersResult.data = [
      { id: 'os-9', order_number: 9, scheduled_date: '2026-12-09', scheduled_time: '08:00:00', duration_minutes: 60,
        schedule_plan: [
          { date: '2026-12-09', time: '08:00', duration_minutes: 60 },
          { date: '2026-12-10', time: '14:00', duration_minutes: 60 },
        ],
        technician_id: 'outro', service_order_assignees: [{ user_id: 'jachson' }] },
    ];

    const conflicts = await findScheduleConflicts({
      companyId: 'c1',
      slots: [{ date: '2026-12-10', time: '14:30', duration_minutes: 60 }],
      resources,
    });

    expect(conflicts).toEqual([
      expect.objectContaining({ order_number: 9, assignee_names: ['Jachson'], scheduled_date: '2026-12-10' }),
    ]);
  });
});

describe('buildScheduleOverrideReason', () => {
  const defaults = { defaultReason: 'Conflito de agenda confirmado pelo usuário', defaultReasonPrefix: 'Conflito confirmado' };

  it('aceita confirmar sem justificativa e completa textos curtos para a auditoria', () => {
    expect(buildScheduleOverrideReason('   ', defaults)).toBe(defaults.defaultReason);
    expect(buildScheduleOverrideReason('A', defaults)).toBe('Conflito confirmado: A');
    expect(buildScheduleOverrideReason('Reagendada', defaults)).toBe('Reagendada');
    for (const typed of ['', 'A', 'ok', 'x'.repeat(2000)]) {
      const reason = buildScheduleOverrideReason(typed, defaults);
      expect(reason.length).toBeGreaterThanOrEqual(10);
      expect(reason.length).toBeLessThanOrEqual(1000);
    }
  });
});
