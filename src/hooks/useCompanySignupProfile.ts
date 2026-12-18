import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// Perfil do cadastro curto: o que falta responder (segmento / origem) e o
// salvamento com um clique. As RPCs só deixam o admin da empresa preencher
// campo VAZIO; trocar valor existente continua com o painel master.

export interface SignupProfileStatus {
  can_edit: boolean;
  needs_segment: boolean;
  needs_origin: boolean;
}

export interface SignupOriginOption {
  name: string;
  icon: string | null;
}

const statusKey = (userId: string | undefined) => ['company-signup-profile', userId ?? null];

export function useCompanySignupProfile(enabled: boolean) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const status = useQuery({
    queryKey: statusKey(user?.id),
    enabled: enabled && !!user?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<SignupProfileStatus> => {
      const { data, error } = await (supabase.rpc as unknown as (
        fn: string,
      ) => Promise<{ data: unknown; error: Error | null }>)('get_company_signup_profile');
      if (error) throw error;
      const row = (data ?? {}) as Partial<SignupProfileStatus>;
      return {
        can_edit: row.can_edit === true,
        needs_segment: row.needs_segment === true,
        needs_origin: row.needs_origin === true,
      };
    },
  });

  const needsOrigin = status.data?.can_edit === true && status.data.needs_origin;
  const origins = useQuery({
    queryKey: ['signup-origins-public'],
    enabled: needsOrigin,
    staleTime: 30 * 60 * 1000,
    queryFn: async (): Promise<SignupOriginOption[]> => {
      const { data, error } = await supabase.rpc('get_signup_origins');
      if (error) throw error;
      return ((data ?? []) as Array<{ name: string; icon: string | null; show_in_signup: boolean | null }>)
        .filter((o) => o.show_in_signup)
        .map((o) => ({ name: o.name, icon: o.icon }));
    },
  });

  const save = useMutation({
    mutationFn: async (input: { segment: string | null; origin: string | null }) => {
      const { error } = await (supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: Error | null }>)('set_company_signup_profile', {
        p_segment: input.segment,
        p_origin: input.origin,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      // Segmento libera menus/ferramentas (lidos de company_settings, que o
      // trigger espelha da empresa): invalida a raiz das configurações.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: statusKey(user?.id) }),
        queryClient.invalidateQueries({ queryKey: ['company-settings'] }),
      ]);
    },
  });

  return { status, origins, save };
}
