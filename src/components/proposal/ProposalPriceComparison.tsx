import { formatBRL } from "@/utils/currency";

interface ProposalPriceComparisonProps {
  full: number;
  total: number;
  savings: number;
  suffix: string;
  savingsPeriod: string;
  pricesHidden?: boolean;
  offerLabel?: string;
  savingsLabel?: string;
}

/** Resumo e indicação compartilham a mesma apresentação dos preços. */
export function ProposalPriceComparison({
  full, total, savings, suffix, savingsPeriod, pricesHidden = false,
  offerLabel, savingsLabel = "Você economiza",
}: ProposalPriceComparisonProps) {
  const money = (value: number) => pricesHidden ? "••••" : `R$ ${formatBRL(value)}`;
  return (
    <div className="dp-price-comparison" data-discount={savings > 0}>
      {savings > 0 && <div data-proposal-stagger className="dp-reference">
        <span>Valor-base</span>
        <p><s>{money(full)}</s><small>{suffix}</small></p>
      </div>}
      <div data-proposal-stagger className="dp-offer">
        <span>{offerLabel ?? (savings > 0 ? "Com desconto" : "Valor-base")}</span>
        <p><strong>{money(total)}</strong><small>{suffix}</small></p>
        {savings > 0 && <p className="dp-savings">
          {savingsLabel} <strong>{money(savings)}</strong>{" "}<span>{savingsPeriod}</span>
        </p>}
      </div>
    </div>
  );
}
