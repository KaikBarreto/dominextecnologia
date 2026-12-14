import { ProposalPriceComparison } from "./ProposalPriceComparison";
import type { ProposalTotals } from "@/lib/publicProposal";
import {
  proposalPeriodLabels,
  quoteProposalPeriod,
  type ProposalBillingPeriod,
} from "@/lib/proposal/period";
import { formatBRL } from "@/utils/currency";
const money = (value: number) => `R$ ${formatBRL(value)}`;
export function ProposalPrice({
  totals,
  period,
  onPeriodChange,
  monthlyVisible = false,
  pixVisible = false,
}: {
  totals: ProposalTotals;
  period: ProposalBillingPeriod;
  onPeriodChange?: (period: ProposalBillingPeriod) => void;
  monthlyVisible?: boolean;
  pixVisible?: boolean;
}) {
  const quote = quoteProposalPeriod(totals, period);
  const labels = proposalPeriodLabels(period);
  const full = Math.round(totals.monthlyFull * labels.months * 100) / 100;
  const savings = Math.round((full - quote.total) * 100) / 100;
  const discountPercent = full > 0 ? savings / full * 100 : 0;
  return (
    <div data-proposal-stagger className="dp-price" aria-live="polite">
      <div data-proposal-stagger className="dp-price-heading">
        <div className="dp-periods" role="group" aria-label="Período do plano">
          {(["annual", "biennial"] as const).map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={period === value}
              onClick={() => onPeriodChange?.(value)}
            >
              {value === "annual" ? "Plano anual" : "Bianual"}
            </button>
          ))}
        </div>
        {savings > 0 && (
          <span className="dp-discount">
            {discountPercent.toLocaleString("pt-BR", {
              maximumFractionDigits: 2,
            })}
            % de desconto
          </span>
        )}
      </div>
      <ProposalPriceComparison full={full} total={quote.total} savings={savings}
        suffix={labels.suffix} savingsPeriod={labels.savings} />
      {(pixVisible || monthlyVisible) && (
        <div data-proposal-stagger className="dp-payment-alternatives">
          {pixVisible && (
            <div>
              <span>Parcelamento no Pix</span>
              <p>
                Em até{" "}
                <strong>
                  {totals.installments}x de {money(quote.pixInstallment)}
                </strong>
              </p>
            </div>
          )}
          {monthlyVisible && (
            <div>
              <span>Opção mensal</span>
              <p>
                {totals.monthlyDiscountAmount > 0 && (
                  <s>{money(totals.monthlyFull)}</s>
                )}{" "}
                <strong>{money(totals.monthly)}</strong>
                <small>/mês</small>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
