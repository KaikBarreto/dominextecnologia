import { useEffect, useState } from 'react';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/DatePicker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { EmployeeBasic, PunchType, TimeRecord } from '@/hooks/useTimeRecords';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { timeInTz, todayInTz, zonedDateTimeToUtc } from '@/lib/timezone';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId?: string;
  employeeName?: string;
  employees?: EmployeeBasic[];
  initialDate?: string;
  /** Presente = modo edição (pré-preenche data/hora/tipo/observação do registro). */
  record?: TimeRecord | null;
  onSubmit: (data: { employeeId: string; type: PunchType; recordedAt: string; notes: string }) => Promise<void>;
}

export function ManualPunchModal({
  open,
  onOpenChange,
  employeeId,
  employeeName,
  employees = [],
  initialDate,
  record,
  onSubmit,
}: Props) {
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.employees.timeclock.manualPunch;
  const isEdit = !!record;

  const TYPE_OPTIONS: { value: PunchType; label: string }[] = [
    { value: 'clock_in', label: t.punchTypes.clock_in },
    { value: 'break_start', label: t.punchTypes.break_start },
    { value: 'break_end', label: t.punchTypes.break_end },
    { value: 'clock_out', label: t.punchTypes.clock_out },
  ];

  const [selectedEmployeeId, setSelectedEmployeeId] = useState(employeeId ?? '');
  const [type, setType] = useState<PunchType>(record?.type ?? 'clock_in');
  const [date, setDate] = useState(record ? record.date : initialDate ?? todayInTz(timezone));
  // A hora exibida é a do relógio da EMPRESA — `new Date(...)` formataria no fuso
  // do aparelho do gestor e deslocaria a batida em horas sem erro na tela.
  const [time, setTime] = useState(record ? timeInTz(record.recorded_at, timezone) : '');
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedEmployeeId(employeeId ?? record?.employee_id ?? '');
    setType(record?.type ?? 'clock_in');
    setDate(record?.date ?? initialDate ?? todayInTz(timezone));
    setTime(record ? timeInTz(record.recorded_at, timezone) : '');
    setNotes(record?.notes ?? '');
  }, [open, employeeId, initialDate, record, timezone]);

  const handleSubmit = async () => {
    if (!selectedEmployeeId || !time || !notes.trim()) return;
    setLoading(true);
    try {
      // A hora digitada é a do relógio da EMPRESA, no dia da empresa. Antes o
      // dia vinha de toISOString() (dia UTC, que às 22:00 de Brasília já virou)
      // e a hora era interpretada no fuso do aparelho do admin, então quem
      // lançava de outro fuso gravava o instante errado no espelho.
      const recordedAt = zonedDateTimeToUtc(date, time, timezone);
      await onSubmit({ employeeId: selectedEmployeeId, type, recordedAt, notes: notes.trim() });
      if (!isEdit) {
        setSelectedEmployeeId(employeeId ?? '');
        setType('clock_in');
        setDate(initialDate ?? todayInTz(timezone));
        setTime('');
        setNotes('');
      }
    } finally {
      setLoading(false);
    }
  };

  const footer = (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" disabled={loading} onClick={() => onOpenChange(false)}>{t.cancel}</Button>
      <Button onClick={handleSubmit} disabled={!selectedEmployeeId || !time || !notes.trim() || loading}>
        {loading ? t.submitting : isEdit ? t.submitEdit : t.submit}
      </Button>
    </div>
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={employeeName
        ? `${isEdit ? t.titlePrefixEdit : t.titlePrefix} ${employeeName}`
        : t.title}
      footer={footer}
      dismissible={!loading}
    >
      <div className="space-y-4 py-2">
        {!employeeId && !isEdit && (
          <div className="space-y-2">
            <Label>{t.employeeLabel}</Label>
            <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
              <SelectTrigger>
                <SelectValue placeholder={t.employeePlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {employees.map(employee => (
                  <SelectItem key={employee.id} value={employee.id}>{employee.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-2">
          <Label>{t.typeLabel}</Label>
          <Select value={type} onValueChange={(v) => setType(v as PunchType)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t.dateLabel}</Label>
          <DatePicker value={date} onValueChange={setDate} />
        </div>
        <div className="space-y-2">
          <Label>{t.timeLabel}</Label>
          <Input type="time" value={time} onChange={e => setTime(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>{t.notesLabel}</Label>
          <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder={isEdit ? t.notesPlaceholderEdit : t.notesPlaceholder} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
