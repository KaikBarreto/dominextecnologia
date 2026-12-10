import { supabase } from '@/integrations/supabase/client';
import { zonedDateTimeToUtc } from '@/lib/timezone';
import type { ServiceOrderScheduleSlot } from '@/types/database';

// Nome do RPC centralizado: componentes e hooks não dependem do contrato SQL.
const BOOK_SERVICE_ORDER_RPC = 'schedule_book_service_order';

export type ScheduleResourceType = 'technician' | 'team';

export interface ScheduleConflictItem {
  service_order_id: string;
  order_number?: number | null;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  duration_minutes?: number | null;
  assignee_names?: string[];
}

export interface ScheduleBookingOverride {
  schedule_override?: boolean;
  schedule_override_reason?: string;
  /** ID client-side preservado entre tentativa normal e override/retry da UI. */
  schedule_request_id?: string;
}

export class ScheduleConflictError extends Error {
  readonly conflicts: ScheduleConflictItem[];

  constructor(conflicts: ScheduleConflictItem[] = []) {
    super('Já existe outro atendimento nesse horário para o responsável selecionado.');
    this.name = 'ScheduleConflictError';
    this.conflicts = conflicts;
  }
}

interface DatabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
}

function isConflictDatabaseError(error: DatabaseErrorLike | null): boolean {
  if (!error) return false;
  const text = `${error.code ?? ''} ${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return text.includes('public_api_schedule_conflict') || text.includes('schedule_conflict');
}

export function normalizeScheduleBookingError(error: unknown): unknown {
  if (error && typeof error === 'object' && isConflictDatabaseError(error as DatabaseErrorLike)) {
    return new ScheduleConflictError();
  }
  return error;
}

// O servidor exige 10 a 1000 caracteres para registrar a confirmação na
// auditoria. Para o usuário a justificativa é opcional: completamos o texto.
const MIN_OVERRIDE_REASON_LENGTH = 10;
const MAX_OVERRIDE_REASON_LENGTH = 500;

export function buildScheduleOverrideReason(
  typed: string,
  defaults: { defaultReason: string; defaultReasonPrefix: string },
): string {
  const reason = typed.trim().slice(0, MAX_OVERRIDE_REASON_LENGTH);
  if (reason.length >= MIN_OVERRIDE_REASON_LENGTH) return reason;
  if (reason.length === 0) return defaults.defaultReason;
  return `${defaults.defaultReasonPrefix}: ${reason}`;
}

function assertOverrideReason(input: ScheduleBookingOverride) {
  if (input.schedule_override && (input.schedule_override_reason?.trim().length ?? 0) < 10) {
    throw new Error('A justificativa do conflito deve ter pelo menos 10 caracteres.');
  }
}

export interface BookServiceOrderScheduleInput extends ScheduleBookingOverride {
  service_order_id: string;
  resource_type: ScheduleResourceType;
  resource_id: string;
  scheduled_date: string;
  scheduled_time: string;
  duration_minutes: number;
  schedule_plan?: ServiceOrderScheduleSlot[];
  timezone: string;
}

/**
 * Reserva/reagenda uma OS atomicamente. O RPC atualiza a data/hora/duração e o
 * responsável direto na mesma transação que trava e sincroniza a reserva.
 */
export async function bookServiceOrderSchedule(input: BookServiceOrderScheduleInput): Promise<void> {
  assertOverrideReason(input);
  const plan = input.schedule_plan?.length ? input.schedule_plan : null;
  const firstSlot = plan?.[0];
  const scheduledDate = firstSlot?.date ?? input.scheduled_date;
  const scheduledTime = firstSlot?.time ?? input.scheduled_time;
  const durationMinutes = firstSlot?.duration_minutes ?? input.duration_minutes;
  const startsAt = zonedDateTimeToUtc(scheduledDate, scheduledTime, input.timezone);
  const endsAt = new Date(new Date(startsAt).getTime() + durationMinutes * 60_000).toISOString();

  const overrideJustification = input.schedule_override
    ? input.schedule_override_reason?.trim() || null
    : null;
  const rpcName = plan
    ? 'schedule_book_service_order_plan'
    : BOOK_SERVICE_ORDER_RPC;
  const rpcArgs = plan
    ? {
        p_service_order_id: input.service_order_id,
        p_resource_type: input.resource_type,
        p_resource_id: input.resource_id,
        p_starts_at: startsAt,
        p_schedule_plan: plan,
        p_override_justification: overrideJustification,
      }
    : {
        p_service_order_id: input.service_order_id,
        p_resource_type: input.resource_type,
        p_resource_id: input.resource_id,
        p_starts_at: startsAt,
        p_ends_at: endsAt,
        p_override_justification: overrideJustification,
      };

  const { error } = await supabase.rpc(rpcName as never, rpcArgs as never);

  if (error) {
    throw normalizeScheduleBookingError(error);
  }
}

export function isScheduleConflictError(error: unknown): error is ScheduleConflictError {
  return error instanceof ScheduleConflictError;
}

// Mesmos status que ocupam agenda na trigger schedule_sync_service_order_reservations.
const SCHEDULE_OCCUPYING_STATUSES = ['agendada', 'pendente', 'a_caminho', 'em_andamento', 'pausada'];
// Uma OS de vários dias começa antes do dia pedido; a janela cobre esse caso.
const MULTI_DAY_LOOKBACK_DAYS = 14;

export interface ScheduleConflictResource {
  user_id: string;
  name: string;
}

interface ConflictCandidateRow {
  id: string;
  order_number: number | null;
  scheduled_date: string | null;
  scheduled_time: string | null;
  duration_minutes: number | null;
  schedule_plan: unknown;
  technician_id: string | null;
  service_order_assignees?: { user_id: string }[] | null;
}

/** Converte data/hora locais da empresa num número comparável (mesma base dos dois lados). */
function localSlotRange(slot: ServiceOrderScheduleSlot): [number, number] | null {
  const start = Date.parse(`${slot.date}T${slot.time.slice(0, 5)}:00Z`);
  const minutes = Number(slot.duration_minutes);
  if (!Number.isFinite(start) || !Number.isFinite(minutes) || minutes <= 0) return null;
  return [start, start + minutes * 60_000];
}

function rowSlots(row: ConflictCandidateRow): ServiceOrderScheduleSlot[] {
  if (Array.isArray(row.schedule_plan) && row.schedule_plan.length > 0) {
    return row.schedule_plan as ServiceOrderScheduleSlot[];
  }
  if (!row.scheduled_date || !row.scheduled_time || !row.duration_minutes) return [];
  return [{ date: row.scheduled_date, time: row.scheduled_time, duration_minutes: row.duration_minutes }];
}

function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/**
 * Explica um conflito já recusado pelo servidor: quais responsáveis selecionados
 * têm outra OS sobreposta. O servidor continua sendo a única fonte da decisão;
 * aqui só lemos OS visíveis pela RLS para dizer ao usuário QUEM está ocupado.
 */
export async function findScheduleConflicts(input: {
  companyId: string;
  slots: ServiceOrderScheduleSlot[];
  resources: ScheduleConflictResource[];
  excludeServiceOrderId?: string | null;
}): Promise<ScheduleConflictItem[]> {
  const requested = input.slots
    .map(localSlotRange)
    .filter((range): range is [number, number] => range !== null);
  const resourceNames = new Map(input.resources.map((r) => [r.user_id, r.name]));
  if (requested.length === 0 || resourceNames.size === 0) return [];

  const dates = input.slots.map((slot) => slot.date).sort();
  const { data, error } = await supabase
    .from('service_orders')
    .select('id, order_number, scheduled_date, scheduled_time, duration_minutes, schedule_plan, technician_id, service_order_assignees(user_id)')
    .eq('company_id', input.companyId)
    .eq('entry_type', 'os')
    .in('status', SCHEDULE_OCCUPYING_STATUSES as never)
    .gte('scheduled_date', shiftDate(dates[0], -MULTI_DAY_LOOKBACK_DAYS))
    .lte('scheduled_date', dates[dates.length - 1])
    .limit(1000);
  if (error) throw error;

  const conflicts: ScheduleConflictItem[] = [];
  for (const row of (data ?? []) as unknown as ConflictCandidateRow[]) {
    if (row.id === input.excludeServiceOrderId) continue;
    const rowUsers = new Set([
      ...(row.technician_id ? [row.technician_id] : []),
      ...(row.service_order_assignees ?? []).map((a) => a.user_id),
    ]);
    const busyNames = [...resourceNames.keys()]
      .filter((id) => rowUsers.has(id))
      .map((id) => resourceNames.get(id)!);
    if (busyNames.length === 0) continue;

    const overlapping = rowSlots(row).find((slot) => {
      const range = localSlotRange(slot);
      return range && requested.some(([start, end]) => range[0] < end && start < range[1]);
    });
    if (!overlapping) continue;

    conflicts.push({
      service_order_id: row.id,
      order_number: row.order_number,
      scheduled_date: overlapping.date,
      scheduled_time: overlapping.time,
      duration_minutes: overlapping.duration_minutes,
      assignee_names: busyNames,
    });
  }
  return conflicts.sort((a, b) =>
    `${a.scheduled_date} ${a.scheduled_time}`.localeCompare(`${b.scheduled_date} ${b.scheduled_time}`));
}
