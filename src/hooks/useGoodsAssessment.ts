import { useQueries, useQuery } from "@tanstack/react-query";
import { useGoodsFiscalAccess } from "./useGoodsFiscalAccess";
import { supabase } from "@/integrations/supabase/client";
import {
  goodsAssessmentBreakdown,
  type GoodsAssessmentGroup,
} from "@/lib/fiscal/goodsAssessment";

function assessmentQuery(
  access: ReturnType<typeof useGoodsFiscalAccess>,
  month: string,
  environment: number,
  issuer: string | null,
  enabled = true,
) {
  return {
    queryKey: [...access.key, "assessment", month, environment, issuer],
    enabled: enabled && access.allowed && !!issuer &&
      /^\d{4}-(0[1-9]|1[0-2])$/.test(month),
    queryFn: async () => {
      const rpc = supabase.rpc as unknown as (
        name: string,
        args: {
          p_month: string;
          p_environment: number;
          p_fiscal_config_id: string;
        },
      ) => Promise<
        { data: { groups: GoodsAssessmentGroup[] } | null; error: unknown }
      >;
      const { data, error } = await rpc("fiscal_goods_assessment", {
        p_month: month + "-01",
        p_environment: environment,
        p_fiscal_config_id: issuer!,
      });
      if (error) {
        throw new Error(
          "Não foi possível consultar a apuração. Tente novamente.",
        );
      }
      return (data?.groups || []) as GoodsAssessmentGroup[];
    },
    staleTime: 60_000,
    retry: false as const,
  };
}

export function useGoodsAssessment(
  month: string,
  environment: number,
  issuer: string | null,
) {
  const access = useGoodsFiscalAccess();
  const query = useQuery(assessmentQuery(access, month, environment, issuer));
  return {
    ...query,
    refetch: () => query.refetch({ cancelRefetch: false }),
    data: access.allowed ? query.data : undefined,
    allowed: access.allowed,
    accessLoading: access.isLoading,
  };
}

export interface GoodsAssessmentHistoryMonth {
  month: string;
  amounts: ReturnType<typeof goodsAssessmentBreakdown> | null;
  loading: boolean;
  error: boolean;
}

/** Same per-month cache keys as the selected report: the current month is deduplicated. */
export function useGoodsAssessmentHistory(
  months: string[],
  environment: number,
  issuer: string | null,
  enabled = true,
) {
  const access = useGoodsFiscalAccess();
  const queries = useQueries({
    queries: months.map((month) =>
      assessmentQuery(access, month, environment, issuer, enabled)
    ),
  });
  return {
    months: months.map((month, i): GoodsAssessmentHistoryMonth => ({
      month,
      amounts: access.allowed && queries[i].data && !queries[i].isError
        ? goodsAssessmentBreakdown(queries[i].data!)
        : null,
      loading: access.allowed && queries[i].isLoading,
      error: access.allowed && queries[i].isError,
    })),
    isFetching: queries.some((q) => q.isFetching),
    refetch: () =>
      Promise.all(queries.map((q) => q.refetch({ cancelRefetch: false }))),
  };
}
