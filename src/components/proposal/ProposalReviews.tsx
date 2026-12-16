import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PROPOSAL_REVIEWS, PROPOSAL_REVIEWS_URL, type ProposalReview } from "@/lib/proposal/reviews";
import { useProposalTabActive } from "./ProposalTabContent";
import googleLogo from "@/assets/proposta-google-logo.svg";

function ReviewText({ text, highlights }: { text: string; highlights: readonly string[] }) {
  let cursor = 0;
  const parts = highlights
    .map(value => ({ value, start: text.indexOf(value) }))
    .filter(({ start }) => start >= 0)
    .sort((a, b) => a.start - b.start)
    .flatMap(({ value, start }) => {
      if (start < cursor) return [];
      const before = text.slice(cursor, start);
      cursor = start + value.length;
      return [before, <strong key={start} className="dp-review-highlight">{value}</strong>];
    });
  return <>{parts}{text.slice(cursor)}</>;
}

function ReviewContent({ review, text, isExcerpt, onHeight }: { review: ProposalReview; text: string; isExcerpt: boolean; onHeight: (height: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const isPresent = useIsPresent();
  const tabActive = useProposalTabActive();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !isPresent || !tabActive || typeof ResizeObserver === "undefined") return;
    const update = () => onHeight(element.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isPresent, text, onHeight, tabActive]);
  return <div ref={ref}>
    <div className="dp-review-author">
      <img src={review.photo} alt="" width={36} height={36} />
      <div><p>{review.name}</p>
        <span className="dp-review-stars" aria-label="5 de 5 estrelas">{Array.from({ length: review.rating }, (_, i) => <Star key={i} aria-hidden />)}</span>
      </div>
    </div>
    {isExcerpt && <p className="dp-review-excerpt-label">Trecho da avaliação</p>}
    <blockquote className="dp-review-text"><ReviewText text={text} highlights={review.highlights} /></blockquote>
  </div>;
}

export function ProposalReviews() {
  const tabActive = useProposalTabActive();
  const [expanded, setExpanded] = useState(true);
  const [index, setIndex] = useState(0);
  const [readingFull, setReadingFull] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);
  const [direction, setDirection] = useState(1);
  const [height, setHeight] = useState<number>();
  const contentId = useId();
  const reducedMotion = useReducedMotion();
  const review = PROPOSAL_REVIEWS[index];
  const hasLongText = review.text.length > 700;
  const text = hasLongText && !readingFull ? review.excerpt : review.text;
  const autoPaused = !tabActive || !expanded || readingFull || paused || hovered || focused || reducedMotion || pageHidden;
  const duration = Math.max(5000, Math.min(25000, 1000 + text.trim().split(/\s+/u).length * 250));

  useEffect(() => {
    if (tabActive) return;
    setHovered(false);
    setFocused(false);
  }, [tabActive]);

  useEffect(() => {
    const update = () => setPageHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (autoPaused) return;
    const timeout = window.setTimeout(() => {
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setDirection(1);
      setIndex(current => (current + 1) % PROPOSAL_REVIEWS.length);
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [autoPaused, index, duration]);

  function changeReview(step: number) {
    setDirection(step);
    setReadingFull(false);
    setIndex(current => (current + step + PROPOSAL_REVIEWS.length) % PROPOSAL_REVIEWS.length);
  }

  return (
    <section data-proposal-reveal className="dp-reviews" aria-label="Depoimentos de clientes no Google" aria-roledescription="carrossel"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <header className="dp-reviews-heading">
        <button type="button" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(value => !value)}>
          Quem usa a Dominex, recomenda.
          <ChevronDown className={expanded ? "rotate-180" : ""} aria-hidden />
        </button>
        <a href={PROPOSAL_REVIEWS_URL} target="_blank" rel="noopener noreferrer" aria-label="Ver avaliações da Dominex no Google">
          <img src={googleLogo} alt="Google" width={54} height={18} />
          <ArrowUpRight aria-hidden />
        </a>
      </header>
      <div id={contentId} hidden={!expanded}>
        <motion.div className="dp-review-slides" animate={{ height: height ?? "auto" }}
          transition={{ duration: reducedMotion ? 0 : 0.25 }} aria-live={autoPaused ? "polite" : "off"} aria-atomic="true">
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.div key={review.id} className="dp-review-active" custom={direction}
              variants={{ enter: (step: number) => ({ opacity: 0, x: reducedMotion ? 0 : step * 18 }), center: { opacity: 1, x: 0 }, exit: (step: number) => ({ opacity: 0, x: reducedMotion ? 0 : step * -18 }) }}
              initial="enter" animate="center" exit="exit" transition={{ duration: reducedMotion ? 0 : 0.25 }}>
              <ReviewContent review={review} text={text} isExcerpt={hasLongText && !readingFull} onHeight={setHeight} />
            </motion.div>
          </AnimatePresence>
        </motion.div>
        <footer className="dp-review-controls">
          {hasLongText ? <button type="button" className="dp-review-read-more" aria-expanded={readingFull} onClick={() => setReadingFull(value => !value)}>{readingFull ? "Recolher avaliação" : "Ler avaliação completa"}</button> : <span />}
          <div>
            <span aria-label={`Avaliação ${index + 1} de ${PROPOSAL_REVIEWS.length}`}>{index + 1}/{PROPOSAL_REVIEWS.length}</span>
            <Button type="button" variant="ghost" size="icon" aria-label="Avaliação anterior" onClick={() => changeReview(-1)}><ChevronLeft /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label={paused ? "Retomar troca automática dos depoimentos" : "Pausar troca automática dos depoimentos"} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? <Play /> : <Pause />}</Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Próxima avaliação" onClick={() => changeReview(1)}><ChevronRight /></Button>
          </div>
        </footer>
      </div>
    </section>
  );
}
