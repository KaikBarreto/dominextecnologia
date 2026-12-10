import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatDate } from '@/lib/format';
import { buildScheduleOverrideReason, type ScheduleConflictItem } from '@/lib/scheduleBooking';

const MAX_REASON_LENGTH = 500;

interface ScheduleConflictDialogProps {
  open: boolean;
  conflicts: ScheduleConflictItem[];
  canOverride: boolean;
  isLoading?: boolean;
  onCancel: () => void;
  onOverride: (reason: string) => void;
}

export function ScheduleConflictDialog({
  open,
  conflicts,
  canOverride,
  isLoading = false,
  onCancel,
  onOverride,
}: ScheduleConflictDialogProps) {
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.schedule.conflictDialog;
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) setReason('');
  }, [open]);

  const conflictLabels = conflicts.slice(0, 3).map((conflict) => {
    const number = conflict.order_number ? `OS #${conflict.order_number}` : t.otherService;
    const names = conflict.assignee_names?.join(', ');
    const date = conflict.scheduled_date
      ? formatDate(conflict.scheduled_date, locale, timezone, { year: undefined })
      : null;
    const time = conflict.scheduled_time?.slice(0, 5);
    return [number, names, [date, time].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  });

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next && !isLoading) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {t.title}
          </AlertDialogTitle>
          <AlertDialogDescription>{t.description}</AlertDialogDescription>
        </AlertDialogHeader>

        {conflictLabels.length > 0 && (
          <ul className="space-y-1 rounded-md border bg-muted/40 p-3 text-sm">
            {conflictLabels.map((label, index) => <li key={`${label}-${index}`}>{label}</li>)}
          </ul>
        )}

        {canOverride ? (
          <div className="space-y-2">
            <Label htmlFor="schedule-conflict-reason">{t.reasonLabel}</Label>
            <Textarea
              id="schedule-conflict-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t.reasonPlaceholder}
              maxLength={MAX_REASON_LENGTH}
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">{t.auditNote}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t.blocked}</p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading} onClick={onCancel}>{t.back}</AlertDialogCancel>
          {canOverride && (
            <AlertDialogAction
              disabled={isLoading}
              onClick={(event) => {
                event.preventDefault();
                onOverride(buildScheduleOverrideReason(reason, t));
              }}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t.confirm}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
