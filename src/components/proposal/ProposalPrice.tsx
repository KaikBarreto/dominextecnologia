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
  return (
    <div className="dp-price" aria-live="polite">
      <div className="dp-price-heading">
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
        {quote.discount > 0 && (
          <span className="dp-discount">
            {quote.discountPercent.toLocaleString("pt-BR", {
              maximumFractionDigits: 2,
            })}
            % de desconto
          </span>
        )}
      </div>
      <div className="dp-price-comparison" data-discount={quote.discount > 0}>
        {quote.discount > 0 && (
          <div className="dp-reference">
            <span>Valor-base</span>
            <p>
              <s>{money(quote.full)}</s>
              <small>{labels.suffix}</small>
            </p>
          </div>
        )}
        <div className="dp-offer">
          <span>{quote.discount > 0 ? "Com desconto" : "Valor-base"}</span>
          <p>
            <strong>{money(quote.total)}</strong>
            <small>{labels.suffix}</small>
          </p>
          {quote.savings > 0 && (
            <p className="dp-savings">
              e economiza <strong>{money(quote.savings)}</strong>{" "}
              <span>{labels.savings}</span>
            </p>
          )}
        </div>
      </div>
      {(pixVisible || monthlyVisible) && (
        <div className="dp-payment-alternatives">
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
