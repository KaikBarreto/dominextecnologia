import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUserCompany } from '@/hooks/useUserCompany';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { getErrorMessage } from '@/utils/errorMessages';
import { MESSAGES } from '@/lib/i18n/messages';

/**
 * Feriados considerados pelo ponto (tabela `holidays`).
 *
 * `company_id` nulo = feriado nacional, somente leitura. Os da empresa são
 * criados/alterados aqui; a RLS só aceita a própria empresa e quem gere o
 * ponto (can_manage_timeclock). O autor é fixado por trigger no servidor.
 */
export interface HolidayRow {
  id: string;
  company_id: string | null;
  date: string;
  name: string;
  is_recurring: boolean;
}

export interface HolidayInput {
  date: string;
  name: string;
  is_recurring: boolean;
}

/** Leituras derivadas que dependem dos feriados (histórico, relatório, agenda). */
const DEPENDENT_KEYS = [['timeHolidays'], ['timeHistory']] as const;

function isDuplicate(error: unknown) {
  return (error as { code?: string } | null)?.code === '23505';
}

export function useTimeHolidays() {
  const { companyId } = useUserCompany();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.employees.timeclock.settings.holidays;

  const query = useQuery({
    queryKey: ['timeHolidays', companyId],
    queryFn: async () => {
      if (!companyId) return [] as HolidayRow[];
      const { data, error } = await supabase
        .from('holidays')
        .select('id, company_id, date, name, is_recurring')
        .or(`company_id.is.null,company_id.eq.${companyId}`)
        .order('date', { ascending: true });
      if (error) throw error;
      return (data ?? []) as HolidayRow[];
    },
    enabled: !!companyId,
  });

  const { companyHolidays, nationalHolidays } = useMemo(() => {
    const rows = query.data ?? [];
    return {
      companyHolidays: rows.filter((row) => row.company_id !== null),
      nationalHolidays: rows.filter((row) => row.company_id === null),
    };
  }, [query.data]);

  const invalidate = () => {
    for (const key of DEPENDENT_KEYS) queryClient.invalidateQueries({ queryKey: [...key] });
  };

  const onError = (error: unknown) => {
    toast({
      title: t.toastError,
      description: isDuplicate(error) ? t.duplicateError : getErrorMessage(error),
      variant: 'destructive',
    });
  };

  const createHoliday = useMutation({
    mutationFn: async (input: HolidayInput) => {
      if (!companyId) throw new Error('Empresa não encontrada');
      const { error } = await supabase.from('holidays').insert({
        company_id: companyId,
        date: input.date,
        name: input.name.trim(),
        is_recurring: input.is_recurring,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: t.toastCreated });
      invalidate();
    },
    onError,
  });

  const updateHoliday = useMutation({
    mutationFn: async ({ id, ...input }: HolidayInput & { id: string }) => {
      if (!companyId) throw new Error('Empresa não encontrada');
      // RLS barrando não dá erro, só altera zero linhas: conferir.
      assertRowsAffected(
        await supabase
          .from('holidays')
          .update({ date: input.date, name: input.name.trim(), is_recurring: input.is_recurring }, { count: 'exact' })
          .eq('id', id)
          .eq('company_id', companyId),
        'update',
      );
    },
    onSuccess: () => {
      toast({ title: t.toastUpdated });
      invalidate();
    },
    onError,
  });

  const deleteHoliday = useMutation({
    mutationFn: async (id: string) => {
      if (!companyId) throw new Error('Empresa não encontrada');
      assertRowsAffected(
        await supabase.from('holidays').delete({ count: 'exact' }).eq('id', id).eq('company_id', companyId),
        'delete',
      );
    },
    onSuccess: () => {
      toast({ title: t.toastDeleted });
      invalidate();
    },
    onError,
  });

  return {
    companyHolidays,
    nationalHolidays,
    isLoading: query.isLoading,
    createHoliday,
    updateHoliday,
    deleteHoliday,
  };
}
