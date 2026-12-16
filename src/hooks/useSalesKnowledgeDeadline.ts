import { useEffect, useState } from 'react';
import type { SalesKnowledgePublic } from '@/lib/salesKnowledgeAssessment';

/** Relógio do servidor + tempo decorrido monotônico, imune a ajustes do relógio local. */
export function useSalesKnowledgeDeadline(data?: Pick<SalesKnowledgePublic, 'closes_at' | 'server_now' | 'client_received_at' | 'is_closed'> | null) {
  const [, tick] = useState(0);
  const closesAt = data?.closes_at;
  useEffect(() => {
    if (!closesAt) return;
    const refresh = () => tick(value => value + 1);
    const timer = window.setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [closesAt]);
  const now = data?.server_now && data.client_received_at !== undefined
    ? Date.parse(data.server_now) + Math.max(0, performance.now() - data.client_received_at)
    : Date.now();
  const remaining = closesAt ? Math.max(0, Date.parse(closesAt) - now) : null;
  return { remaining, closed: !!data?.is_closed || remaining === 0 };
}
