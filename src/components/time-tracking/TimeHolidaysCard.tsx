import { useMemo, useState } from 'react';
import { CalendarHeart, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/DatePicker';
import { LabeledSwitch } from '@/components/ui/labeled-switch';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { EmptyState } from '@/components/mobile/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { useTimeHolidays, type HolidayRow } from '@/hooks/useTimeHolidays';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { OVERLAY_PRIORITY } from '@/contexts/OverlayCoordinatorContext';

type Recurrence = 'once' | 'yearly';

interface FormState {
  id: string | null;
  date: string;
  name: string;
  recurrence: Recurrence;
}

const EMPTY_FORM: FormState = { id: null, date: '', name: '', recurrence: 'once' };

/** Data civil sem passar por Date/fuso: recorrente mostra só dia/mês. */
function formatHolidayDate(row: Pick<HolidayRow, 'date' | 'is_recurring'>) {
  const [year, month, day] = row.date.split('-');
  return row.is_recurring ? `${day}/${month}` : `${day}/${month}/${year}`;
}

export function TimeHolidaysCard() {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.employees.timeclock.settings.holidays;
  const {
    companyHolidays, nationalHolidays, isLoading, createHoliday, updateHoliday, deleteHoliday,
  } = useTimeHolidays();

  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<HolidayRow | null>(null);

  const currentYear = String(new Date().getFullYear());
  // Nacionais do ano corrente: recorrentes sempre, móveis só se forem deste ano.
  const nationalThisYear = useMemo(
    () => nationalHolidays
      .filter(row => row.is_recurring || row.date.startsWith(currentYear))
      .sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5))),
    [nationalHolidays, currentYear],
  );

  const sortedCompany = useMemo(
    () => [...companyHolidays].sort((a, b) => (
      a.is_recurring === b.is_recurring
        ? (a.is_recurring ? a.date.slice(5).localeCompare(b.date.slice(5)) : a.date.localeCompare(b.date))
        : a.is_recurring ? -1 : 1
    )),
    [companyHolidays],
  );

  const openCreate = () => {
    setFormError(null);
    setForm({ ...EMPTY_FORM });
  };

  const openEdit = (row: HolidayRow) => {
    setFormError(null);
    setForm({ id: row.id, date: row.date, name: row.name, recurrence: row.is_recurring ? 'yearly' : 'once' });
  };

  const closeForm = () => {
    setForm(null);
    setFormError(null);
  };

  const saving = createHoliday.isPending || updateHoliday.isPending;

  const submit = async () => {
    if (!form) return;
    const name = form.name.trim();
    if (!form.date || !name) {
      setFormError(t.requiredError);
      return;
    }
    const input = { date: form.date, name, is_recurring: form.recurrence === 'yearly' };
    try {
      if (form.id) await updateHoliday.mutateAsync({ id: form.id, ...input });
      else await createHoliday.mutateAsync(input);
      closeForm();
    } catch {
      // O toast de erro já foi exibido pelo hook; mantém o formulário aberto.
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteHoliday.mutateAsync(deleting.id);
      setDeleting(null);
    } catch {
      // O toast de erro já foi exibido pelo hook.
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="text-base">{t.title}</CardTitle>
            <p className="text-sm text-muted-foreground">{t.description}</p>
          </div>
          <Button size="sm" className="gap-2 shrink-0" onClick={openCreate}>
            <Plus className="h-4 w-4" /> {t.add}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-2">{[1, 2].map(i => <Skeleton key={i} className="h-12" />)}</div>
        ) : sortedCompany.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<CalendarHeart className="h-10 w-10" />}
            title={t.emptyTitle}
            description={t.emptyDescription}
            action={{ label: t.add, onClick: openCreate }}
          />
        ) : (
          <div className="rounded-lg border divide-y">
            {sortedCompany.map(row => (
              <div key={row.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="w-[84px] shrink-0 text-sm font-semibold tabular-nums">{formatHolidayDate(row)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm break-words">{row.name}</p>
                  {row.is_recurring && (
                    <Badge className="mt-1 bg-slate-600 text-white hover:bg-slate-600 text-[10px] px-1.5 py-0">
                      {t.recurringBadge}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <Button
                    type="button"
                    variant="edit-ghost"
                    size="icon"
                    className="h-9 w-9"
                    aria-label={t.edit}
                    title={t.edit}
                    onClick={() => openEdit(row)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="destructive-ghost"
                    size="icon"
                    className="h-9 w-9"
                    aria-label={t.delete}
                    title={t.delete}
                    onClick={() => setDeleting(row)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {nationalThisYear.length > 0 && (
          <Collapsible>
            <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-medium hover:bg-muted/40">
              <span>{t.nationalTitle} ({nationalThisYear.length})</span>
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2">
              <p className="px-1 pb-2 text-xs text-muted-foreground">{t.nationalHint}</p>
              <div className="rounded-lg border divide-y">
                {nationalThisYear.map(row => (
                  <div key={row.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="w-[84px] shrink-0 font-medium tabular-nums">
                      {formatHolidayDate({ date: row.date, is_recurring: true })}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-muted-foreground">{row.name}</span>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>

      <ResponsiveModal
        open={!!form}
        onOpenChange={(open) => { if (!open) closeForm(); }}
        title={form?.id ? t.editTitle : t.createTitle}
        className="sm:max-w-[440px]"
        footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={saving} onClick={closeForm}>{t.cancel}</Button>
            <Button type="button" disabled={saving} onClick={submit}>{t.save}</Button>
          </div>
        )}
      >
        {form && (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="holiday-date">{t.dateLabel}</Label>
              <DatePicker
                id="holiday-date"
                value={form.date}
                onValueChange={(value) => { setFormError(null); setForm(current => current && { ...current, date: value || '' }); }}
                ariaInvalid={!!formError && !form.date}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-name">{t.nameLabel}</Label>
              <Input
                id="holiday-name"
                value={form.name}
                maxLength={120}
                placeholder={t.namePlaceholder}
                aria-invalid={!!formError && !form.name.trim()}
                onChange={(event) => { setFormError(null); setForm(current => current && { ...current, name: event.target.value }); }}
              />
            </div>
            <div className="space-y-2">
              <Label className="block">{t.recurringLabel}</Label>
              <LabeledSwitch<Recurrence>
                value={form.recurrence}
                onChange={(value) => setForm(current => current && { ...current, recurrence: value })}
                off={{ value: 'once', label: t.recurringOnce }}
                on={{ value: 'yearly', label: t.recurringYearly }}
                aria-label={t.recurringLabel}
              />
            </div>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          </div>
        )}
      </ResponsiveModal>

      <ResponsiveDialog
        open={!!deleting}
        onOpenChange={(open) => { if (!open) setDeleting(null); }}
        title={t.deleteTitle}
        description={deleting
          ? t.deleteDescription.replace('{{name}}', deleting.name).replace('{{date}}', formatHolidayDate(deleting))
          : undefined}
        dismissible={false}
        overlayPriority={OVERLAY_PRIORITY.destructive}
        footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={deleteHoliday.isPending} onClick={() => setDeleting(null)}>
              {t.cancel}
            </Button>
            <Button type="button" variant="destructive" disabled={deleteHoliday.isPending} onClick={confirmDelete}>
              {t.deleteConfirm}
            </Button>
          </div>
        )}
      >
        <span className="sr-only">{t.deleteTitle}</span>
      </ResponsiveDialog>
    </Card>
  );
}
