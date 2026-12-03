import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, ClipboardList, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./public-form-filling.css";

import { publicFormFillingText } from "./publicFormFillingText";

export interface PublicFormReviewItem { id: string; label: string; value: string; }
export function PublicFormFillingLayout({ title, description, brandName, brandLogo, language, total, answered, reviewing, onBack, onSubmit, busy, uploading, submitLabel, message, reviewItems, confirmation, children }: {
  title: string; description?: string | null; brandName?: string; brandLogo?: string | null; language?: string;
  total: number; answered: number; reviewing: boolean; onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean; uploading: boolean;
  submitLabel?: string; message?: string | null; reviewItems: PublicFormReviewItem[];
  confirmation?: ReactNode; children: ReactNode;
}) {
  const t = publicFormFillingText(language);
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousReview = useRef(reviewing);
  const progress = total ? Math.min(100, Math.round(answered / total * 100)) : 0;
  useEffect(() => {
    if (previousReview.current !== reviewing) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    previousReview.current = reviewing;
  }, [reviewing]);
  return <div className="partner-forms-surface public-form-filling">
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
        <nav aria-label={t.stage} className="public-form-steps">
          <button type="button" aria-current={!reviewing ? "step" : undefined} disabled={busy} onClick={onBack}><span className="public-form-step-number">{reviewing ? <Check size={15} /> : "1"}</span><span>{t.fill}</span></button>
          <button type="button" aria-current={reviewing ? "step" : undefined} disabled={busy || uploading} onClick={() => { if (!reviewing) formRef.current?.requestSubmit(); }}><span className="public-form-step-number">2</span><span>{t.review}</span></button>
        </nav>
        <div className="public-form-progress">
          <div><span>{t.progress}</span><strong>{answered}/{total}</strong></div>
          <div role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={answered} className="public-form-progress-track"><span style={{ width: `${progress}%` }} /></div>
          <p>{answered} {t.answered}</p>
        </div>
        <p className="public-form-delivery">{t.delivery}</p>
      </aside>
      <main className="public-form-main">
        <div className="public-form-section-heading"><h2 ref={heading} tabIndex={-1}>{reviewing ? t.reviewTitle : t.fillTitle}</h2><p>{reviewing ? t.reviewDescription : t.required}</p></div>
        <form ref={formRef} onSubmit={onSubmit} noValidate aria-busy={busy}>
          <div hidden={reviewing} className="public-form-fields">{children}</div>
          {reviewing && <section aria-label={t.reviewTitle} className="public-form-review"><dl>{reviewItems.map(item => <div key={item.id}><dt>{item.label}</dt><dd>{item.value || t.notAnswered}</dd></div>)}</dl>{confirmation && <div className="public-form-confirmation">{confirmation}</div>}</section>}
          {message && <p role="alert" className="public-form-error">{message}</p>}
          <footer className="public-form-footer"><div>
            {reviewing ? <Button type="button" variant="outline" disabled={busy} onClick={onBack} className="public-form-back"><ArrowLeft size={18} /><span>{t.back}</span></Button> : <span className="public-form-footer-note">{answered}/{total} {t.answered}</span>}
            <Button type="submit" disabled={busy || uploading} className="public-form-submit">{busy || uploading ? <Loader2 className="animate-spin" size={18} /> : reviewing ? <Send size={18} /> : <ArrowRight size={18} />}<span>{busy ? t.sending : uploading ? t.uploading : reviewing ? (submitLabel || t.send) : t.continueLabel}</span></Button>
          </div></footer>
        </form>
      </main>
    </div>
  </div>;
}
