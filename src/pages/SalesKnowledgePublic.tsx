import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, Loader2 } from 'lucide-react';
import { PublicFormFillingLayout } from '@/components/forms/PublicFormFillingLayout';
import { FormChoiceField } from '@/components/forms/FormChoiceField';
import { SalesKnowledgeResult } from '@/components/admin/salesperson/SalesKnowledgeResult';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useSalesKnowledgePublic } from '@/hooks/useSalesKnowledgeAssessment';
import { readSalesKnowledgeDraft, saveSalesKnowledgeDraft, validSalesKnowledgeAnswers, type SalesKnowledgeDraft } from '@/lib/salesKnowledgeAssessment';
import { useSalesKnowledgeDeadline } from '@/hooks/useSalesKnowledgeDeadline';
import { SalesKnowledgeCountdown } from '@/components/forms/SalesKnowledgeCountdown';
import { salesKnowledgeText } from '@/lib/salesKnowledgeText';
import '@/components/forms/sales-knowledge.css';

const t = salesKnowledgeText('pt'); // Conteúdo de treinamento comercial em português.

export default function SalesKnowledgePublic() {
  const { code = '' } = useParams();
  return <Assessment key={code} code={code} />;
}

function Assessment({ code }: { code: string }) {
  const [draft, setDraft] = useState<SalesKnowledgeDraft | null>(() => readSalesKnowledgeDraft(code));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [serverClosed, setServerClosed] = useState(false);
  const pendingId = useRef(draft?.attemptId ?? crypto.randomUUID());
  const { data, isLoading, isError, refetch, start, submit } = useSalesKnowledgePublic(code, draft?.attemptId);
  const deadline = useSalesKnowledgeDeadline(data);
  const closed = serverClosed || deadline.closed;
  const questions = data?.questions ?? [];
  const step = Math.min(draft?.step ?? 0, Math.max(questions.length - 1, 0));
  const current = questions[step];
  const answers = draft?.answers ?? {};
  const answered = questions.filter(q => Number.isInteger(answers[q.id])).length;

  useEffect(() => {
    const previous = document.title;
    document.title = `${t.title} | Dominex`;
    const robots = document.createElement('meta'); robots.name = 'robots'; robots.content = 'noindex, nofollow';
    document.head.append(robots);
    return () => { document.title = previous; robots.remove(); };
  }, []);

  function update(next: SalesKnowledgeDraft) {
    setDraft(next);
    setStorageFailed(!saveSalesKnowledgeDraft(code, next));
    setMessage(null);
  }
  async function begin(event: FormEvent) {
    event.preventDefault();
    if (!consent || start.isPending || closed) return;
    setMessage(null);
    const next = { attemptId: pendingId.current, answers: {}, step: 0 };
    // Antes da rede: em caso de timeout/reload o mesmo token recupera a sessão.
    setStorageFailed(!saveSalesKnowledgeDraft(code, next));
    try { await start.mutateAsync({ id: next.attemptId, name: name.trim(), email: email.trim() }); setDraft(next); }
    catch (error) {
      const domain = error as { code?: string; message?: string };
      if (domain.code === '22023' && domain.message?.startsWith('O prazo desta avaliação terminou')) { setServerClosed(true); void refetch(); return; }
      setMessage(domain.code === '22023' && domain.message?.startsWith('Você já iniciou') ? domain.message : t.startError);
    }
  }
  async function deliver(event: FormEvent) {
    event.preventDefault();
    if (!draft || submit.isPending || closed) return;
    if (!reviewing) {
      if (!current || !Number.isInteger(answers[current.id])) { setMessage(t.required); return; }
      if (step < questions.length - 1) { update({ ...draft, step: step + 1 }); return; }
      if (!validSalesKnowledgeAnswers(questions, answers)) {
        update({ ...draft, step: questions.findIndex(q => !Number.isInteger(answers[q.id])) });
        setMessage(t.required); return;
      }
      setMessage(null); setReviewing(true); return;
    }
    if (!validSalesKnowledgeAnswers(questions, answers)) { setReviewing(false); setMessage(t.required); return; }
    try {
      await submit.mutateAsync(Object.fromEntries(questions.map(q => [q.id, answers[q.id]])));
      saveSalesKnowledgeDraft(code, { ...draft, answers: {}, step: 0 });
    } catch (error) {
      const domain = error as { code?: string; message?: string };
      if (domain.code === '22023' && domain.message?.startsWith('O prazo desta avaliação terminou')) { setServerClosed(true); void refetch(); }
      else if (domain.code === '22023' && domain.message?.startsWith('Esta avaliação está pausada')) await refetch();
      else setMessage(t.submitError);
    }
  }
  function edit(index: number) { if (draft) update({ ...draft, step: index }); setReviewing(false); }

  const countdown = data?.closes_at && !data.result && !closed
    ? <SalesKnowledgeCountdown closesAt={data.closes_at} timezone={data.closes_timezone} remaining={deadline.remaining ?? 0} /> : null;
  const shell = (content: React.ReactNode) => <>{countdown}<main className="partner-forms-surface min-h-screen bg-background px-4 py-10 text-foreground sm:py-16"><div className="mx-auto max-w-3xl space-y-8"><p className="flex items-center gap-2 font-semibold"><ClipboardCheck className="text-[#00C597]" size={22} />Dominex</p>{content}</div></main></>;
  if (isLoading) return shell(<p role="status" className="flex gap-2"><Loader2 className="animate-spin" />{t.loading}</p>);
  if (isError) return shell(<><p role="alert">{t.error}</p><Button onClick={() => refetch()}>{t.retry}</Button></>);
  if (!data) return shell(<><h1 className="text-2xl font-bold">{t.unavailable}</h1><p>{t.unavailableHelp}</p>{draft && <Button variant="outline" onClick={() => { setDraft(null); pendingId.current = crypto.randomUUID(); try { sessionStorage.removeItem(`sales-knowledge:${code}`); } catch { /* storage indisponível */ } }}>{t.retry}</Button>}</>);
  if (data.result) return shell(<SalesKnowledgeResult result={data.result} />);
  if (closed) return shell(<><h1 className="text-2xl font-bold">{t.closed}</h1><p>{t.closedHelp}</p></>);
  if (!data.is_active) return shell(<><h1 className="text-2xl font-bold">{t.paused}</h1><p>{t.pausedHelp}</p><Button onClick={() => refetch()}>{t.retry}</Button></>);
  if (!draft || !current) return shell(<>
    <header className="space-y-4"><p className="text-sm text-muted-foreground">{data.question_count} questões · Dificuldade média{!data.closes_at && ` · ${t.noTimeLimit}`}</p><h1 className="text-3xl font-bold tracking-tight">{data.title}</h1><p className="text-lg">{t.intro}</p><p className="leading-relaxed text-muted-foreground">{t.rules}</p></header>
    <form onSubmit={begin} className="space-y-6 border-t pt-8">
      <div className="space-y-2"><Label htmlFor="participant-name">{t.name}</Label><Input id="participant-name" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} className="h-12 text-base" disabled={start.isPending} /></div>
      <div className="space-y-2"><Label htmlFor="participant-email">{t.email}</Label><Input id="participant-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className="h-12 text-base" disabled={start.isPending} /></div>
      <p className="text-sm leading-relaxed text-muted-foreground">{t.privacy}</p>
      <div className="flex items-start gap-3"><Checkbox id="assessment-consent" checked={consent} onCheckedChange={v => setConsent(v === true)} disabled={start.isPending} /><Label htmlFor="assessment-consent" className="cursor-pointer text-sm font-normal leading-relaxed">{t.consent}</Label></div>
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      <Button type="submit" className="h-12 w-full gap-2 sm:w-auto" disabled={!consent || start.isPending}>{start.isPending ? <Loader2 className="animate-spin" size={18} /> : <ArrowRight size={18} />}{start.isPending ? t.starting : t.start}</Button>
    </form>
  </>);

  return <div className={`sales-knowledge${data.closes_at ? ' sales-knowledge-timed' : ''}`}>{countdown}<PublicFormFillingLayout title={data.title} brandName="Dominex" description="Responda com base nos tutoriais e nas situações do dia a dia comercial. A correção aparece após a entrega."
    sectionTitle={`${t.question} ${step + 1} ${t.of} ${questions.length}`}
    language="pt" total={questions.length} answered={answered} reviewing={reviewing} busy={submit.isPending} uploading={false}
    requiredTotal={questions.length} requiredAnswered={answered} steps={questions.map((q, i) => ({ id: q.id, title: `${t.question} ${i + 1}`, questionIds: [q.id] }))}
    stepIndex={step} onStepChange={edit} onEdit={id => edit(questions.findIndex(q => q.id === id))}
    onBack={() => edit(reviewing ? step : Math.max(0, step - 1))} onSubmit={deliver} submitLabel={t.send} message={message}
    reviewItems={questions.map((q, i) => ({ id: q.id, label: `${i + 1}. ${q.question}`, value: q.options[answers[q.id]] ?? '' }))}
    confirmation={<p className="text-sm leading-relaxed">{t.reviewNotice}</p>}>
    <div className="space-y-5" data-question-id={current.id}>
      <p className="text-sm font-medium text-muted-foreground">{current.category}</p>
      <h3 id={`question-${current.id}`} className="text-xl font-semibold leading-relaxed">{current.question} <span aria-hidden="true">*</span></h3>
      <FormChoiceField key={current.id} id={`answer-${current.id}`} options={current.options} value={current.options[answers[current.id]] ?? ''} labelledBy={`question-${current.id}`}
        disabled={submit.isPending} invalid={!!message} onChange={value => update({ ...draft, answers: { ...answers, [current.id]: current.options.indexOf(String(value)) } })} />
      {storageFailed && <p role="alert" className="text-sm text-destructive">{t.storageError}</p>}
    </div>
  </PublicFormFillingLayout></div>;
}
