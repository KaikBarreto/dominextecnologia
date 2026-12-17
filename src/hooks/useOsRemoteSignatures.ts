import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseAnon } from '@/integrations/supabase/anonClient';
import {
  buildRemoteSignatureLink,
  type OsRemoteSignatures,
  type RemoteSignatureFieldRef,
} from '@/lib/remoteSignature';

/**
 * Assinatura por link: situação dos pedidos de uma OS e geração de link.
 * Todo acesso ao banco passa pelas RPCs SECURITY DEFINER da migration
 * 20261217200000_os_remote_signature (o token nunca volta numa leitura).
 */

type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

const rpcClient = (publicMode: boolean) =>
  (publicMode ? supabaseAnon : supabase) as unknown as RpcClient;

export const osRemoteSignaturesKey = (osId: string | null | undefined) =>
  ['os-remote-signatures', osId ?? null] as const;

const EMPTY: OsRemoteSignatures = { requests: [], open_slots: [] };

function normalize(data: unknown): OsRemoteSignatures {
  const raw = (data ?? {}) as Partial<OsRemoteSignatures>;
  return {
    requests: Array.isArray(raw.requests) ? raw.requests : [],
    open_slots: Array.isArray(raw.open_slots) ? raw.open_slots : [],
  };
}

export function useOsRemoteSignatures(
  osId: string | null | undefined,
  options: { publicMode?: boolean; enabled?: boolean } = {},
) {
  const { publicMode = false, enabled = true } = options;
  return useQuery({
    queryKey: [...osRemoteSignaturesKey(osId), publicMode ? 'public' : 'auth'],
    enabled: enabled && !!osId,
    queryFn: async (): Promise<OsRemoteSignatures> => {
      const { data, error } = await rpcClient(publicMode).rpc('get_os_remote_signatures', {
        p_service_order_id: osId,
      });
      if (error) throw error;
      return normalize(data);
    },
    placeholderData: (previous) => previous ?? EMPTY,
    // Enquanto houver link aguardando, confere a cada 15 s: a assinatura aparece
    // sozinha na tela do técnico e no relatório.
    refetchInterval: (query) =>
      query.state.data?.requests.some((r) => r.status === 'pending') ? 15_000 : false,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
  });
}

export interface CreatedRemoteSignatureLink {
  link: string;
  expiresAt: string;
}

export function useCreateRemoteSignatureLink(osId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (field: RemoteSignatureFieldRef): Promise<CreatedRemoteSignatureLink> => {
      if (!osId) throw new Error('Ordem de serviço não encontrada');
      const { data, error } = await rpcClient(false).rpc('create_os_remote_signature_request', {
        p_service_order_id: osId,
        p_target: field.target,
        p_question_id: field.questionId ?? null,
        p_equipment_id: field.equipmentId ?? null,
      });
      if (error) throw error;
      const payload = (data ?? {}) as { token?: string; expires_at?: string };
      if (!payload.token) throw new Error('Não foi possível gerar o link');
      return { link: buildRemoteSignatureLink(payload.token), expiresAt: payload.expires_at ?? '' };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: osRemoteSignaturesKey(osId) });
    },
  });
}

/** Página pública: dados do link e envio da assinatura. */
export interface PublicRemoteSignatureRequest {
  status: 'pending' | 'expired' | 'signed' | 'canceled' | 'not_found';
  target?: 'client_signature' | 'form_question';
  label?: string | null;
  expires_at?: string;
  signed_at?: string | null;
  signer_name?: string | null;
  service_order?: {
    id: string;
    order_number: number | null;
    public_short_code: string | null;
    scheduled_date: string | null;
    customer_name: string | null;
    service_type_name: string | null;
    equipment_name: string | null;
  };
  company?: {
    name: string | null;
    logo_url: string | null;
    primary_color: string | null;
    language: string | null;
    timezone: string | null;
    currency: string | null;
    country_code: string | null;
  };
}

export const publicRemoteSignatureKey = (token: string | undefined) =>
  ['public-remote-signature', token ?? null] as const;

export function usePublicRemoteSignatureRequest(token: string | undefined) {
  return useQuery({
    queryKey: publicRemoteSignatureKey(token),
    enabled: !!token,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<PublicRemoteSignatureRequest> => {
      const { data, error } = await rpcClient(true).rpc('get_os_remote_signature_request', { p_token: token });
      if (error) throw error;
      return (data ?? { status: 'not_found' }) as PublicRemoteSignatureRequest;
    },
  });
}

export function useSubmitRemoteSignature(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { signerName: string; signature: string }) => {
      const { data, error } = await rpcClient(true).rpc('submit_os_remote_signature', {
        p_token: token,
        p_signer_name: input.signerName,
        p_signature: input.signature,
      });
      if (error) throw error;
      return (data ?? {}) as { ok?: boolean; reason?: string; signed_at?: string; signer_name?: string };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: publicRemoteSignatureKey(token) });
    },
  });
}
