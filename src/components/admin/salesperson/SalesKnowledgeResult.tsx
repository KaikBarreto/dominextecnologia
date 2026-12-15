import { CheckCircle2, XCircle } from 'lucide-react';
import type { SalesKnowledgeResult as Result } from '@/lib/salesKnowledgeAssessment';
import { salesKnowledgeText } from '@/lib/salesKnowledgeText';

export function SalesKnowledgeResult({ result, preview = false, language = 'pt' }: { result: Result; preview?: boolean; language?: string }) {
  const t = salesKnowledgeText(language);
  return <section className="min-w-0 space-y-8">
    <header className="space-y-3">
      <p className="text-sm font-medium text-muted-foreground">{preview ? t.preview : t.delivered} · {t.version} {result.version}</p>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{preview ? result.title : t.result}</h1>
      {!preview && <>
        <p className="break-words text-lg">{result.participant_name}</p>
        <div className="flex flex-wrap gap-x-12 gap-y-4 border-y py-6">
          <div><p className="text-sm text-muted-foreground">{t.hits}</p><p className="text-3xl font-bold tabular-nums">{result.correct_count} <span className="text-base font-normal text-muted-foreground">{t.of} {result.total}</span></p></div>
          <div><p className="text-sm text-muted-foreground">{t.score}</p><p className="text-3xl font-bold tabular-nums">{result.percentage}%</p></div>
        </div>
      </>}
    </header>
    <div className="divide-y" aria-label={t.answers}>{result.questions.map((q, index) => <article key={q.id} className="space-y-4 py-6 first:pt-0">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted-foreground">{t.question} {index + 1} · {q.category}</span>
        {!preview && <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-semibold text-white ${q.is_correct ? 'bg-emerald-700' : 'bg-red-700'}`}>
          {q.is_correct ? <CheckCircle2 size={14} /> : <XCircle size={14} />}{q.is_correct ? t.correct : t.incorrect}
        </span>}
      </div>
      <h2 className="text-lg font-semibold leading-relaxed">{q.question}</h2>
      <ol className="space-y-2">{q.options.map((option, i) => <li key={option} className={`rounded-lg border p-3 text-sm leading-relaxed ${i === q.correct ? 'border-emerald-700 bg-emerald-700 text-white' : !preview && i === q.selected ? 'border-red-700 bg-red-700 text-white' : ''}`}>
        <span className="font-bold">{String.fromCharCode(65 + i)}. </span>{option}
        {(i === q.correct || (!preview && i === q.selected)) && <span className="mt-1 block font-semibold">{i === q.correct ? t.rightAnswer : t.yourAnswer}{!preview && i === q.correct && i === q.selected ? ` · ${t.yourAnswer}` : ''}</span>}
      </li>)}</ol>
      <div className="space-y-2 text-sm leading-relaxed"><h3 className="font-semibold">{t.why}</h3><p>{q.explanation}</p><p className="text-muted-foreground">{t.source}: {q.source}</p></div>
    </article>)}</div>
  </section>;
}
