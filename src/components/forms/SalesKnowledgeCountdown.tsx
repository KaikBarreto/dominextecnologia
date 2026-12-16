import { Clock3 } from 'lucide-react';
import { formatSalesKnowledgeDeadline } from '@/lib/salesKnowledgeAssessment';
import { salesKnowledgeText } from '@/lib/salesKnowledgeText';

const t = salesKnowledgeText('pt');
export function SalesKnowledgeCountdown({ closesAt, timezone, remaining }: { closesAt: string; timezone?: string; remaining: number }) {
  const seconds = Math.ceil(remaining / 1000);
  const parts = [
    [Math.floor(seconds / 86400), t.days],
    [Math.floor(seconds / 3600) % 24, t.hours],
    [Math.floor(seconds / 60) % 60, t.minutes],
    [seconds % 60, t.seconds],
  ] as const;
  return <aside className="sales-knowledge-countdown" aria-label={t.deadlineLabel}>
    <div className="sales-knowledge-countdown-inner">
      <div className="sales-knowledge-countdown-copy"><p><Clock3 size={17} aria-hidden="true" />{t.deadlineLabel}</p>
        <strong>{formatSalesKnowledgeDeadline(closesAt, timezone)}</strong><span>{t.deadlineHelp}</span></div>
      <div role="timer" aria-label={t.remaining} aria-live="off" className="sales-knowledge-countdown-units">
        {parts.map(([value, label]) => <div key={label}><b>{String(value).padStart(2, '0')}</b><span>{label}</span></div>)}
      </div>
    </div>
  </aside>;
}
