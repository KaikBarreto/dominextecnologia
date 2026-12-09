import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { punchErrorMessage } from '@/hooks/useTimeRecords';

/**
 * Abono de um dia do funcionário (tabela `time_day_allowances`).
 *
 * Escrita só pelas RPCs `grant_time_day_allowance`/`revoke_time_day_allowance`:
 * a empresa vem de auth.uid() no servidor, a permissão é can_manage_timeclock e
 * a justificativa é obrigatória. Remover é lógico (revoked_*), então a consulta
 * do dia devolve também os abonos removidos para a trilha de auditoria.
 */
export interface TimeDayAllowance {
  id: string;
  employee_id: string;
  date: string;
  reason: string;
  created_at: string;
  revoked_at: string | null;
  revoke_reason: string | null;
}

export function useTimeDayAllowances(employeeId: string | null, date: string | null) {
  return useQuery({
    queryKey: ['timeDayAllowances', employeeId, date],
    queryFn: async () => {
      if (!employeeId || !date) return [] as TimeDayAllowance[];
      const { data, error } = await supabase
        .from('time_day_allowances')
        .select('id, employee_id, date, reason, created_at, revoked_at, revoke_reason')
        .eq('employee_id', employeeId)
        .eq('date', date)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as TimeDayAllowance[];
    },
    enabled: !!employeeId && !!date,
  });
}

export function useTimeDayAllowanceMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.employees.timeclock.dayDetail.allowance;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['timeDayAllowances'] });
    queryClient.invalidateQueries({ queryKey: ['timeHistory'] });
  };

  const onError = (error: unknown) => {
    toast({ title: t.toastError, description: punchErrorMessage(error, locale), variant: 'destructive' });
  };

  const grantAllowance = useMutation({
    mutationFn: async ({ employeeId, date, reason }: { employeeId: string; date: string; reason: string }) => {
      const { error } = await supabase.rpc('grant_time_day_allowance', {
        p_employee_id: employeeId,
        p_date: date,
        p_reason: reason,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: t.toastGranted });
      invalidate();
    },
    onError,
  });

  const revokeAllowance = useMutation({
    mutationFn: async ({ allowanceId, reason }: { allowanceId: string; reason: string }) => {
      const { error } = await supabase.rpc('revoke_time_day_allowance', {
        p_allowance_id: allowanceId,
        p_reason: reason,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: t.toastRevoked });
      invalidate();
    },
    onError,
  });

  return { grantAllowance, revokeAllowance };
}
