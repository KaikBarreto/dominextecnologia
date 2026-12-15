/** Contrato das RPCs da avaliação interna. O gabarito só existe no resultado entregue. */
export interface SalesKnowledgeQuestion {
  id: string;
  category: string;
  question: string;
  options: string[];
}
export interface SalesKnowledgeAuthoredQuestion extends SalesKnowledgeQuestion {
  correct: number;
  explanation: string;
  source: string;
}
export interface SalesKnowledgeReviewQuestion extends SalesKnowledgeAuthoredQuestion {
  selected: number;
  is_correct: boolean;
}
export interface SalesKnowledgeResult {
  participant_name: string;
  title: string;
  version: number;
  correct_count: number;
  total: number;
  percentage: number;
  submitted_at: string;
  questions: SalesKnowledgeReviewQuestion[];
}
export interface SalesKnowledgePublic {
  title: string;
  version: number;
  is_active: boolean;
  question_count: number;
  attempt_id?: string;
  participant_name?: string;
  questions?: SalesKnowledgeQuestion[];
  result?: SalesKnowledgeResult;
}
export type SalesKnowledgeAssessment = {
  id: string;
  code: string;
  title: string;
  version: number;
  is_active: boolean;
  questions: SalesKnowledgeAuthoredQuestion[];
};
export type SalesKnowledgeAttempt = {
  id: string;
  participant_name: string;
  participant_email: string;
  submitted_at: string;
  result: SalesKnowledgeResult;
};
export type SalesKnowledgeAnswers = Record<string, number>;

export function validSalesKnowledgeAnswers(questions: SalesKnowledgeQuestion[], answers: SalesKnowledgeAnswers) {
  return questions.length > 0 && questions.every(q => Number.isInteger(answers[q.id]) && answers[q.id] >= 0 && answers[q.id] < q.options.length);
}

export interface SalesKnowledgeDraft { attemptId: string; answers: SalesKnowledgeAnswers; step: number }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function readSalesKnowledgeDraft(code: string): SalesKnowledgeDraft | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(`sales-knowledge:${code}`) ?? 'null');
    if (!raw || !UUID.test(raw.attemptId)) return null;
    const answers = Object.fromEntries(Object.entries(raw.answers ?? {}).filter(([, v]) => Number.isInteger(v) && Number(v) >= 0 && Number(v) <= 3));
    return { attemptId: raw.attemptId, answers: answers as SalesKnowledgeAnswers, step: Number.isInteger(raw.step) && raw.step >= 0 ? raw.step : 0 };
  } catch { return null; }
}
export function saveSalesKnowledgeDraft(code: string, draft: SalesKnowledgeDraft) {
  try { sessionStorage.setItem(`sales-knowledge:${code}`, JSON.stringify(draft)); return true; }
  catch { return false; }
}
