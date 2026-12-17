import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { REFERRAL_STATUS_META, formatBRL, type ReferralRules, type ReferralStatus } from "@/lib/referralProgram";

interface CompanyReferralInfoData {
  balance: { available: number | string; pending: number | string; used: number | string };
  referred_by: {
    company_id: string;
    company_name: string | null;
    status: ReferralStatus;
    program_version: number;
    discount_percent: number | null;
  } | null;
  referrals_made: number;
  rules: ReferralRules;
}

type RpcClient = { rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

/**
 * Indique e Ganhe na ficha da empresa (Informações Financeiras): crédito para
 * abater na renovação, quem indicou a empresa (com o desconto da 1ª
 * contratação) e quantas ela indicou. Não aparece quando não há nada disso.
 */
export function CompanyReferralInfo({ companyId }: { companyId: string }) {
  const { data } = useQuery({
    queryKey: ["admin-company-referral-info", companyId],
    queryFn: async () => {
      const { data, error } = await (supabase as unknown as RpcClient).rpc("admin_company_referral_info", { p_company_id: companyId });
      if (error) throw new Error(error.message);
      return data as CompanyReferralInfoData;
    },
    retry: false,
    staleTime: 60_000,
  });

  if (!data) return null;
  const available = Number(data.balance.available) || 0;
  const pending = Number(data.balance.pending) || 0;
  const used = Number(data.balance.used) || 0;
  const referredBy = data.referred_by;
  const hasCredit = available !== 0 || pending !== 0 || used !== 0;
  if (!hasCredit && !referredBy && !data.referrals_made) return null;

  const awaiting = referredBy?.status === "awaiting_payment";
  const maxUse = `até ${data.rules.renewal_limit_percent}% da próxima renovação`;

  return (
    <div className="border-t pt-3 mt-3 space-y-2" data-testid="company-referral-info">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground uppercase tracking-wider">
        <Gift className="h-3.5 w-3.5" /> Indique e Ganhe
      </span>

      {hasCredit && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className={cn("font-semibold", available > 0 ? "text-emerald-600 dark:text-emerald-400" : available < 0 && "text-red-600")}>
            {formatBRL(available)} de crédito disponível
          </p>
          {pending > 0 && <p className="text-sm text-amber-600 dark:text-amber-400">+ {formatBRL(pending)} em garantia</p>}
          {available > 0 && <p className="text-xs text-muted-foreground">Abate {maxUse}</p>}
          {used > 0 && <p className="text-xs text-muted-foreground">Já usado: {formatBRL(used)}</p>}
        </div>
      )}

      {referredBy && (
        <div className={cn("rounded-md px-3 py-2 text-sm", awaiting ? "bg-blue-600 text-white" : "bg-muted/50")}>
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Indicada por <strong>{referredBy.company_name ?? "empresa removida"}</strong>
            </span>
            <Badge className={cn("border-0", REFERRAL_STATUS_META[referredBy.status].className)}>
              {REFERRAL_STATUS_META[referredBy.status].label}
            </Badge>
          </div>
          {awaiting && referredBy.discount_percent != null && (
            <p className="mt-1 font-semibold">
              Dar {referredBy.discount_percent}% de desconto na 1ª {referredBy.discount_percent === data.rules.yearly_percent ? "anuidade" : "mensalidade"}
            </p>
          )}
        </div>
      )}

      {data.referrals_made > 0 && (
        <p className="text-xs text-muted-foreground">
          Indicou {data.referrals_made} {data.referrals_made === 1 ? "empresa" : "empresas"} ·{" "}
          <Link to="/admin/indicacoes" className="underline underline-offset-2 hover:text-foreground">ver indicações</Link>
        </p>
      )}
    </div>
  );
}
