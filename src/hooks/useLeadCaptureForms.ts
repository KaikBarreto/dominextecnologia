import type { FormPresentation } from "@/lib/formPresentation";
import { useState, useEffect } from "react";
import type { FormListOptions } from "@/lib/formListOptions";
import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/utils/errorMessages';
import { useAuth } from '@/contexts/AuthContext';
import { useUserCompany } from '@/hooks/useUserCompany';
import type { PublicFormQuestionDraft } from '@/hooks/usePublicFormQuestions';
import type { Database, Json } from '@/integrations/supabase/types';
import { assertRowsAffected } from '@/lib/supabaseMutation';

/**
 * Fronteira Supabase dos formulários públicos de captação de cliente
 * (`lead_capture_forms`). Componente NUNCA chama `supabase.from` direto.
 *
 * Regras do contrato do backend:
 *  - `short_code` é gerado por trigger no servidor — NUNCA enviamos no insert.
 *  - `company_id` + `created_by` são carimbados no insert (RLS escopa por company).
 *  - submissão pública vai por edge (`lead-capture-submit`), NÃO por este hook.
 */

export type LeadCaptureForm = Omit<Database['public']['Tables']['lead_capture_forms']['Row'], 'presentation'> & { presentation?: FormPresentation; deleted_submission_count?: number; registration_mode?: string; registration_mapping?: Record<string,string>; customer_id?: string | null; supplier_id?: string | null };
export interface FormTarget { type: 'customer' | 'supplier'; id: string; name?: string }

/** Whitelist FIXA de campos do formulário (bate com o backend). */
export const LEAD_CAPTURE_FIELDS = [
  'name',
  'customer_type',
  'document',
  'email',
  'phone',
  'celular',
  'company_name',
  'nome_fantasia',
  'zip_code',
  'address',
  'address_number',
  'neighborhood',
  'complement',
  'city',
  'state',
  'notes',
  'photo_url',
] as const;

export type LeadCaptureFieldKey = (typeof LEAD_CAPTURE_FIELDS)[number];

export type LeadCaptureFieldSetting = {
  enabled: boolean;
  required: boolean;
};

export type LeadCaptureFieldConfig = Partial<Record<LeadCaptureFieldKey, LeadCaptureFieldSetting>>;

export interface LeadCaptureFormInput {
  presentation?: FormPresentation;
  registration_mode?: string;
  registration_mapping?: Record<string,string>;
  customer_id?: string | null;
  supplier_id?: string | null;
  title: string;
  description?: string | null;
  field_config: LeadCaptureFieldConfig;
  is_active?: boolean;
  expires_at?: string | null;
  require_consent?: boolean;
  consent_text?: string | null;
  max_submissions?: number | null;
  /** 'lead' cria cliente (como sempre); 'generic' só coleta respostas. */
  purpose?: 'lead' | 'generic';
  show_in_customer_portal?: boolean;
  success_message?: string | null;
}

export interface DuplicateLeadCaptureFormInput {
  sourceId: string;
  baseName: string;
  copyCount: number;
}

export interface DuplicatedLeadCaptureForm {
  id: string;
  title: string;
}

export function useLeadCaptureForms(target?: FormTarget, enabled = true, requestedFormId?: string | null, options?: FormListOptions) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();

  const { companyId } = useUserCompany();

  const [debouncedSearch, setDebouncedSearch] = useState(options?.search ?? "");
  useEffect(() => { const timer = setTimeout(() => setDebouncedSearch(options?.search ?? ""), 300); return () => clearTimeout(timer); }, [options?.search]);
  const formsQuery = useInfiniteQuery({
    queryKey: ['lead-capture-forms', companyId, user?.id, target?.type, target?.id, debouncedSearch, options?.status, options?.sort],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let request = supabase.from('lead_capture_forms').select('*', { count: 'exact' })
        .eq('company_id', companyId!).order(options?.sort === 'name' ? 'title' : 'created_at', { ascending: options?.sort === 'oldest' || options?.sort === 'name' }).order('id')
        .range(pageParam * 30, pageParam * 30 + 29);
      if (target) request = request.filter(target.type === 'customer' ? 'customer_id' : 'supplier_id', 'eq', target.id);
      if (debouncedSearch.trim()) request = request.ilike("title", `%${debouncedSearch.trim().replace(/[\\%_]/g, "\\$&")}%`);
      if (options?.status) request = request.eq("is_active", options.status === "active");
      const { data, error, count } = await request;
      if (error) throw error;
      return { forms: (data ?? []) as LeadCaptureForm[], total: count ?? 0, page: pageParam };
    },
    getNextPageParam: last => (last.page + 1) * 30 < last.total ? last.page + 1 : undefined,
    enabled: enabled && !loading && !!user && !!companyId,
    retry: 2,
  });

  const requestedQuery = useQuery({
    queryKey: ['lead-capture-forms', companyId, user?.id, 'detail', requestedFormId, target?.type, target?.id],
    enabled: enabled && !loading && !!user && !!companyId && !!requestedFormId,
    queryFn: async () => {
      let request = supabase.from('lead_capture_forms').select('*').eq('company_id', companyId!).eq('id', requestedFormId!);
      if (target) request = request.eq(target.type === 'customer' ? 'customer_id' : 'supplier_id', target.id);
      const { data, error } = await request.maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const saveForm = useMutation({
    mutationFn: async ({ input, id, questions, updatedAt }: { input: LeadCaptureFormInput; id: string; questions: PublicFormQuestionDraft[]; updatedAt: string | null }) => {
      const { data, error } = await supabase.rpc('save_lead_capture_form_atomic', {
        p_form_id: id, p_form: { ...input, customer_id: input.customer_id ?? null, supplier_id: input.supplier_id ?? null } as unknown as Json,
        p_questions: questions as unknown as Json, p_expected_updated_at: updatedAt,
      });
      if (error) throw error;
      return data as unknown as LeadCaptureForm;
    },
    onSuccess: () => {
      for (const key of ['lead-capture-forms', 'public-form-questions', 'public-form-question-counts'])
        queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: (error: Error & { code?: string }) => toast({ variant: 'destructive', title: 'Não foi possível salvar o formulário',
      description: error.code === '40001' ? 'Este formulário mudou em outra sessão. Reabra antes de continuar.' : getErrorMessage(error) }),
  });

  const createForm = useMutation({
    mutationFn: async (input: LeadCaptureFormInput) => {
      const { getCurrentUserCompanyId } = await import('@/hooks/useUserCompany');
      const company_id = await getCurrentUserCompanyId();
      const { data: userData } = await supabase.auth.getUser();
      const created_by = userData.user?.id;
      if (!created_by) throw new Error('Usuário não autenticado');

      // OMITIMOS short_code de propósito — o trigger do servidor o gera.
      const { data, error } = await supabase
        .from('lead_capture_forms')
        .insert({ ...input, company_id, created_by } as Database['public']['Tables']['lead_capture_forms']['Insert'])
        .select()
        .single();
      if (error) throw error;
      return data as LeadCaptureForm;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-capture-forms'] });
      toast({ title: 'Formulário criado com sucesso!' });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Erro ao criar formulário', description: getErrorMessage(error) });
    },
  });

  const updateForm = useMutation({
    mutationFn: async ({ id, ...input }: LeadCaptureFormInput & { id: string }) => {
      const { data, error } = await supabase
        .from('lead_capture_forms')
        .update({ ...input, updated_at: new Date().toISOString() } as Database['public']['Tables']['lead_capture_forms']['Update'])
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as LeadCaptureForm;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-capture-forms'] });
      toast({ title: 'Formulário atualizado com sucesso!' });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Erro ao atualizar formulário', description: getErrorMessage(error) });
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      assertRowsAffected(
        await supabase
          .from('lead_capture_forms')
          .update({ is_active, updated_at: new Date().toISOString() }, { count: 'exact' })
          .eq('id', id),
        'update',
      );
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['lead-capture-forms'] });
      toast({ title: variables.is_active ? 'Formulário ativado' : 'Formulário desativado' });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Erro ao alterar status', description: getErrorMessage(error) });
    },
  });

  const deleteForm = useMutation({
    mutationFn: async (id: string) => {
      assertRowsAffected(
        await supabase.from('lead_capture_forms').delete({ count: 'exact' }).eq('id', id),
        'delete',
      );
      await supabase.functions.invoke('form-attachment-cleanup').catch(() => {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-capture-forms'] });
      toast({ title: 'Formulário excluído com sucesso!' });
    },
    onError: (error: Error) => {
      toast({ variant: 'destructive', title: 'Erro ao excluir formulário', description: getErrorMessage(error) });
    },
  });

  const duplicateForm = useMutation({
    mutationFn: async ({ sourceId, baseName, copyCount }: DuplicateLeadCaptureFormInput) => {
      const { data, error } = await supabase.rpc('duplicate_lead_capture_form', {
        p_source_id: sourceId,
        p_base_name: baseName,
        p_copy_count: copyCount,
      });
      if (error) throw error;
      return (data ?? []) as DuplicatedLeadCaptureForm[];
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['lead-capture-forms'] });
      queryClient.invalidateQueries({ queryKey: ['public-form-questions'] });
      queryClient.invalidateQueries({ queryKey: ['public-form-question-counts'] });
      const count = data.length || variables.copyCount;
      toast({
        title: count === 1 ? 'Formulário duplicado' : `${count} formulários duplicados`,
        description: count === 1
          ? 'A cópia está inativa para você revisar antes de publicar.'
          : 'As cópias estão inativas para você revisar antes de publicar.',
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Não foi possível duplicar o formulário',
        description: getErrorMessage(error),
      });
    },
  });

  return {
    forms: formsQuery.data?.pages.flatMap(page => page.forms) ?? [],
    requestedForm: requestedQuery.data,
    hasNextPage: formsQuery.hasNextPage,
    fetchNextPage: formsQuery.fetchNextPage,
    isFetchingNextPage: formsQuery.isFetchingNextPage,
    saveForm,
    isLoading: formsQuery.isLoading,
    isError: formsQuery.isError,
    refetch: formsQuery.refetch,
    createForm,
    updateForm,
    toggleActive,
    deleteForm,
    duplicateForm,
  };
}
