import type { LocaleCode } from "@/lib/i18n/locales";
// Ported from EcoSistema src/components/apuracao-assistida/ApuracaoRelacao.tsx.
// Same CBS ring and IBS bar geometry; labels describe potential credits, not appropriation.
import { Info, Scale } from "lucide-react";
import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import {
  type GoodsAssessmentBreakdown,
  goodsAssessmentComparison,
} from "@/lib/fiscal/goodsAssessment";
import { goodsAssessmentChartMessages } from "@/lib/i18n/messages/app/goodsAssessmentCharts";
import { goodsReformaMessages } from "@/lib/i18n/messages/app/goodsReforma";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AssessmentSection, HELP_TEXT } from "./AssessmentSection";

type ChartText = (typeof goodsAssessmentChartMessages)[string];
interface ComparisonProps {
  debit: number;
  credit: number;
  locale: LocaleCode;
  t: ChartText;
}
const SECTION_TITLE =
  "mb-4 text-[13px] font-semibold uppercase tracking-widest text-foreground";

function Legend(
  { color, label, value, locale }: {
    color: string;
    label: string;
    value: number;
    locale: LocaleCode;
  },
) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-sm ${color}`}
          aria-hidden
        />
        {label}
      </p>
      <p className="mt-1 break-words text-base font-semibold tabular-nums">
        {formatMoney(value, "BRL", locale)}
      </p>
    </div>
  );
}
function ratioText(debit: number, credit: number, locale: LocaleCode) {
  const comparison = goodsAssessmentComparison(debit, credit);
  return comparison.ratio === null ? "—" : new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: comparison.ratio > 0 && comparison.ratio < 0.1
      ? 1
      : 0,
  }).format(comparison.ratio);
}
function CreditStatus({ debit, credit, locale, t }: ComparisonProps) {
  const comparison = goodsAssessmentComparison(debit, credit);
  return (
    <div className="border-t pt-3">
      <p className="break-words text-xl font-bold tracking-tight tabular-nums lg:text-2xl">
        {formatMoney(credit, "BRL", locale)}
      </p>
      <p className="text-sm font-semibold text-muted-foreground">
        {t.awaiting}
      </p>
      {comparison.ratio === null && (
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {comparison.negative ? t.negative : t.noDebits}
        </p>
      )}
    </div>
  );
}
function Ring(props: ComparisonProps) {
  const { debit, credit, locale, t } = props;
  const comparison = goodsAssessmentComparison(debit, credit);
  const percent = ratioText(debit, credit, locale);
  const wide = [debit, credit].some((value) =>
    formatMoney(value, "BRL", locale).length > 18
  );
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const arc = (fraction: number) =>
    `${Math.max(fraction * circumference, 2)} ${circumference}`;
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-6",
        !wide && "sm:flex-row sm:items-center sm:gap-8",
      )}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-44 w-44 shrink-0 text-foreground"
        role="img"
        aria-label={comparison.ratio === null
          ? (comparison.negative ? t.negative : t.noDebits)
          : t.graphLabel.replace("{tax}", "CBS").replace("{percent}", percent)}
      >
        <circle
          cx={60}
          cy={60}
          r={radius}
          fill="none"
          stroke={debit > 0 ? "var(--viz-debitos)" : "hsl(var(--border))"}
          strokeWidth={13}
        />
        {comparison.fraction > 0 && (
          <circle
            cx={60}
            cy={60}
            r={radius}
            fill="none"
            stroke="var(--viz-creditos)"
            strokeWidth={13}
            strokeLinecap={comparison.fraction < 1 ? "round" : "butt"}
            strokeDasharray={arc(comparison.fraction)}
            transform="rotate(-90 60 60)"
          />
        )}
        {comparison.excess > 0 && (
          <circle
            cx={60}
            cy={60}
            r={radius}
            fill="none"
            stroke="var(--viz-excedente)"
            strokeWidth={13}
            strokeLinecap={comparison.excess < 1 ? "round" : "butt"}
            strokeDasharray={arc(comparison.excess)}
            transform="rotate(-90 60 60)"
          />
        )}
        <text
          x={60}
          y={61}
          textAnchor="middle"
          fontSize={percent.length > 5 ? 14 : 21}
          fontWeight={700}
          fill="currentColor"
        >
          {percent}
        </text>
        <text
          x={60}
          y={75}
          textAnchor="middle"
          fontSize={8.5}
          fill="currentColor"
          fillOpacity={0.65}
        >
          {t.potential}
        </text>
      </svg>
      <div className="w-full min-w-0 space-y-3 sm:w-auto sm:flex-1">
        <div
          className={cn(
            "grid gap-4 sm:gap-3",
            wide ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-1",
          )}
        >
          <Legend
            color="bg-[var(--viz-debitos)]"
            label={t.debit}
            value={debit}
            locale={locale}
          />
          <Legend
            color="bg-[var(--viz-creditos)]"
            label={t.credit}
            value={credit}
            locale={locale}
          />
        </div>
        <CreditStatus {...props} />
      </div>
    </div>
  );
}
function Bar(props: ComparisonProps) {
  const { debit, credit, locale, t } = props;
  const wide = [debit, credit].some((value) =>
    formatMoney(value, "BRL", locale).length > 18
  );
  const comparison = goodsAssessmentComparison(debit, credit);
  const percent = ratioText(debit, credit, locale);
  const d = Math.max(debit, 0),
    c = Math.max(credit, 0),
    largest = Math.max(d, c, 0.01);
  return (
    <div className="space-y-3">
      <p className={HELP_TEXT}>
        <strong>
          {comparison.ratio === null
            ? (comparison.negative ? t.negative : t.noDebits)
            : t.comparison.replace("{percent}", percent)}
        </strong>
      </p>
      <div
        className="relative h-5 rounded-full bg-muted"
        role="img"
        aria-label={comparison.ratio === null
          ? (comparison.negative ? t.negative : t.noDebits)
          : t.graphLabel.replace("{tax}", "IBS").replace("{percent}", percent)}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--viz-debitos)]"
          style={{ width: `${d / largest * 100}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--viz-creditos)] ring-2 ring-background"
          style={{ width: `${c / largest * 100}%`, minWidth: c > 0 ? 6 : 0 }}
        />
      </div>
      <div className={cn("grid gap-4", wide ? "grid-cols-1" : "grid-cols-2")}>
        <Legend
          color="bg-[var(--viz-creditos)]"
          label={t.credit}
          value={credit}
          locale={locale}
        />
        <div className={cn(!wide && "text-right [&_p]:justify-end")}>
          <Legend
            color="bg-[var(--viz-debitos)]"
            label={t.debit}
            value={debit}
            locale={locale}
          />
        </div>
      </div>
      <CreditStatus {...props} />
    </div>
  );
}
export function GoodsAssessmentRelation(
  { amounts }: { amounts: GoodsAssessmentBreakdown },
) {
  const { locale } = useAppLocaleContext();
  const t = goodsAssessmentChartMessages[locale] ||
    goodsAssessmentChartMessages["pt-br"];
  const page = goodsReformaMessages[locale] || goodsReformaMessages["pt-br"];
  return (
    <div className="[--viz-creditos:#059669] [--viz-debitos:#f43f5e] [--viz-excedente:#065f46] dark:[--viz-excedente:#6ee7b7]">
      <AssessmentSection
        icon={Scale}
        color="bg-blue-600"
        title={page.composition}
      >
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2 lg:items-center">
          <figure className="min-w-0">
            <figcaption className={SECTION_TITLE}>CBS</figcaption>
            <Ring
              debit={amounts.cbs.debito}
              credit={amounts.cbs.creditoPotencial}
              locale={locale}
              t={t}
            />
          </figure>
          <figure className="min-w-0">
            <figcaption className={SECTION_TITLE}>IBS</figcaption>
            <Bar
              debit={amounts.ibs.debito}
              credit={amounts.ibs.creditoPotencial}
              locale={locale}
              t={t}
            />
          </figure>
        </div>
        <div className="flex items-start gap-2 border-t pt-4">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <p className={HELP_TEXT}>
            <strong>{t.pendingCredit}</strong> {t.creditHelp}
          </p>
        </div>
        {amounts.hasDas && <p className={HELP_TEXT}>{t.dasHelp}</p>}
      </AssessmentSection>
    </div>
  );
}
