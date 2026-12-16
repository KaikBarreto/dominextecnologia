import { useEffect, useState } from 'react';
import { ArrowLeft, ClipboardCheck, Copy, Eye, Loader2, Pause, Play, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/mobile/EmptyState';
import { useSalesKnowledgeAdmin } from '@/hooks/useSalesKnowledgeAssessment';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { salesKnowledgeText } from '@/lib/salesKnowledgeText';
import { useSalesKnowledgeDeadline } from '@/hooks/useSalesKnowledgeDeadline';
import { formatSalesKnowledgeDeadline } from '@/lib/salesKnowledgeAssessment';
import type { SalesKnowledgeAttempt } from '@/lib/salesKnowledgeAssessment';
import { SalesKnowledgeResult } from './SalesKnowledgeResult';

export function SalesKnowledgeAdmin({ enabled }: { enabled: boolean }) {
  const { locale, timezone } = useAppLocaleContext();
  const t = salesKnowledgeText(locale);
  const { toast } = useToast();
  const [assessmentId, setAssessmentId] = useState<string>();
  const [selected, setSelected] = useState<SalesKnowledgeAttempt | null>(null);
  const [preview, setPreview] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const { catalog, attempts, toggle } = useSalesKnowledgeAdmin(enabled, assessmentId);
  useEffect(() => { if (!assessmentId && catalog.data?.[0]) setAssessmentId(catalog.data[0].id); }, [catalog.data, assessmentId]);
  const assessment = catalog.data?.find(a => a.id === assessmentId) ?? catalog.data?.[0];
  const { closed } = useSalesKnowledgeDeadline(assessment);
  if (!enabled) return null;
  if (catalog.isLoading) return <p role="status" className="flex gap-2"><Loader2 className="animate-spin" size={18} />{t.loading}</p>;
  if (catalog.isError) return <div role="alert" className="space-y-3"><p>{t.error}</p><Button variant="outline" onClick={() => catalog.refetch()}>{t.retry}</Button></div>;
  if (!assessment) return <EmptyState icon={<ClipboardCheck />} title={t.noCatalog} description={t.noCatalogHelp} />;
  const url = `${window.location.origin}/avaliacao-comercial/${assessment.code}`;
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopyFailed(false); toast({ title: t.copied }); }
    catch { setCopyFailed(true); toast({ title: t.copyError, variant: 'destructive' }); }
  }
  async function toggleActive() {
    try { await toggle.mutateAsync({ id: assessment!.id, active: !assessment!.is_active }); }
    catch { toast({ title: t.toggleError, variant: 'destructive' }); }
  }
  const items = attempts.data?.pages.flatMap(p => p.items) ?? [];
  const total = attempts.data?.pages[0]?.count ?? 0;
  const submittedAt = (value: string) => new Date(value).toLocaleString(locale, { timeZone: timezone, dateStyle: 'short', timeStyle: 'short' });

  if (selected || preview) return <div className="mx-auto max-w-4xl space-y-6">
    <Button variant="outline" className="gap-2" onClick={() => { setSelected(null); setPreview(false); }}><ArrowLeft size={16} />{t.previous}</Button>
    {selected && <p className="break-words text-sm text-muted-foreground">{selected.participant_email} · {submittedAt(selected.submitted_at)}</p>}
    <SalesKnowledgeResult language={locale} preview={preview} result={selected?.result ?? {
      participant_name: '', title: assessment.title, version: assessment.version, correct_count: 0, total: assessment.questions.length, percentage: 0, submitted_at: '',
      questions: assessment.questions.map(q => ({ ...q, selected: -1, is_correct: false })),
    }} />
  </div>;

  return <section className="space-y-6">
    <div className="flex flex-col gap-4 border-b pb-6 lg:flex-row lg:items-start lg:justify-between">
      <div className="space-y-2"><h2 className="text-xl font-semibold">{t.title}</h2><p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{t.adminHelp}</p>
        <div className="flex flex-wrap items-center gap-3 text-xs"><span className={`rounded px-2 py-1 font-semibold text-white ${assessment.is_active && !closed ? 'bg-emerald-600' : 'bg-slate-600'}`}>{closed ? t.closed : assessment.is_active ? t.active : t.inactive}</span><span>{assessment.questions.length} questões · {t.version} {assessment.version} · Português</span></div>
      </div>
      <div className="flex flex-wrap gap-2"><Button className="gap-2" onClick={copy}><Copy size={16} />{t.copy}</Button><Button variant="outline" className="gap-2" disabled={toggle.isPending || closed} onClick={toggleActive}>{toggle.isPending ? <Loader2 size={16} className="animate-spin" /> : assessment.is_active ? <Pause size={16} /> : <Play size={16} />}{assessment.is_active ? t.pause : t.resume}</Button></div>
    </div>
    {assessment.closes_at && <p className="text-sm text-muted-foreground">{t.deadlineLabel}: <strong>{formatSalesKnowledgeDeadline(assessment.closes_at, assessment.closes_timezone, locale)}</strong>{closed && <span className="mt-1 block">{t.closedAdminHelp}</span>}</p>}
    {catalog.data && catalog.data.length > 1 && <label className="flex flex-wrap items-center gap-2 text-sm">{t.version}<select className="min-h-11 rounded border bg-background px-3" value={assessment.id} onChange={e => setAssessmentId(e.target.value)}>{catalog.data.map(a => <option key={a.id} value={a.id}>{a.version} · {a.title}</option>)}</select></label>}
    {copyFailed && <Input value={url} readOnly aria-label={t.copy} onFocus={e => e.target.select()} />}
    <Button variant="outline" className="gap-2" onClick={() => setPreview(true)}><Eye size={16} />{t.preview}</Button>
    <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{items.length} / {total} {t.count}</p><Button variant="ghost" size="icon" aria-label={t.retry} disabled={attempts.isFetching} onClick={() => attempts.refetch()}><RefreshCw size={16} className={attempts.isFetching ? 'animate-spin' : ''} /></Button></div>
    {attempts.isLoading ? <p role="status">{t.loading}</p> : attempts.isError ? <div role="alert" className="space-y-3"><p>{t.error}</p><Button variant="outline" onClick={() => attempts.refetch()}>{t.retry}</Button></div>
      : !items.length ? <EmptyState icon={<ClipboardCheck />} title={t.empty} description={t.emptyHelp} />
      : <div className="overflow-hidden rounded-lg border"><div className="hidden grid-cols-[minmax(0,1fr)_100px_180px_140px] gap-4 border-b bg-muted/40 px-4 py-3 text-sm font-medium lg:grid"><span>{t.participant}</span><span>{t.hits}</span><span>{t.submitted}</span><span /></div>
        <ul className="divide-y">{items.map(a => <li key={a.id} className="grid min-w-0 items-center gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_100px_180px_140px] lg:gap-4">
          <div className="min-w-0"><p className="break-words font-medium">{a.participant_name}</p><p className="break-all text-sm text-muted-foreground">{a.participant_email}</p></div>
          <p className="text-sm tabular-nums"><span className="font-semibold">{a.result.correct_count}/{a.result.total}</span> · {a.result.percentage}%</p>
          <time className="text-sm text-muted-foreground" dateTime={a.submitted_at}>{submittedAt(a.submitted_at)}</time>
          <Button variant="outline" className="gap-2" onClick={() => setSelected(a)}><Eye size={16} />{t.view}</Button>
        </li>)}</ul>
      </div>}
    {attempts.hasNextPage && <Button variant="outline" disabled={attempts.isFetchingNextPage} onClick={() => attempts.fetchNextPage()}>{t.more}</Button>}
  </section>;
}
