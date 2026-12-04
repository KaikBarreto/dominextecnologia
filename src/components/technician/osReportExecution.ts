interface ExecutionTimestampFields {
  check_in_time?: string | null;
  check_out_time?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
}

export interface OsReportExecutionTimeline {
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInSource: 'check_in' | 'started_at' | null;
  checkOutSource: 'check_out' | 'completed_at' | null;
  durationMs: number | null;
}

/**
 * Resolve a linha do tempo exibida no relatório da OS.
 *
 * Check-in/out são os eventos de campo mais precisos e, por isso, sempre têm
 * prioridade. OSs concluídas por fluxo de status (ou registros anteriores ao
 * check-in/out) ainda possuem os timestamps de auditoria started/completed.
 */
export function resolveOsReportExecutionTimeline(
  serviceOrder: ExecutionTimestampFields,
): OsReportExecutionTimeline {
  const checkInAt = serviceOrder.check_in_time ?? serviceOrder.started_at ?? null;
  const checkOutAt = serviceOrder.check_out_time ?? serviceOrder.completed_at ?? null;
  const checkInSource = serviceOrder.check_in_time
    ? 'check_in'
    : serviceOrder.started_at
      ? 'started_at'
      : null;
  const checkOutSource = serviceOrder.check_out_time
    ? 'check_out'
    : serviceOrder.completed_at
      ? 'completed_at'
      : null;

  if (!checkInAt || !checkOutAt) {
    return { checkInAt, checkOutAt, checkInSource, checkOutSource, durationMs: null };
  }

  const checkInMs = new Date(checkInAt).getTime();
  const checkOutMs = new Date(checkOutAt).getTime();
  const durationMs = Number.isFinite(checkInMs)
    && Number.isFinite(checkOutMs)
    && checkOutMs >= checkInMs
    ? checkOutMs - checkInMs
    : null;

  return { checkInAt, checkOutAt, checkInSource, checkOutSource, durationMs };
}
