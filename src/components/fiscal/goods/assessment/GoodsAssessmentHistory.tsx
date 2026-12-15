import type { LocaleCode } from "@/lib/i18n/locales";
// Ported from EcoSistema src/components/apuracao-assistida/ApuracaoGrafico.tsx.
// Separate CBS/IBS panels preserve the scale; failed requests stay unknown, never zero.
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, BarChart3 } from "lucide-react";
import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import type { GoodsAssessmentHistoryMonth } from "@/hooks/useGoodsAssessment";
import { goodsAssessmentChartMessages } from "@/lib/i18n/messages/app/goodsAssessmentCharts";
import { assessmentMonthLabel } from "@/lib/fiscal/goodsAssessmentPeriod";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AssessmentSection, HELP_TEXT } from "./AssessmentSection";

type Texts = (typeof goodsAssessmentChartMessages)[string];
interface Point {
  month: string;
  label: string;
  debit: number | null;
  credit: number | null;
}
interface Props {
  history: GoodsAssessmentHistoryMonth[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onRetry: () => unknown;
}
function ChartTooltip(
  { active, payload, locale, t }: {
    active?: boolean;
    payload?: Array<{ payload: Point }>;
    locale: LocaleCode;
    t: Texts;
  },
) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="max-w-[calc(100vw-48px)] rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1.5 font-semibold">
        {assessmentMonthLabel(point.month, locale)}
      </p>
      <div className="space-y-1">
        {[[t.debit, point.debit, "bg-[var(--viz-debitos)]"], [
          t.credit,
          point.credit,
          "bg-[var(--viz-creditos)]",
        ]].map(([label, value, color]) => (
          <p
            key={String(label)}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1"
          >
            <span className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 shrink-0 rounded-sm ${color}`}
                aria-hidden
              />
              {label}
            </span>
            <span className="font-medium tabular-nums">
              {value === null
                ? t.unavailable
                : formatMoney(Number(value), "BRL", locale)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}
function Panel(
  { title, points, selectedMonth, onSelectMonth, locale, t }: {
    title: string;
    points: Point[];
    selectedMonth: string;
    onSelectMonth: (month: string) => void;
    locale: LocaleCode;
    t: Texts;
  },
) {
  const empty = points.every((p) => p.debit === 0 && p.credit === 0);
  const selected = points.find((p) => p.month === selectedMonth)?.label;
  const compact = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return (
    <figure className="min-w-0" aria-label={title}>
      <figcaption className="mb-2 text-[13px] font-semibold uppercase tracking-widest">
        {title}
      </figcaption>
      <div className="h-52 w-full">
        {empty
          ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              {t.noTax.replace("{tax}", title)}
            </div>
          )
          : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={points}
                margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
                barGap={2}
                barCategoryGap="28%"
                onClick={(state) => {
                  const month =
                    (state?.activePayload?.[0]?.payload as Point | undefined)
                      ?.month;
                  if (month) onSelectMonth(month);
                }}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="hsl(var(--border))"
                  strokeOpacity={0.6}
                />
                {selected && (
                  <ReferenceArea
                    x1={selected}
                    x2={selected}
                    fill="hsl(var(--muted))"
                    fillOpacity={1}
                    ifOverflow="visible"
                  />
                )}
                <ReferenceLine y={0} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={({ x, y, payload }) => {
                    const point = points.find((p) => p.label === payload.value);
                    const select = () => {
                      if (point) onSelectMonth(point.month);
                    };
                    return (
                      <text
                        x={x}
                        y={y + 4}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={payload.value === selected ? 700 : 400}
                        fill={payload.value === selected
                          ? "hsl(var(--foreground))"
                          : "hsl(var(--muted-foreground))"}
                        role="button"
                        tabIndex={0}
                        aria-label={t.selectMonth.replace(
                          "{month}",
                          point
                            ? assessmentMonthLabel(point.month, locale)
                            : payload.value,
                        )}
                        onClick={(event) => {
                          event.stopPropagation();
                          select();
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            select();
                          }
                        }}
                        className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {payload.value}
                      </text>
                    );
                  }}
                />
                <YAxis
                  width={44}
                  tickLine={false}
                  axisLine={false}
                  tickCount={4}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={(value) => compact.format(value)}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted))", fillOpacity: 0.6 }}
                  content={<ChartTooltip locale={locale} t={t} />}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="debit"
                  name={t.debit}
                  fill="var(--viz-debitos)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="credit"
                  name={t.credit}
                  fill="var(--viz-creditos)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
      </div>
    </figure>
  );
}
export function GoodsAssessmentHistory(
  { history, selectedMonth, onSelectMonth, onRetry }: Props,
) {
  const { locale } = useAppLocaleContext();
  const t = goodsAssessmentChartMessages[locale] ||
    goodsAssessmentChartMessages["pt-br"];
  const points = useMemo(() => {
    const project = (tax: "cbs" | "ibs") =>
      history.map<Point>((entry) => ({
        month: entry.month,
        label: assessmentMonthLabel(entry.month, locale, true),
        debit: entry.amounts?.[tax].debito ?? null,
        credit: entry.amounts?.[tax].creditoPotencial ?? null,
      }));
    return { cbs: project("cbs"), ibs: project("ibs") };
  }, [history, locale]);
  const loading = history.some((entry) => entry.loading);
  const failed = history.filter((entry) => entry.error);
  return (
    <div className="border-t pt-7 [--viz-creditos:#059669] [--viz-debitos:#f43f5e]">
      <AssessmentSection
        icon={BarChart3}
        color="bg-violet-600"
        title={t.history}
        description={t.historyHelp}
      >
        <ul
          className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium"
          aria-label={t.legend}
        >
          <li className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[var(--viz-debitos)]"
              aria-hidden
            />
            {t.debit}
          </li>
          <li className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[var(--viz-creditos)]"
              aria-hidden
            />
            {t.credit}
          </li>
        </ul>
        {failed.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3"
            role="alert"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1 text-xs">
              {t.historyError} {failed.map((entry) =>
                assessmentMonthLabel(entry.month, locale)
              )
                .join(", ")}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onRetry()}
            >
              {t.retry}
            </Button>
          </div>
        )}
        {loading
          ? (
            <div
              className="grid gap-6 lg:grid-cols-2"
              role="status"
              aria-label={t.loading}
            >
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          )
          : (
            <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
              <Panel
                title="CBS"
                points={points.cbs}
                selectedMonth={selectedMonth}
                onSelectMonth={onSelectMonth}
                locale={locale}
                t={t}
              />
              <Panel
                title="IBS"
                points={points.ibs}
                selectedMonth={selectedMonth}
                onSelectMonth={onSelectMonth}
                locale={locale}
                t={t}
              />
            </div>
          )}
        {history.some((entry) => (entry.amounts?.total.pendentes ?? 0) > 0) && (
          <p className={HELP_TEXT}>{t.excluded}</p>
        )}
        <div className="sr-only">
          <table>
            <caption>{t.historyTable}</caption>
            <thead>
              <tr>
                {[t.month, t.cbsDebit, t.cbsCredit, t.ibsDebit, t.ibsCredit]
                  .map(
                    (title) => <th key={title} scope="col">{title}</th>,
                  )}
              </tr>
            </thead>
            <tbody>
              {points.cbs.map((point, index) => (
                <tr key={point.month}>
                  <th scope="row">
                    {assessmentMonthLabel(point.month, locale)}
                  </th>
                  {[
                    point.debit,
                    point.credit,
                    points.ibs[index].debit,
                    points.ibs[index].credit,
                  ].map((value, column) => (
                    <td key={column}>
                      {value === null
                        ? t.unavailable
                        : formatMoney(value, "BRL", locale)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AssessmentSection>
    </div>
  );
}
