import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarHeart, Clock, History, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  useTimeRecordsForDay, usePunchMutations, useManualPunchMutation, calculateWorkedMinutes, formatMinutes,
  type TimeRecord,
} from '@/hooks/useTimeRecords';
import { useTimeDayAllowances, useTimeDayAllowanceMutations, type TimeDayAllowance } from '@/hooks/useTimeDayAllowances';
import { ManualPunchModal } from './ManualPunchModal';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/mobile/EmptyState';
import { cn } from '@/lib/utils';
import { SignedImg } from '@/components/ui/SignedImg';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { safeTimeZone, timeInTz, timeWithSecondsInTz } from '@/lib/timezone';
import { MESSAGES } from '@/lib/i18n/messages';
import { groupIntoShifts, shiftWorkedMinutes, type Shift } from '@/lib/ponto/shifts';
import { OVERLAY_PRIORITY } from '@/contexts/OverlayCoordinatorContext';

const TYPE_COLORS: Record<string, string> = {
  clock_in: 'bg-success',
  break_start: 'bg-warning',
  break_end: 'bg-info',
  clock_out: 'bg-destructive',
};

// ─── Balde de registros por jornada (só apresentação) ───
//
// `groupIntoShifts` (`@/lib/ponto/shifts`) devolve só o par entrada/saída de
// cada jornada — o suficiente pra badge de contagem em TimeHistory/TimeReport.
// Esta tela também precisa mostrar break_start/break_end DENTRO da jornada
// certa, então rebaixamos os registros (já ordenados e filtrados por
// `groupIntoShifts`, mesmo critério) nos baldes usando IGUALDADE DE
// REFERÊNCIA com `shift.in`/`shift.out`: cada um é o MESMO objeto que veio de
// `records`, então dá pra achar onde cada jornada começa sem reimplementar a
// máquina de estados aqui.
function bucketRecordsByShift(records: TimeRecord[], shifts: Shift[]): TimeRecord[][] {
  const sorted = [...records]
    .filter(r => r.is_valid !== false)
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());

  const buckets: TimeRecord[][] = shifts.map(() => []);
  let idx = -1;
  for (const rec of sorted) {
    const nextIdx = idx + 1;
    const next = shifts[nextIdx];
    // Um novo balde começa no `in` da próxima jornada, ou (jornada órfã, sem
    // `in`) no seu único registro, o `out`.
    if (next && (next.in === rec || (next.in === null && next.out === rec))) {
      idx = nextIdx;
    }
    if (idx >= 0) buckets[idx].push(rec);
  }
  return buckets;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string | null;
  employeeName: string;
  date: string;
  /** Nome do feriado (nacional ou da empresa) que cai neste dia, se houver. */
  holidayName?: string | null;
  /** Jornada esperada do dia já calculada no calendário (0 em feriado/folga). */
  expectedMin?: number | null;
}

export function TimeDayDetailModal({
  open, onOpenChange, employeeId, employeeName, date, holidayName, expectedMin,
}: Props) {
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.employees.timeclock.dayDetail;

  const { data: records = [], isLoading } = useTimeRecordsForDay(employeeId, date);
  const { updatePunch, deletePunch } = usePunchMutations();
  const registerManualPunch = useManualPunchMutation();
  const validRecords = useMemo(() => records.filter(record => record.is_valid !== false), [records]);
  const invalidRecords = useMemo(
    () => records
      .filter(record => record.is_valid === false)
      .sort((a, b) => new Date(b.invalidated_at ?? b.recorded_at).getTime()
        - new Date(a.invalidated_at ?? a.recorded_at).getTime()),
    [records],
  );
  const { data: allowances = [] } = useTimeDayAllowances(open ? employeeId : null, date);
  const { grantAllowance, revokeAllowance } = useTimeDayAllowanceMutations();
  const activeAllowance = allowances.find(allowance => !allowance.revoked_at) ?? null;
  const revokedAllowances = allowances.filter(allowance => !!allowance.revoked_at);
  const ta = t.allowance;

  const { worked, breakMin } = calculateWorkedMinutes(validRecords);
  // Feriado/folga não têm jornada (tudo vira hora extra); abono perdoa só o
  // que faltou. Mesma regra de lib/ponto/folha.
  const expected = expectedMin ?? 480;
  const balance = activeAllowance ? Math.max(0, worked - expected) : worked - expected;

  // ─── Agrupamento por jornada ───
  // Com jornada noturna (migration 20260930150000) um dia pode ter 2+ pares
  // entrada→saída. `groupIntoShifts` é a mesma régua usada por TimeHistory e
  // TimeReport pra contar jornadas — aqui ela também organiza a timeline.
  const shifts = useMemo(() => groupIntoShifts(validRecords), [validRecords]);
  // Balde de registros (incluindo break_start/break_end) de cada jornada, na
  // mesma ordem de `shifts`. Usa igualdade de REFERÊNCIA com `shift.in`/
  // `shift.out` (o mesmo objeto que `groupIntoShifts` devolveu) pra saber onde
  // cada balde começa, sem duplicar a máquina de estados aqui.
  const shiftBuckets = useMemo(() => bucketRecordsByShift(validRecords, shifts), [validRecords, shifts]);

  const [editingRecord, setEditingRecord] = useState<TimeRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<TimeRecord | null>(null);
  const [addingPunch, setAddingPunch] = useState(false);
  const [deleteNotes, setDeleteNotes] = useState('');
  const [grantingAllowance, setGrantingAllowance] = useState(false);
  const [grantReason, setGrantReason] = useState('');
  const [revokingAllowance, setRevokingAllowance] = useState<TimeDayAllowance | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const formattedDate = date ? date.split('-').reverse().join('/') : '';

  const typeLabel = (type: string) => t.punchTypes[type as keyof typeof t.punchTypes] ?? type;
  const formatAuditDateTime = (value: string) => new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: safeTimeZone(timezone),
  }).format(new Date(value));

  const renderRecordRow = (rec: TimeRecord) => (
    <div key={rec.id} className="relative flex gap-3 pb-4">
      <div className={cn('absolute left-[-13px] top-1 h-3 w-3 rounded-full border-2 border-background', TYPE_COLORS[rec.type])} />
      <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-sm">{timeWithSecondsInTz(rec.recorded_at, timezone)}</span>
            <span className="text-xs text-muted-foreground">• {typeLabel(rec.type)}</span>
            {rec.edited_at && (
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0 h-4 font-normal text-muted-foreground"
                title={t.editedTitle.replace(
                  '{{datetime}}',
                  formatAuditDateTime(rec.original_recorded_at ?? rec.recorded_at),
                )}
              >
                {t.edited}
              </Badge>
            )}
          </div>
          {rec.address && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
              <MapPin className="h-3 w-3" /> {rec.address}
            </div>
          )}
          {rec.photo_url && (
            <SignedImg src={rec.photo_url} alt="Selfie" className="mt-1 h-12 w-12 rounded object-cover border" />
          )}
          {rec.notes && <p className="text-xs text-muted-foreground mt-0.5 italic">{rec.notes}</p>}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            type="button"
            variant="edit-ghost"
            size="icon"
            className="h-9 w-9"
            aria-label={t.actions.edit}
            onClick={() => setEditingRecord(rec)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="destructive-ghost"
            size="icon"
            className="h-9 w-9"
            aria-label={t.actions.delete}
            onClick={() => setDeletingRecord(rec)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  const renderInvalidRecord = (rec: TimeRecord) => (
    <div key={rec.id} className="rounded-lg border bg-muted/35 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-sm">{timeWithSecondsInTz(rec.recorded_at, timezone)}</span>
          <span className="text-xs text-muted-foreground">• {typeLabel(rec.type)}</span>
        </div>
        <Badge variant="outline" className="border-destructive/30 bg-destructive/5 text-destructive">
          {t.audit.deletedBadge}
        </Badge>
      </div>
      <dl className="grid gap-1 text-xs">
        {rec.edited_at && rec.original_recorded_at && (
          <div className="flex gap-1">
            <dt className="text-muted-foreground">{t.audit.originalRecord}</dt>
            <dd>{formatAuditDateTime(rec.original_recorded_at)}</dd>
          </div>
        )}
        {rec.invalidated_at && (
          <div className="flex gap-1">
            <dt className="text-muted-foreground">{t.audit.deletedAt}</dt>
            <dd>{formatAuditDateTime(rec.invalidated_at)}</dd>
          </div>
        )}
        <div className="flex gap-1">
          <dt className="text-muted-foreground">{t.audit.reason}</dt>
          <dd className="break-words">{rec.invalidation_reason || t.audit.reasonUnavailable}</dd>
        </div>
      </dl>
      {rec.notes && <p className="text-xs text-muted-foreground italic">{rec.notes}</p>}
    </div>
  );

  const renderRevokedAllowance = (allowance: TimeDayAllowance) => (
    <div key={allowance.id} className="rounded-lg border bg-muted/35 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-sm">{ta.badge}</span>
        <Badge variant="outline" className="border-destructive/30 bg-destructive/5 text-destructive">
          {t.audit.deletedBadge}
        </Badge>
      </div>
      <dl className="grid gap-1 text-xs">
        <div className="flex gap-1">
          <dt className="text-muted-foreground">{ta.reasonLabel}:</dt>
          <dd className="break-words">{allowance.reason}</dd>
        </div>
        {allowance.revoked_at && (
          <div className="flex gap-1">
            <dt className="text-muted-foreground">{t.audit.deletedAt}</dt>
            <dd>{formatAuditDateTime(allowance.revoked_at)}</dd>
          </div>
        )}
        <div className="flex gap-1">
          <dt className="text-muted-foreground">{t.audit.reason}</dt>
          <dd className="break-words">{allowance.revoke_reason || t.audit.reasonUnavailable}</dd>
        </div>
      </dl>
    </div>
  );

  return (
    <>
      <ResponsiveModal open={open} onOpenChange={onOpenChange} title={`${t.titlePrefix} ${employeeName}`} className="sm:max-w-[500px]">
        {holidayName && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <CalendarHeart className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 break-words">{ta.holiday.replace('{{name}}', holidayName)}</span>
          </div>
        )}
        {activeAllowance && (
          <div className="mb-3 space-y-2 rounded-lg border border-info/30 bg-info/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge className="gap-1 bg-info text-white hover:bg-info">
                <CalendarCheck className="h-3.5 w-3.5" /> {ta.badge}
              </Badge>
              <Button
                type="button"
                variant="destructive-ghost"
                size="sm"
                className="h-8"
                onClick={() => setRevokingAllowance(activeAllowance)}
              >
                {ta.revoke}
              </Button>
            </div>
            <p className="text-sm break-words">{activeAllowance.reason}</p>
            <p className="text-xs text-muted-foreground">
              {ta.grantedAt.replace('{{datetime}}', formatAuditDateTime(activeAllowance.created_at))}
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2 pb-2">
          {!activeAllowance && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-2"
              onClick={() => setGrantingAllowance(true)}
              disabled={!employeeId}
            >
              <CalendarCheck className="h-4 w-4" /> {ta.action}
            </Button>
          )}
          <Button type="button" size="sm" className="gap-2" onClick={() => setAddingPunch(true)} disabled={!employeeId}>
            <Plus className="h-4 w-4" /> {t.actions.add}
          </Button>
        </div>
        {isLoading ? (
          <div className="space-y-3 py-4">{[1,2,3].map(i => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <div className="space-y-6 py-2">
            {validRecords.length === 0 ? (
              <EmptyState
                size="compact"
                icon={<Clock className="h-10 w-10" />}
                title={t.noRecords}
              />
            ) : (
              <>
                {/* Timeline, agrupada por jornada. Com 1 jornada só (99% dos
                    dias) NENHUM cabeçalho aparece — não pode poluir o caso
                    normal. Com 2+, cada jornada ganha um cabeçalho com o total
                    trabalhado dela. */}
                {shifts.map((shift, i) => (
                  <div key={i} className={i > 0 ? 'pt-2' : undefined}>
                    {shifts.length > 1 && (
                      <div className="flex items-baseline justify-between mb-2 px-0.5">
                        <h4 className="text-sm font-semibold">
                          {t.shiftHeading.replace('{{n}}', String(i + 1))}
                        </h4>
                        <span className="text-xs text-muted-foreground">
                          {formatMinutes(shiftWorkedMinutes(shift))}
                        </span>
                      </div>
                    )}
                    <div className="relative pl-6">
                      <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-border" />
                      {shiftBuckets[i].map(renderRecordRow)}
                    </div>
                  </div>
                ))}

                {/* Totals */}
                <div className="border-t pt-4 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">{t.totals.worked}</p>
                    <p className="font-semibold">{formatMinutes(worked)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t.totals.break}</p>
                    <p className="font-semibold">{formatMinutes(breakMin)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t.totals.balance}</p>
                    <p className={cn('font-semibold', balance >= 0 ? 'text-success' : 'text-destructive')}>
                      {balance >= 0 ? '+' : ''}{formatMinutes(balance)}
                    </p>
                  </div>
                </div>
              </>
            )}

            {(invalidRecords.length > 0 || revokedAllowances.length > 0) && (
              <section className="border-t pt-4 space-y-3" aria-labelledby="time-audit-title">
                <div className="flex items-start gap-2">
                  <History className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <h4 id="time-audit-title" className="text-sm font-semibold">{t.audit.title}</h4>
                    <p className="text-xs text-muted-foreground">{t.audit.description}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {invalidRecords.map(renderInvalidRecord)}
                  {revokedAllowances.map(renderRevokedAllowance)}
                </div>
              </section>
            )}
          </div>
        )}
      </ResponsiveModal>

      {editingRecord && (
        <ManualPunchModal
          open={!!editingRecord}
          onOpenChange={(o) => { if (!o) setEditingRecord(null); }}
          employeeId={employeeId || ''}
          employeeName={employeeName}
          record={editingRecord}
          onSubmit={async (data) => {
            await updatePunch.mutateAsync({
              record: editingRecord,
              type: data.type,
              recordedAt: data.recordedAt,
              notes: data.notes,
            });
            setEditingRecord(null);
          }}
        />
      )}

      {addingPunch && employeeId && (
        <ManualPunchModal
          open={addingPunch}
          onOpenChange={setAddingPunch}
          employeeId={employeeId}
          employeeName={employeeName}
          initialDate={date}
          onSubmit={async (data) => {
            await registerManualPunch.mutateAsync(data);
            setAddingPunch(false);
          }}
        />
      )}

      <ResponsiveDialog
        open={!!deletingRecord}
        onOpenChange={(o) => {
          if (!o) {
            setDeletingRecord(null);
            setDeleteNotes('');
          }
        }}
        title={t.deleteConfirm.title}
        description={deletingRecord ? t.deleteConfirm.description
          .replace('{{type}}', typeLabel(deletingRecord.type))
          .replace('{{time}}', timeInTz(deletingRecord.recorded_at, timezone)) : undefined}
        dismissible={false}
        overlayPriority={OVERLAY_PRIORITY.destructive}
        footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deletePunch.isPending}
              onClick={() => {
                setDeletingRecord(null);
                setDeleteNotes('');
              }}
            >
              {t.deleteConfirm.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletePunch.isPending || !deleteNotes.trim()}
              onClick={async () => {
                if (!deletingRecord) return;
                await deletePunch.mutateAsync({ record: deletingRecord, notes: deleteNotes.trim() });
                setDeletingRecord(null);
                setDeleteNotes('');
              }}
            >
              {t.deleteConfirm.confirm}
            </Button>
          </div>
        )}
      >
        <div className="space-y-2 py-2">
          <Label htmlFor="delete-punch-notes">{t.deleteConfirm.notesLabel}</Label>
          <Textarea
            id="delete-punch-notes"
            value={deleteNotes}
            onChange={(event) => setDeleteNotes(event.target.value)}
            placeholder={t.deleteConfirm.notesPlaceholder}
          />
        </div>
      </ResponsiveDialog>

      <ResponsiveDialog
        open={grantingAllowance}
        onOpenChange={(o) => {
          if (!o) {
            setGrantingAllowance(false);
            setGrantReason('');
          }
        }}
        title={ta.grantTitle}
        description={ta.grantDescription.replace('{{date}}', formattedDate).replace('{{name}}', employeeName)}
        dismissible={false}
        footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={grantAllowance.isPending}
              onClick={() => {
                setGrantingAllowance(false);
                setGrantReason('');
              }}
            >
              {ta.cancel}
            </Button>
            <Button
              type="button"
              disabled={grantAllowance.isPending || !grantReason.trim() || !employeeId}
              onClick={async () => {
                if (!employeeId) return;
                try {
                  await grantAllowance.mutateAsync({ employeeId, date, reason: grantReason.trim() });
                  setGrantingAllowance(false);
                  setGrantReason('');
                } catch {
                  // O toast de erro já foi exibido pelo hook; mantém o motivo digitado.
                }
              }}
            >
              {ta.grantConfirm}
            </Button>
          </div>
        )}
      >
        <div className="space-y-2 py-2">
          <Label htmlFor="grant-allowance-reason">{ta.reasonLabel}</Label>
          <Textarea
            id="grant-allowance-reason"
            value={grantReason}
            maxLength={500}
            onChange={(event) => setGrantReason(event.target.value)}
            placeholder={ta.reasonPlaceholder}
          />
        </div>
      </ResponsiveDialog>

      <ResponsiveDialog
        open={!!revokingAllowance}
        onOpenChange={(o) => {
          if (!o) {
            setRevokingAllowance(null);
            setRevokeReason('');
          }
        }}
        title={ta.revokeTitle}
        description={ta.revokeDescription}
        dismissible={false}
        overlayPriority={OVERLAY_PRIORITY.destructive}
        footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={revokeAllowance.isPending}
              onClick={() => {
                setRevokingAllowance(null);
                setRevokeReason('');
              }}
            >
              {ta.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={revokeAllowance.isPending || !revokeReason.trim()}
              onClick={async () => {
                if (!revokingAllowance) return;
                try {
                  await revokeAllowance.mutateAsync({ allowanceId: revokingAllowance.id, reason: revokeReason.trim() });
                  setRevokingAllowance(null);
                  setRevokeReason('');
                } catch {
                  // O toast de erro já foi exibido pelo hook; mantém o motivo digitado.
                }
              }}
            >
              {ta.revokeConfirm}
            </Button>
          </div>
        )}
      >
        <div className="space-y-2 py-2">
          <Label htmlFor="revoke-allowance-reason">{ta.revokeReasonLabel}</Label>
          <Textarea
            id="revoke-allowance-reason"
            value={revokeReason}
            maxLength={500}
            onChange={(event) => setRevokeReason(event.target.value)}
            placeholder={ta.revokeReasonPlaceholder}
          />
        </div>
      </ResponsiveDialog>
    </>
  );
}
