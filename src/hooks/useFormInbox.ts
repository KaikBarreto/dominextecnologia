import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

import { useUserCompany } from "@/hooks/useUserCompany";

export interface ResponseQuestion {
  id: string;
  label: string;
  type: string;
  description?: string;
  required: boolean;
  options: string[];
}
export interface ManagedResponse {
  id: string;
  submitted_at: string;
  answers: Record<string, unknown>;
  fields: Record<string, unknown>;
  questions: ResponseQuestion[];
  workflow_status: string;
  response_revision: number;
  unread: boolean;
  edit_history: {
    at: string;
    by: string;
    by_name?: string;
    reason: string;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    before_fields?: Record<string, unknown>;
    after_fields?: Record<string, unknown>;
  }[];
  generated_records: {
    type: string;
    id: string;
    label: string;
    outcome: string;
  }[];
}
export function useFormInbox(
  formId: string,
  search: string,
  status: string,
  unread: boolean,
  offset: number,
  selectedId?: string | null,
  sort = "newest",
  edited = false,
) {
  const { companyId } = useUserCompany();
  const { user } = useAuth();
  const cache = useQueryClient();
  const [debounced, setDebounced] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const list = useQuery({
    queryKey: [
      "form-inbox",
      companyId,
      user?.id,
      formId,
      debounced,
      status,
      unread,
      offset,
      sort,
      edited,    ],
    enabled: !!companyId && !!user?.id && !!formId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc(
        "forms_search_responses",
        {
          p_form: formId,
          p_search: debounced,
          p_status: status,
          p_unread: unread,
          p_offset: offset,
          p_sort: sort,
          p_edited: edited,
        },
      );
      if (error) throw error;
      return data as { rows: ManagedResponse[]; total: number };
    },
    refetchInterval: 30000,
  });
  const detail = useQuery({
    queryKey: ["form-inbox-detail", companyId, user?.id, formId, selectedId],
    enabled: !!companyId && !!user?.id && !!selectedId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc(
        "forms_list_responses",
        { p_form: formId, p_id: selectedId },
      );
      if (error) throw error;
      return (data.rows[0] ?? null) as ManagedResponse | null;
    },
  });
  const action = useMutation({
    mutationFn: async ({
      row,
      action,
      payload = {},
    }: {
      row: ManagedResponse;
      action: string;
      payload?: Record<string, unknown>;
    }) => {
      const { error } = await (supabase as any).rpc("forms_manage_response", {
        p_id: row.id,
        p_action: action,
        p_payload: payload,
        p_revision: row.response_revision,
      });
      if (error) throw error;
      if (action === "delete")
        await supabase.functions
          .invoke("form-attachment-cleanup")
          .catch(() => {});
    },
    onSuccess: () => {
      for (const key of [
        "form-inbox",
        "form-inbox-detail",
        "form-unread-counts",
        "user-notifications",
        "public-form-submissions",
        "partner-forms",
        "lead-capture-forms",
      ])
        cache.invalidateQueries({ queryKey: [key] });
    },
  });
  return { list, detail, action };
}
export function useFormUnreadCounts() {
  const { companyId } = useUserCompany();
  const { user } = useAuth();
  return useQuery({
    queryKey: ["form-unread-counts", companyId, user?.id],
    enabled: !!companyId && !!user?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc(
        "forms_unread_counts",
      );
      if (error) throw error;
      return data as Record<string, number>;
    },
    refetchInterval: 30000,
  });
}
export async function openFormAttachment(reference: string) {
  const id = reference.slice("form-file:".length);
  const { data, error } = await (supabase as any)
    .from("form_attachments")
    .select("name,mime,size,storage_path")
    .eq("id", id)
    .single();
  if (error) throw error;
  const signed = await supabase.storage
    .from("form-attachments")
    .createSignedUrl(data.storage_path, 120);
  if (signed.error) throw signed.error;
  return { ...data, url: signed.data.signedUrl } as {
    name: string;
    mime: string;
    size: number;
    url: string;
  };
}
export async function uploadFormAttachment(
  token: string,
  question: string,
  file: File,
) {
  if (file.size > 5 * 1024 * 1024)
    throw new Error("Use um arquivo de até 5 MB");
  const payload = new FormData();
  payload.set("token", token);
  payload.set("question", question);
  payload.set("file", file);
  const { data, error } = await supabase.functions.invoke(
    "form-attachment-upload",
    { body: payload },
  );
  if (error) {
    let message = "Não foi possível anexar. Tente novamente.";
    try {
      const body = await error.context?.json();
      message = body?.error || message;
    } catch {}
    throw new Error(message);
  }
  if (!data?.reference)
    throw new Error(data?.error || "Não foi possível anexar");
  return data as { reference: string; name: string };
}
