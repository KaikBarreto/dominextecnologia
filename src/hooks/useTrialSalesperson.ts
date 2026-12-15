import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  buildTrialSalespersonContact,
  type TrialSalespersonContact,
  type TrialSalespersonRow,
} from '@/lib/trialSalesperson';

/**
 * Vendedor atribuído ao teste da empresa de quem está logado. `null` fora do
 * teste, sem vendedor ou sem telefone utilizável.
 *
 * Quem decide é o servidor: a RPC não recebe empresa nem status do cliente,
 * resolve tudo pela sessão. Aqui só se evita a chamada pra admin da plataforma
 * e pra quem ainda não tem empresa.
 */
export function useTrialSalesperson(): TrialSalespersonContact | null {
  const { user, profile, isAdminUser } = useAuth();
  const companyId = profile?.company_id ?? null;
  const enabled = !!user?.id && !!companyId && !isAdminUser;

  const { data } = useQuery<TrialSalespersonContact | null>({
    queryKey: ['trial-salesperson-contact', companyId, user?.id],
    enabled,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      // types.ts gerado ainda não conhece a RPC nova: assinatura declarada aqui.
      const { data: rows, error } = await (supabase.rpc as unknown as (
        fn: string,
      ) => PromiseLike<{ data: unknown; error: { message: string } | null }>)(
        'get_my_trial_salesperson_contact',
      );
      if (error) {
        // Sem vendedor nada aparece; isto nunca pode quebrar a casca do app.
        console.error('[useTrialSalesperson]', error.message);
        return null;
      }
      const row = Array.isArray(rows) ? rows[0] : rows;
      return buildTrialSalespersonContact(row as TrialSalespersonRow | null);
    },
  });

  return enabled ? data ?? null : null;
}
