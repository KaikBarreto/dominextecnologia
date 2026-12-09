import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Download, Eye, Clock, Plus } from 'lucide-react';
import { useTimeHistory, formatMinutes, type TimeSheet } from '@/hooks/useTimeRecords';
import { useAdminTimeSheet, useManualPunchMutation } from '@/hooks/useTimeRecords';
import { useIsMobile } from '@/hooks/use-mobile';
import { exportToCSV } from '@/utils/exportTimesheets';
import { TimeDayDetailModal } from './TimeDayDetailModal';
import { ManualPunchModal } from './ManualPunchModal';
import { DateRangeFilter, useDateRangeFilter } from '@/components/ui/DateRangeFilter';
import { format } from 'date-fns';
import { timeInTz, todayInTz } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { FilterSheet } from '@/components/mobile/FilterSheet';
import { FilterCheckboxGroup } from '@/components/mobile/FilterCheckboxGroup';
import { FilterButton } from '@/components/ui/FilterButton';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { SortableTableHead } from '@/components/ui/SortableTableHead';
import { useTableSort } from '@/hooks/useTableSort';
import { MobileListItem, type ItemAction } from '@/components/mobile/MobileListItem';
import { EmptyState } from '@/components/mobile/EmptyState';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { supabase } from '@/integrations/supabase/client';
import {
  auditOnlyDayKeys, countShiftsPerDay, shiftCountKey, formatShiftOutTime, type ShiftCountRecord,
} from '@/lib/ponto/shifts';

type HistorySheet = TimeSheet & { _auditOnly?: boolean };

const historyStatusOf = (sheet: HistorySheet) => sheet._auditOnly ? 'audit_only' : sheet.status;

export function TimeHistory() {
  const { locale, timezone } = useAppLocaleContext();
  const tc = MESSAGES[locale].app.employees.timeclock;

  // Status label map derived from translations
  const STATUS_LABELS: Record<string, { label: string; className: string }> = {
    open: { label: tc.historyStatus.open, className: 'bg-info text-white' },
    complete: { label: tc.historyStatus.complete, className: 'bg-success text-white' },
    incomplete: { label: tc.historyStatus.incomplete, className: 'bg-warning text-white' },
    justified: { label: tc.historyStatus.justified, className: 'bg-info text-white' },
    holiday: { label: tc.historyStatus.holiday, className: 'bg-muted text-muted-foreground' },
    day_off: { label: tc.historyStatus.day_off, className: 'bg-muted text-muted-foreground' },
    missing: { label: tc.historyStatus.missing, className: 'bg-destructive text-destructive-foreground' },
    audit_only: { label: tc.historyStatus.auditOnly, className: 'bg-destructive/10 text-destructive border border-destructive/20' },
  };

  const { employees } = useAdminTimeSheet();
  const isMobile = useIsMobile();
  // Filtros multi-select: vazio = "todos" (mostra tudo). Mobile e desktop usam FilterCheckboxGroup.
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [detailSheet, setDetailSheet] = useState<{
    employeeId: string; employeeName: string; date: string; holidayName: string | null; expectedMin: number | null;
  } | null>(null);
  const [manualPunchOpen, setManualPunchOpen] = useState(false);
  const registerManualPunch = useManualPunchMutation();
  const { preset, range, setPreset, setRange } = useDateRangeFilter('this_month');

  const startDate = range.from ? format(range.from, 'yyyy-MM-dd') : undefined;
  const endDate = range.to ? format(range.to, 'yyyy-MM-dd') : undefined;

  // Hook não suporta arrays: trazemos por período/employee único (quando 1 selecionado)
  // e filtramos multi-select client-side. Em single-select desktop, server-side equivalente.
  const { data: rawSheets = [] } = useTimeHistory({
    employeeId: employeeIds.length === 1 ? employeeIds[0] : undefined,
    startDate,
    endDate,
    status: statusFilter.length === 1 && statusFilter[0] !== 'audit_only' ? statusFilter[0] : undefined,
  });

  const actualSheets = useMemo(() => {
    return rawSheets.filter(sh => {
      if (employeeIds.length > 1 && (!sh.employee_id || !employeeIds.includes(sh.employee_id))) return false;
      return true;
    });
  }, [rawSheets, employeeIds]);

  // ─── Contagem de jornadas por dia ───
  // Uma query ADICIONAL, com o MESMO recorte de período/funcionário que a
  // tela já aplica (nunca período aberto) — só as colunas que
  // `countShiftsPerDay` precisa, sem `select('*')`. O badge "N jornadas" só
  // existe pra avisar que 08:00→17:00 + 23:00→01:10 são DUAS jornadas, não um
  // erro de digitação.
  const { data: shiftCountRecords = [] } = useQuery({
    queryKey: ['timeRecordsShiftCounts', startDate, endDate, employeeIds.length === 1 ? employeeIds[0] : null],
    queryFn: async () => {
      const pageSize = 1000;
      const records: ShiftCountRecord[] = [];

      for (let from = 0; ; from += pageSize) {
        let query = supabase
          .from('time_records')
          .select('id, employee_id, date, type, recorded_at, is_valid')
          .order('date', { ascending: true })
          .order('recorded_at', { ascending: true })
          .order('id', { ascending: true });
        if (startDate) query = query.gte('date', startDate);
        if (endDate) query = query.lte('date', endDate);
        if (employeeIds.length === 1) query = query.eq('employee_id', employeeIds[0]);

        const { data, error } = await query.range(from, from + pageSize - 1);
        if (error) throw error;
        const page = (data ?? []) as ShiftCountRecord[];
        records.push(...page);
        if (page.length < pageSize) break;
      }

      return records;
    },
    enabled: !!startDate && !!endDate,
  });

  const shiftCounts = useMemo(() => countShiftsPerDay(shiftCountRecords), [shiftCountRecords]);
  const auditDayKeys = useMemo(() => auditOnlyDayKeys(shiftCountRecords), [shiftCountRecords]);

  const sheets = useMemo<HistorySheet[]>(() => {
    const actualKeys = new Set(actualSheets.map(sheet => shiftCountKey(sheet.employee_id, sheet.date)));
    const auditSheets: HistorySheet[] = [];

    for (const key of auditDayKeys) {
      if (actualKeys.has(key)) continue;
      const separator = key.lastIndexOf('|');
      const employeeId = key.slice(0, separator);
      const date = key.slice(separator + 1);
      if (!employeeId || !date) continue;
      if (employeeIds.length > 0 && !employeeIds.includes(employeeId)) continue;

      auditSheets.push({
        id: `audit-only:${key}`,
        company_id: '',
        user_id: null,
        employee_id: employeeId,
        date,
        first_clock_in: null,
        last_clock_out: null,
        total_worked_min: 0,
        total_break_min: 0,
        expected_min: 0,
        balance_min: 0,
        status: 'incomplete',
        justified_by: null,
        justification: null,
        created_at: `${date}T00:00:00`,
        _auditOnly: true,
      });
    }

    return [...actualSheets, ...auditSheets].filter(sheet => (
      statusFilter.length === 0 || statusFilter.includes(historyStatusOf(sheet))
    ));
  }, [actualSheets, auditDayKeys, employeeIds, statusFilter]);

  const visibleSheets = useMemo(
    () => sheets.filter(sheet => !sheet._auditOnly),
    [sheets],
  );

  const shiftsOf = (sh: TimeSheet) => shiftCounts.get(shiftCountKey(sh.employee_id, sh.date)) ?? 0;

  const getName = (empId: string | null) => employees.find(e => e.id === empId)?.name || '—';

  const formatClockOut = (sh: TimeSheet) =>
    sh.last_clock_out ? formatShiftOutTime(sh.last_clock_out, sh.date, timezone, tc.shifts.nextDaySuffix) : '—';

  // Pré-calcula campos derivados pra alimentar o useTableSort: nome do funcionário,
  // timestamps absolutos pra horário (ordenar como número), etc. O hook usa
  // `localeCompare` em strings, `aVal - bVal` em números — então convertemos.
  const sheetsForSort = useMemo(() => {
    return sheets.map(sh => ({
      ...sh,
      _employee_name: getName(sh.employee_id),
      _date_ts: new Date(sh.date + 'T12:00:00').getTime(),
      _in_ts: sh.first_clock_in ? new Date(sh.first_clock_in).getTime() : 0,
      _out_ts: sh.last_clock_out ? new Date(sh.last_clock_out).getTime() : 0,
      _status_sort: historyStatusOf(sh),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheets, employees]);

  const { sortedItems, sortConfig, handleSort } = useTableSort(sheetsForSort, '_date_ts', 'desc');

  const totals = useMemo(() => {
    const countedSheets = visibleSheets.filter(sheet => sheet._countsInTotals !== false);
    const totalExpected = countedSheets.reduce((s, sh) => s + (sh.expected_min || 0), 0);
    const totalWorked = countedSheets.reduce((s, sh) => s + (sh.total_worked_min || 0), 0);
    return { totalExpected, totalWorked, balance: totalWorked - totalExpected };
  }, [visibleSheets]);

  const handleViewDetail = (sh: HistorySheet) => {
    const name = getName(sh.employee_id);
    setDetailSheet({
      employeeId: sh.employee_id || '',
      employeeName: name,
      date: sh.date,
      holidayName: sh._holidayName ?? null,
      expectedMin: sh._auditOnly ? null : sh.expected_min,
    });
  };

  const activeFilterCount =
    (employeeIds.length > 0 ? 1 : 0) +
    (statusFilter.length > 0 ? 1 : 0) +
    (preset !== 'this_month' ? 1 : 0);

  const clearFilters = () => {
    setEmployeeIds([]);
    setStatusFilter([]);
    setPreset('this_month');
  };

  const tf = tc.historyFilters;
  const tt = tc.historyTable;
  const tot = tc.historyTotals;
  const em = tc.historyEmpty;

  // ----------------------------------------------------------------
  // Filtros — multi-select (FilterCheckboxGroup) tanto no mobile quanto desktop.
  // Vazio = mostra tudo; marcar 1+ filtra. Mesmo estado array em ambos os modos.
  // ----------------------------------------------------------------
  const filtersBody = (
    <>
      <FilterCheckboxGroup
        label={tf.employeeLabel}
        selected={employeeIds}
        onChange={setEmployeeIds}
        emptyLabel={tf.allEmployees}
        options={employees.map(e => ({ value: e.id, label: e.name }))}
      />
      <div className="space-y-2">
        <Label className="text-xs">{tf.periodLabel}</Label>
        <DateRangeFilter value={range} preset={preset} onPresetChange={setPreset} onRangeChange={setRange} />
      </div>
      <FilterCheckboxGroup
        label={tf.statusLabel}
        selected={statusFilter}
        onChange={setStatusFilter}
        emptyLabel={tf.allStatuses}
        options={[
          { value: 'complete', label: tf.statusComplete },
          { value: 'incomplete', label: tf.statusIncomplete },
          { value: 'missing', label: tf.statusMissing },
          { value: 'justified', label: tf.statusJustified },
          { value: 'audit_only', label: tf.statusAuditOnly },
        ]}
      />
    </>
  );

  const countLabel = sheets.length === 1
    ? tc.historyCount.one.replace('{{count}}', String(sheets.length))
    : tc.historyCount.other.replace('{{count}}', String(sheets.length));

  return (
    <div className="space-y-4">
      {/* Filtros: mobile mantém FilterSheet (multi-select via checkbox); desktop
          consolida tudo num FilterButton standard (pattern sistema-wide v1.9.9). */}
      {isMobile ? (
        <div className="flex items-center justify-between gap-2">
          <FilterSheet activeCount={activeFilterCount} onClear={clearFilters}>
            {filtersBody}
          </FilterSheet>
          <div className="flex items-center gap-2">
            <Button size="sm" className="gap-2 h-9" onClick={() => setManualPunchOpen(true)}>
              <Plus className="h-4 w-4" /> {tc.addPunch}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-2 h-9"
              onClick={() => exportToCSV(visibleSheets, employees, locale, timezone, shiftCounts)}
              disabled={visibleSheets.length === 0}
              aria-label="CSV"
            >
              <Download className="h-4 w-4" /> <span className="sr-only sm:not-sr-only">CSV</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {countLabel}
          </p>
          <div className="flex items-center gap-2">
            <Button size="sm" className="gap-2 h-9" onClick={() => setManualPunchOpen(true)}>
              <Plus className="h-4 w-4" /> {tc.addPunch}
            </Button>
            <FilterButton activeCount={activeFilterCount} onClear={clearFilters}>
              {filtersBody}
            </FilterButton>
            <Button
              variant="outline"
              size="sm"
              className="gap-2 h-9"
              onClick={() => exportToCSV(visibleSheets, employees, locale, timezone, shiftCounts)}
              disabled={visibleSheets.length === 0}
            >
              <Download className="h-4 w-4" /> CSV
            </Button>
          </div>
        </div>
      )}

      {/* Totals summary (mobile = sticky top compact, desktop = bottom of card) */}
      {isMobile && visibleSheets.length > 0 && (
        <Card>
          <CardContent className="p-3 flex flex-wrap gap-3 text-xs">
            <span>{tot.expected}: <strong>{formatMinutes(totals.totalExpected)}</strong></span>
            <span>{tot.worked}: <strong>{formatMinutes(totals.totalWorked)}</strong></span>
            <span className={cn('font-semibold', totals.balance >= 0 ? 'text-success' : 'text-destructive')}>
              {tot.balance}: {totals.balance >= 0 ? '+' : ''}{formatMinutes(totals.balance)}
            </span>
          </CardContent>
        </Card>
      )}

      {/* Content */}
      {isMobile ? (
        sheets.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<Clock className="h-10 w-10" />}
            title={em.title}
            description={
              activeFilterCount > 0
                ? em.descriptionFiltered
                : em.descriptionEmpty
            }
            action={activeFilterCount === 0 ? { label: tc.addPunch, onClick: () => setManualPunchOpen(true) } : undefined}
          />
        ) : (
          <div className="rounded-xl border bg-card overflow-hidden">
            {sheets.map(sh => {
              const stCfg = STATUS_LABELS[historyStatusOf(sh)] || STATUS_LABELS.open;
              const itemActions: ItemAction[] = [
                {
                  key: 'view',
                  label: tc.viewDetails,
                  icon: <Eye className="h-4 w-4" />,
                  onClick: () => handleViewDetail(sh),
                },
              ];

              const shiftsCount = shiftsOf(sh);
              const subtitleParts: string[] = [];
              if (sh._auditOnly) {
                subtitleParts.push(tc.historyAuditOnlyDescription);
              } else if (sh.status === 'missing') {
                subtitleParts.push(tc.historyStatus.missing);
              } else if (sh._synthetic && sh._allowance) {
                subtitleParts.push(sh._allowance.reason);
              } else {
                subtitleParts.push(`${tc.todaySubtitle.clockIn} ${sh.first_clock_in ? timeInTz(sh.first_clock_in, timezone) : '—'}`);
                subtitleParts.push(`${tc.todaySubtitle.clockOut} ${formatClockOut(sh)}`);
                subtitleParts.push(sh.total_worked_min != null ? formatMinutes(sh.total_worked_min) : '—');
              }

              return (
                <MobileListItem
                  key={sh.id}
                  onClick={() => handleViewDetail(sh)}
                  actions={itemActions}
                  title={
                    <div className="flex items-baseline gap-2">
                      <span className="truncate">{getName(sh.employee_id)}</span>
                      <span className="text-xs font-normal text-muted-foreground shrink-0">
                        {format(new Date(sh.date + 'T12:00:00'), 'dd/MM')}
                      </span>
                    </div>
                  }
                  subtitle={subtitleParts.join(' • ')}
                  trailing={
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge className={cn('text-[10px] shrink-0 whitespace-nowrap', stCfg.className)}>
                        {stCfg.label}
                      </Badge>
                      {sh._offDayWorked && (
                        <Badge className="text-[10px] shrink-0 whitespace-nowrap bg-info text-white hover:bg-info">
                          {sh._offDayWorked === 'holiday' ? tc.offDayWorked.holiday : tc.offDayWorked.dayOff}
                        </Badge>
                      )}
                      {shiftsCount > 1 && (
                        <Badge variant="muted" className="text-[10px] shrink-0 whitespace-nowrap">
                          {(shiftsCount === 1 ? tc.shifts.count.one : tc.shifts.count.other).replace('{{count}}', String(shiftsCount))}
                        </Badge>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
        )
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableTableHead sortKey="_date_ts" sortConfig={sortConfig} onSort={handleSort}>{tt.date}</SortableTableHead>
                    <SortableTableHead sortKey="_employee_name" sortConfig={sortConfig} onSort={handleSort}>{tt.employee}</SortableTableHead>
                    <SortableTableHead sortKey="_in_ts" sortConfig={sortConfig} onSort={handleSort} className="hidden sm:table-cell">{tt.clockIn}</SortableTableHead>
                    <SortableTableHead sortKey="_out_ts" sortConfig={sortConfig} onSort={handleSort} className="hidden sm:table-cell">{tt.clockOut}</SortableTableHead>
                    <SortableTableHead sortKey="total_worked_min" sortConfig={sortConfig} onSort={handleSort}>{tt.worked}</SortableTableHead>
                    <SortableTableHead sortKey="balance_min" sortConfig={sortConfig} onSort={handleSort} className="hidden md:table-cell">{tt.balance}</SortableTableHead>
                    <SortableTableHead sortKey="_status_sort" sortConfig={sortConfig} onSort={handleSort}>{tt.status}</SortableTableHead>
                    <SortableTableHead sortKey="" sortConfig={sortConfig} onSort={() => {}} className="text-right">{tt.actions}</SortableTableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedItems.map(sh => {
                    const stCfg = STATUS_LABELS[historyStatusOf(sh)] || STATUS_LABELS.open;
                    return (
                      <TableRow key={sh.id} className="hover:bg-muted/30">
                        <TableCell>{format(new Date(sh.date + 'T12:00:00'), 'dd/MM/yyyy')}</TableCell>
                        <TableCell className="font-medium">{sh._employee_name}</TableCell>
                        <TableCell className="hidden sm:table-cell">{sh.first_clock_in ? timeInTz(sh.first_clock_in, timezone) : '—'}</TableCell>
                        <TableCell className="hidden sm:table-cell">{formatClockOut(sh)}</TableCell>
                        <TableCell>{!sh._auditOnly && sh.total_worked_min != null ? formatMinutes(sh.total_worked_min) : '—'}</TableCell>
                        <TableCell className={cn(
                          'hidden md:table-cell font-medium',
                          !sh._auditOnly && ((sh.balance_min ?? 0) >= 0 ? 'text-success' : 'text-destructive'),
                        )}>
                          {!sh._auditOnly && sh.balance_min != null ? `${sh.balance_min >= 0 ? '+' : ''}${formatMinutes(sh.balance_min)}` : '—'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge className={cn('text-xs', stCfg.className)}>{stCfg.label}</Badge>
                            {sh._offDayWorked && (
                              <Badge className="text-xs whitespace-nowrap bg-info text-white hover:bg-info">
                                {sh._offDayWorked === 'holiday' ? tc.offDayWorked.holiday : tc.offDayWorked.dayOff}
                              </Badge>
                            )}
                            {shiftsOf(sh) > 1 && (
                              <Badge variant="muted" className="text-xs whitespace-nowrap">
                                {(shiftsOf(sh) === 1 ? tc.shifts.count.one : tc.shifts.count.other).replace('{{count}}', String(shiftsOf(sh)))}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleViewDetail(sh)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {sortedItems.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="p-0">
                        <EmptyState
                          size="compact"
                          icon={<Clock className="h-10 w-10" />}
                          title={em.title}
                          description={
                            activeFilterCount > 0
                              ? em.descriptionFiltered
                              : em.descriptionEmpty
                          }
                          action={activeFilterCount === 0 ? { label: tc.addPunch, onClick: () => setManualPunchOpen(true) } : undefined}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            {visibleSheets.length > 0 && (
              <div className="border-t px-4 py-3 flex flex-wrap gap-4 text-sm">
                <span>{tot.expected}: <strong>{formatMinutes(totals.totalExpected)}</strong></span>
                <span>{tot.worked}: <strong>{formatMinutes(totals.totalWorked)}</strong></span>
                <span className={cn('font-semibold', totals.balance >= 0 ? 'text-success' : 'text-destructive')}>
                  {tot.balance}: {totals.balance >= 0 ? '+' : ''}{formatMinutes(totals.balance)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <TimeDayDetailModal
        open={!!detailSheet}
        onOpenChange={() => setDetailSheet(null)}
        employeeId={detailSheet?.employeeId || null}
        employeeName={detailSheet?.employeeName || ''}
        date={detailSheet?.date || todayInTz(timezone)}
        holidayName={detailSheet?.holidayName ?? null}
        expectedMin={detailSheet?.expectedMin ?? null}
      />
      <ManualPunchModal
        open={manualPunchOpen}
        onOpenChange={setManualPunchOpen}
        employees={employees}
        onSubmit={async (data) => {
          await registerManualPunch.mutateAsync(data);
          setManualPunchOpen(false);
        }}
      />
    </div>
  );
}
