import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { normalizeOsBillingSnapshot, type OsBillingSnapshot } from '@/lib/os-billing';

/** Chave raiz da query — use pra invalidar depois de lançar receita ou gerar cobrança. */
export const OS_BILLING_STATE_KEY = 'os-billing-state';

/**
 * Fonte única de "esta OS já foi faturada?" — lê a RPC `os_billing_state`, que
 * enxerga receita manual E cobrança Asaas pela mesma origem (`service_order_id`
 * / `source_type = 'service_order'`). Usada pela ação "Faturar OS" (diálogo de
 * escolha) e por quem mais precisar saber o estado de faturamento da OS.
 */
export function useOsBillingState(serviceOrderId?: string | null) {
  const osId = serviceOrderId ?? null;

  const query = useQuery({
    queryKey: [OS_BILLING_STATE_KEY, osId],
    enabled: !!osId,
    queryFn: async (): Promise<OsBillingSnapshot> => {
      // Cast do nome: a RPC existe no banco, mas o union de nomes do client
      // pode não resolvê-la em algumas regenerações (mesmo padrão de
      // useEditOsScope / useContracts).
      const { data, error } = await supabase.rpc('os_billing_state' as any, {
        _service_order_id: osId,
      });
      if (error) throw error;
      return normalizeOsBillingSnapshot(data as any);
    },
  });

  return {
    snapshot: query.data ?? null,
    isLoading: !!osId && query.isPending,
    isError: query.isError,
  };
}
