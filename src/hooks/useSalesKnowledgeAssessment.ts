import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/integrations/supabase/types';
import type { SalesKnowledgeAnswers, SalesKnowledgeAssessment, SalesKnowledgeAttempt, SalesKnowledgePublic, SalesKnowledgeResult } from '@/lib/salesKnowledgeAssessment';

// Contrato aditivo local do schema das migrations da avaliação comercial. Não modifica
// manualmente o types.ts gerado nem cria outro cliente/sessão Supabase.
type AssessmentDatabase = { public: {
  Tables: {
    sales_knowledge_assessments: { Row: SalesKnowledgeAssessment; Insert: never; Update: { is_active?: boolean }; Relationships: [] };
    sales_knowledge_attempts: { Row: SalesKnowledgeAttempt & { assessment_id: string }; Insert: never; Update: never; Relationships: [] };
  };
  Views: Record<string, never>;
  Functions: {
    get_sales_knowledge_assessment: { Args: { p_code: string; p_attempt_id: string | null }; Returns: Json };
    start_sales_knowledge_attempt: { Args: { p_code: string; p_attempt_id: string; p_name: string; p_email: string }; Returns: Json };
    submit_sales_knowledge_attempt: { Args: { p_code: string; p_attempt_id: string; p_answers: Json }; Returns: Json };
  };
  Enums: Record<string, never>;
  CompositeTypes: Record<string, never>;
} };
const db = supabase as unknown as SupabaseClient<AssessmentDatabase>;
const ROOT = 'sales-knowledge';

export function useSalesKnowledgePublic(code: string, attemptId?: string) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: [ROOT, 'public', code, attemptId],
    enabled: !!code,
    retry: 1,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await db.rpc('get_sales_knowledge_assessment', { p_code: code, p_attempt_id: attemptId ?? null });
      if (error) throw error;
      return data ? { ...(data as unknown as SalesKnowledgePublic), client_received_at: performance.now() } : null;
    },
  });
  const start = useMutation({
    mutationFn: async ({ id, name, email }: { id: string; name: string; email: string }) => {
      const { data, error } = await db.rpc('start_sales_knowledge_attempt', { p_code: code, p_attempt_id: id, p_name: name, p_email: email });
      if (error) throw error;
      const assessment = { ...(data as unknown as SalesKnowledgePublic), client_received_at: performance.now() };
      client.setQueryData([ROOT, 'public', code, id], assessment);
      return assessment;
    },
  });
  const submit = useMutation({
    mutationFn: async (answers: SalesKnowledgeAnswers) => {
      if (!attemptId) throw new Error('Tentativa indisponível');
      const { data, error } = await db.rpc('submit_sales_knowledge_attempt', { p_code: code, p_attempt_id: attemptId, p_answers: answers });
      if (error) throw error;
      return data as unknown as SalesKnowledgeResult;
    },
    onSuccess: result => {
      client.setQueryData([ROOT, 'public', code, attemptId], (old: SalesKnowledgePublic) => ({ ...old, questions: undefined, result }));
      client.invalidateQueries({ queryKey: [ROOT, 'admin'] });
    },
  });
  return { ...query, start, submit };
}

export function useSalesKnowledgeAdmin(enabled: boolean, assessmentId?: string) {
  const { user } = useAuth();
  const client = useQueryClient();
  const catalog = useQuery({
    queryKey: [ROOT, 'admin', user?.id, 'catalog'], enabled: enabled && !!user,
    queryFn: async () => {
      const { data, error } = await db.from('sales_knowledge_assessments').select('id, code, title, version, is_active, questions, closes_at, closes_timezone').order('version', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const attempts = useInfiniteQuery({
    queryKey: [ROOT, 'admin', user?.id, assessmentId, 'attempts'],
    enabled: enabled && !!user && !!assessmentId, initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error, count } = await db.from('sales_knowledge_attempts')
        .select('id, participant_name, participant_email, submitted_at, result', { count: 'exact' })
        .eq('assessment_id', assessmentId!).not('submitted_at', 'is', null)
        .order('submitted_at', { ascending: false }).order('id')
        .range(pageParam * 20, pageParam * 20 + 19);
      if (error) throw error;
      return { items: data, count: count ?? 0, page: pageParam };
    },
    getNextPageParam: last => (last.page + 1) * 20 < last.count ? last.page + 1 : undefined,
  });
  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { data, error } = await db.from('sales_knowledge_assessments').update({ is_active: active }).eq('id', id).select('id').single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: [ROOT] }),
  });
  return { catalog, attempts, toggle };
}
