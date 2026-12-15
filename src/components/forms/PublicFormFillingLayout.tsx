import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, ClipboardList, Loader2, Send, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./public-form-filling.css";

import { formExperienceText } from "@/lib/formExperienceText";
import type { FormSection } from "@/lib/formPresentation";
import { publicFormFillingText } from "./publicFormFillingText";

export interface PublicFormReviewItem { id: string; label: string; value: string; }
export function PublicFormFillingLayout({ title, description, brandName, brandLogo, language, total, answered, reviewing, onBack, onSubmit, busy, uploading, submitLabel, message, reviewItems, confirmation, children, steps, stepIndex = 0, onStepChange, onEdit, requiredTotal, requiredAnswered, sectionTitle, preview = false }: {
  title: string; description?: string | null; brandName?: string; brandLogo?: string | null; language?: string; sectionTitle?: string;
  steps?: FormSection[]; stepIndex?: number; onStepChange?: (index: number) => void; onEdit?: (id: string) => void; requiredTotal?: number; requiredAnswered?: number; preview?: boolean;
  total: number; answered: number; reviewing: boolean; onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean; uploading: boolean;
  submitLabel?: string; message?: string | null; reviewItems: PublicFormReviewItem[];
  confirmation?: ReactNode; children: ReactNode;
}) {
  const t = publicFormFillingText(language);
  const x = formExperienceText(language);
  const count = requiredTotal ?? total; const completed = requiredAnswered ?? answered;
  const staged = !!steps?.length;
  const activeStep = steps?.[stepIndex];
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousReview = useRef(`${reviewing}:${stepIndex}`);
  const progress = count ? Math.min(100, Math.round(completed / count * 100)) : 100;
  useEffect(() => {
    if (previousReview.current !== `${reviewing}:${stepIndex}`) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    previousReview.current = `${reviewing}:${stepIndex}`;
  }, [reviewing, stepIndex]);
  return <div className={`partner-forms-surface public-form-filling${preview ? " public-form-preview" : ""}`}>
    <header className="public-form-banner">
      <div className="public-form-banner-inner">
        <div className="public-form-brand"><ClipboardList aria-hidden="true" size={18} />{brandName || t.online}</div>
        {brandLogo && <div className="public-form-logo"><img src={brandLogo} alt={brandName || ""} /></div>}
        <h1>{title}</h1>
        {description && <p className="public-form-description">{description}</p>}
        <div className="public-form-banner-meta"><ClipboardCheck size={15} aria-hidden="true" /><span>{total} {t.questions}</span>{brandName && <><span aria-hidden="true">·</span><span>{t.online}</span></>}</div>
      </div>
    </header>
    <div className="public-form-workspace">
      <aside className="public-form-sidebar" aria-label={t.summary}>
        <nav aria-label={t.stage} className="public-form-steps" data-long={(steps?.length ?? 1) > 3}>
          {staged ? steps!.map((s,i) => <button key={s.id} type="button" aria-current={!reviewing && i === stepIndex ? "step" : undefined} disabled={busy || uploading || (!reviewing && i > stepIndex)} onClick={() => onStepChange?.(i)}><span className="public-form-step-number">{i < stepIndex || reviewing ? <Check size={15}/> : i+1}</span><span>{s.title}</span></button>) : <button type="button" aria-current={!reviewing ? "step" : undefined} disabled={busy} onClick={onBack}><span className="public-form-step-number">{reviewing ? <Check size={15}/> : "1"}</span><span>{t.fill}</span></button>}
          <button type="button" aria-current={reviewing ? "step" : undefined} disabled={busy || uploading} onClick={() => { if (!reviewing) formRef.current?.requestSubmit(); }}><span className="public-form-step-number">{staged ? steps!.length+1 : 2}</span><span>{t.review}</span></button>
        </nav>
        <div className="public-form-progress">
          <div><span>{t.progress}</span><strong>{completed}/{count}</strong></div>
          <div role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={count || 1} aria-valuenow={count ? completed : 1} className="public-form-progress-track"><span style={{ width: `${progress}%` }} /></div>
          <p>{count ? `${completed} ${x.requiredCount}` : x.optional}</p>
        </div>
        <p className="public-form-delivery">{t.delivery}</p>
      </aside>
      <main className="public-form-main">
        <div className="public-form-section-heading"><h2 ref={heading} tabIndex={-1}>{reviewing ? t.reviewTitle : sectionTitle || (activeStep?.id === activeStep?.questionIds[0] ? t.fillTitle : activeStep?.title) || t.fillTitle}</h2><p>{!reviewing && staged && <span className="public-form-step-caption">{x.step} {stepIndex + 1}/{steps!.length} · </span>}{reviewing ? t.reviewDescription : t.required}</p></div>
        <form ref={formRef} onSubmit={onSubmit} noValidate aria-busy={busy}>
          <div hidden={reviewing} className="public-form-fields">{children}</div>
          {reviewing && <section aria-label={t.reviewTitle} className="public-form-review"><dl>{reviewItems.map(item => <div key={item.id}><dt><span>{item.label}</span>{onEdit && <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(item.id)} disabled={busy || uploading} aria-label={`${x.edit}: ${item.label}`}><Pencil size={14}/><span>{x.edit}</span></Button>}</dt><dd>{item.value || t.notAnswered}</dd></div>)}</dl>{confirmation && <div className="public-form-confirmation">{confirmation}</div>}</section>}
          {message && <p role="alert" className="public-form-error">{message}</p>}
          <footer className="public-form-footer"><div>
            {reviewing || (staged && stepIndex > 0) ? <Button type="button" variant="outline" disabled={busy} onClick={onBack} className="public-form-back"><ArrowLeft size={18} /><span>{reviewing ? t.back : x.previous}</span></Button> : <span className="public-form-footer-note">{count ? `${completed}/${count} ${x.requiredCount}` : x.optional}</span>}
            <Button type="submit" disabled={busy || uploading} className="public-form-submit">{busy || uploading ? <Loader2 className="animate-spin" size={18} /> : reviewing ? <Send size={18} /> : <ArrowRight size={18} />}<span>{busy ? t.sending : uploading ? t.uploading : reviewing ? (submitLabel || t.send) : staged && stepIndex < steps!.length-1 ? x.next : t.continueLabel}</span></Button>
          </div></footer>
        </form>
      </main>
    </div>
  </div>;
}
