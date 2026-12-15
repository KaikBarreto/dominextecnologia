import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Calculator,
  CheckCheck,
  ChevronRight,
  FileText,
  Hourglass,
  Inbox,
  Info,
  ListChecks,
  RefreshCw,
  Scale,
  ShieldAlert,
} from "lucide-react";
import { MobilePageHeader } from "@/components/mobile/MobilePageHeader";
import { EmptyState } from "@/components/mobile/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LabeledSwitch } from "@/components/ui/labeled-switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmitenteSelect } from "@/components/fiscal/emitente/EmitenteSelect";
import { useFiscalConfigs } from "@/hooks/useFiscalConfigs";
import {
  useGoodsAssessment,
  useGoodsAssessmentHistory,
} from "@/hooks/useGoodsAssessment";
import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import {
  type AssessmentRole,
  goodsAssessmentBreakdown,
  type GoodsAssessmentGroup,
  goodsAssessmentRole,
} from "@/lib/fiscal/goodsAssessment";
import { goodsReformaMessages } from "@/lib/i18n/messages/app/goodsReforma";
import {
  AssessmentSection,
  HELP_TEXT,
} from "@/components/fiscal/goods/assessment/AssessmentSection";
import { GoodsAssessmentRelation } from "@/components/fiscal/goods/assessment/GoodsAssessmentRelation";
import { GoodsAssessmentHistory } from "@/components/fiscal/goods/assessment/GoodsAssessmentHistory";
import { assessmentMonths } from "@/lib/fiscal/goodsAssessmentPeriod";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const ROLE_STYLE: Record<
  AssessmentRole,
  { icon: typeof ArrowUpRight; color: string }
> = {
  debito: { icon: ArrowUpRight, color: "bg-rose-600" },
  reducao_debito: { icon: ArrowDownLeft, color: "bg-blue-600" },
  credito_potencial: { icon: Hourglass, color: "bg-emerald-700" },
  reducao_credito: { icon: ArrowDownLeft, color: "bg-orange-700" },
  conferir: { icon: ListChecks, color: "bg-amber-700" },
};

export default function GoodsAssessment() {
  const { locale } = useAppLocaleContext();
  const t = goodsReformaMessages[locale] || goodsReformaMessages["pt-br"];
  const { configs, defaultConfig, isMultiEmitente, isLoading: configsLoading } =
    useFiscalConfigs();
  const [issuer, setIssuer] = useState<string | null>(null);
  const [environment, setEnvironment] = useState("producao");
  const [tab, setTab] = useState("summary");
  const [month, setMonth] = useState(() =>
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
    }).format(new Date())
  );
  const issuerId = issuer || defaultConfig?.id || null;
  const report = useGoodsAssessment(
    month,
    environment === "producao" ? 1 : 2,
    issuerId,
  );
  const [historyEnd, setHistoryEnd] = useState(month);
  const historyMonths = useMemo(() => assessmentMonths(historyEnd), [
    historyEnd,
  ]);
  const history = useGoodsAssessmentHistory(
    historyMonths,
    environment === "producao" ? 1 : 2,
    issuerId,
    tab === "summary",
  );
  const amounts = useMemo(() => goodsAssessmentBreakdown(report.data || []), [
    report.data,
  ]);
  const updateMonth = (value: string) => {
    setMonth(value);
    setHistoryEnd(value);
  };
  const refresh = () => Promise.all([report.refetch(), history.refetch()]);
  const totals = amounts.total;
  const money = (value: number) => formatMoney(value, "BRL", locale);
  const largeAmounts = [amounts.ibs, amounts.cbs].some((tax) =>
    [tax.debito, tax.creditoPotencial].some((value) => money(value).length > 18)
  );
  const count = (value: number) => value.toLocaleString(locale);
  const pending = totals.pendentes;
  const busy = configsLoading || report.accessLoading || report.isLoading;
  const invalidMonth = !/^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const groupsFor = (kind: "issued" | "received" | "pending") =>
    (report.data || []).filter((g) =>
      kind === "pending"
        ? goodsAssessmentRole(g) === "conferir"
        : g.origin === (kind === "issued" ? "emitida" : "recebida")
    );
  const groupCount = (kind: "issued" | "received") =>
    groupsFor(kind).reduce((sum, g) => sum + Number(g.quantity), 0);

  const renderGroups = (groups: GoodsAssessmentGroup[]) => {
    if (!groups.length) {
      return (
        <EmptyState
          icon={<Inbox className="h-10 w-10" />}
          title={t.noGroups}
          description={t.noGroupsHelp}
        />
      );
    }
    return (
      <div className="overflow-x-auto rounded-xl border">
        <table className="hidden w-full text-left text-sm sm:table">
          <caption className="sr-only">{t.groupedHelp}</caption>
          <thead className="border-b bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                {t.origin} / {t.treatment}
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                {t.notes}
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                CBS
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                IBS
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                {t.das}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {groups.map((g, index) => {
              const role = goodsAssessmentRole(g);
              const { icon: Icon, color } = ROLE_STYLE[role];
              return (
                <tr key={index} className="align-top">
                  <th scope="row" className="px-4 py-4 text-left font-normal">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white",
                          color,
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <div>
                        <p className="font-medium">{t[role]}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {g.origin === "emitida" ? t.issued : t.received}
                        </p>
                      </div>
                    </div>
                  </th>
                  <td className="px-4 py-4 text-right tabular-nums">
                    {count(Number(g.quantity))}
                  </td>
                  {[g.cbs, g.ibs, Number(g.ibs_sn) + Number(g.cbs_sn)].map((
                    value,
                    i,
                  ) => (
                    <td
                      key={i}
                      className="whitespace-nowrap px-4 py-4 text-right tabular-nums"
                    >
                      {role === "conferir"
                        ? <span title={t.excluded}>—</span>
                        : money(Number(value))}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <ul className="divide-y sm:hidden" aria-label={t.groupedHelp}>
          {groups.map((g, index) => {
            const role = goodsAssessmentRole(g);
            const { icon: Icon, color } = ROLE_STYLE[role];
            return (
              <li key={index} className="space-y-4 p-4">
                <div className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white",
                      color,
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{t[role]}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {g.origin === "emitida" ? t.issued : t.received} ·{" "}
                      {t.notes}: {count(Number(g.quantity))}
                    </p>
                  </div>
                </div>
                {role === "conferir"
                  ? (
                    <p className="text-xs text-muted-foreground">
                      {t.excluded}
                    </p>
                  )
                  : (
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      {[["CBS", Number(g.cbs)], ["IBS", Number(g.ibs)], [
                        t.das,
                        Number(g.ibs_sn) + Number(g.cbs_sn),
                      ]].map(([label, value]) => (
                        <div
                          key={label}
                          className={cn(
                            money(Number(value)).length > 18 && "col-span-2",
                            label === t.das && "col-span-2 border-t pt-3",
                          )}
                        >
                          <dt className="text-xs text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="mt-1 font-medium tabular-nums">
                            {money(Number(value))}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="min-w-0 space-y-5 pb-24">
      <MobilePageHeader
        title={t.assessment}
        subtitle={t.subtitle}
        icon={Calculator}
        className="mb-0 flex-row items-start gap-3"
        actions={
          <Button
            variant="outline"
            aria-label={t.refresh}
            disabled={(report.isFetching || history.isFetching) ||
              !report.allowed || !issuerId ||
              invalidMonth}
            onClick={refresh}
            className="h-11 w-11 gap-2 p-0 sm:w-auto sm:px-4"
          >
            <RefreshCw
              className={cn(
                "h-4 w-4",
                (report.isFetching || history.isFetching) &&
                  "motion-safe:animate-spin",
              )}
              aria-hidden
            />
            <span className="sr-only sm:not-sr-only">{t.refresh}</span>
          </Button>
        }
      />
      <div className="flex flex-col gap-3 border-y py-3 lg:flex-row lg:items-end lg:gap-4">
        <div className="grid min-w-0 flex-1 grid-cols-1 items-end gap-3 sm:grid-cols-[200px_minmax(0,320px)]">
          <div className="min-w-0 space-y-1.5">
            <Label
              htmlFor="assessment-month"
              className="text-xs text-muted-foreground"
            >
              {t.month}
            </Label>
            <Input
              id="assessment-month"
              type="month"
              value={month}
              onChange={(e) => updateMonth(e.target.value)}
              className="h-11 w-full min-w-0 text-xs sm:text-sm"
            />
          </div>
          {isMultiEmitente && (
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="assessment-issuer"
                className="text-xs text-muted-foreground"
              >
                {t.issuer}
              </Label>
              <EmitenteSelect
                id="assessment-issuer"
                options={configs}
                value={issuerId}
                onChange={setIssuer}
                ariaLabel={t.issuer}
                disabled={configsLoading}
                className="h-11 min-h-11 [&>span]:line-clamp-none [&>span]:!flex"
              />
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-start gap-1.5">
          <span
            id="assessment-environment"
            className="text-xs font-medium text-muted-foreground"
          >
            {t.environment}
          </span>
          <LabeledSwitch
            value={environment}
            off={{ value: "homologacao", label: t.test }}
            on={{ value: "producao", label: t.production }}
            onChange={setEnvironment}
            aria-label={t.environment}
            className="min-h-11 [&>button]:text-sm"
          />
        </div>
      </div>
      {busy
        ? (
          <div className="space-y-5" role="status" aria-label={t.loading}>
            <span className="sr-only">{t.loading}</span>
            <Skeleton className="h-40 rounded-2xl sm:h-28" />
            <Skeleton className="h-11" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        )
        : !report.allowed
        ? (
          <div role="alert">
            <EmptyState
              icon={<ShieldAlert className="h-10 w-10" />}
              title={t.denied}
            />
          </div>
        )
        : !issuerId
        ? (
          <EmptyState
            icon={<Calculator className="h-10 w-10" />}
            title={t.issuerTitle}
            description={t.issuerMissing}
          />
        )
        : invalidMonth
        ? (
          <EmptyState
            icon={<Calculator className="h-10 w-10" />}
            title={t.chooseMonth}
          />
        )
        : report.isError
        ? (
          <div role="alert">
            <EmptyState
              icon={<AlertTriangle className="h-10 w-10 text-destructive" />}
              title={t.errorTitle}
              description={t.error}
              action={{
                label: t.retry,
                onClick: refresh,
              }}
            />
          </div>
        )
        : (
          <>
            <div className="overflow-hidden rounded-2xl bg-foreground text-background">
              <div className="grid grid-cols-2 gap-px bg-background/20 lg:grid-cols-4">
                {[
                  {
                    label: t.debitShort,
                    value: money(totals.debito),
                    detail: t.afterReductions,
                    target: "summary",
                  },
                  {
                    label: t.creditShort,
                    value: money(totals.creditoPotencial),
                    detail: t.creditStatus,
                    target: "summary",
                  },
                  {
                    label: t.periodNotes,
                    value: count(amounts.notes),
                    detail: t.issuedAndReceived,
                    target: "",
                  },
                  {
                    label: t.pending,
                    value: count(pending),
                    detail: pending ? t.excluded : t.noPending,
                    target: "pending",
                  },
                ].map((item) => {
                  const content = (
                    <>
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-background/75">
                        {item.label}
                      </span>
                      <span className="mt-2 block break-words text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl">
                        {item.value}
                      </span>
                      <span className="mt-1.5 block text-xs leading-snug text-background/75">
                        {item.detail}
                      </span>
                    </>
                  );
                  const tileClass = cn(
                    "flex min-w-0 flex-col items-start justify-start bg-foreground px-4 py-4 text-left sm:px-5 sm:py-5",
                    (item.value.length > 18 ||
                      (largeAmounts && item.target === "summary")) &&
                      "col-span-2 sm:col-span-1",
                  );
                  return item.target
                    ? (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setTab(item.target)}
                        className={cn(
                          tileClass,
                          "transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-background",
                        )}
                      >
                        {content}
                      </button>
                    )
                    : (
                      <div key={item.label} className={tileClass}>
                        {content}
                      </div>
                    );
                })}
              </div>
            </div>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList
                variant="underline"
                className="w-full"
                aria-label={t.sections}
              >
                {[
                  { value: "summary", label: t.summary, icon: Scale },
                  { value: "issued", label: t.issuedNotes, icon: ArrowUpRight },
                  { value: "received", label: t.receivedNotes, icon: Inbox },
                  { value: "pending", label: t.pendencies, icon: ListChecks },
                  { value: "rules", label: t.howCalculated, icon: BookOpen },
                ].map(({ value, label, icon: Icon }) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    variant="underline"
                    level="screen"
                    className="gap-2"
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {label}
                    {value === "pending" && pending > 0 && (
                      <span className="rounded-full bg-amber-700 px-1.5 py-0.5 text-[10px] leading-none text-white">
                        {count(pending)}
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="summary" className="mt-7 space-y-6">
                {pending > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("pending")}
                    className="flex w-full items-center gap-3 rounded-xl bg-muted px-4 py-3 text-left transition-colors hover:bg-muted/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-700 text-white">
                      <ListChecks className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {count(pending)} {t.pending.toLocaleLowerCase(locale)}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {t.excluded}
                      </span>
                    </span>
                    <span className="hidden text-xs font-semibold sm:block">
                      {t.viewPending}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
                  </button>
                )}
                {!report.data?.length
                  ? (
                    <EmptyState
                      icon={<FileText className="h-10 w-10" />}
                      title={t.empty}
                      description={t.emptyHelp}
                      size="compact"
                    />
                  )
                  : <GoodsAssessmentRelation amounts={amounts} />}
                <GoodsAssessmentHistory
                  history={history.months}
                  selectedMonth={month}
                  onSelectMonth={setMonth}
                  onRetry={history.refetch}
                />
              </TabsContent>
              {(["issued", "received"] as const).map((kind) => (
                <TabsContent key={kind} value={kind} className="mt-7">
                  <AssessmentSection
                    icon={kind === "issued" ? ArrowUpRight : Inbox}
                    color={kind === "issued" ? "bg-teal-600" : "bg-emerald-700"}
                    title={`${
                      kind === "issued" ? t.issuedNotes : t.receivedNotes
                    } (${count(groupCount(kind))})`}
                    description={t.groupedHelp}
                  >
                    {renderGroups(groupsFor(kind))}
                  </AssessmentSection>
                </TabsContent>
              ))}
              <TabsContent value="pending" className="mt-7">
                <AssessmentSection
                  icon={ListChecks}
                  color="bg-amber-700"
                  title={t.pendencies}
                  description={pending ? t.pendingHelp : undefined}
                >
                  {pending ? renderGroups(groupsFor("pending")) : (
                    <EmptyState
                      icon={<CheckCheck className="h-10 w-10" />}
                      title={t.noPending}
                      description={t.noPendingHelp}
                    />
                  )}
                </AssessmentSection>
              </TabsContent>
              <TabsContent value="rules" className="mt-7">
                <AssessmentSection
                  icon={BookOpen}
                  color="bg-foreground !text-background"
                  title={t.howCalculated}
                >
                  <ol className="space-y-5">
                    {[
                      [t.sourceTitle, t.sourceHelp],
                      [t.adjustmentsTitle, t.adjustmentsHelp],
                      [t.creditRule, t.creditHelp],
                      [t.scopeTitle, t.reportHelp],
                    ].map(([title, help], i) => (
                      <li key={title} className="flex gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                          {i + 1}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold">{title}</h3>
                          <p className={cn(HELP_TEXT, "mt-1")}>{help}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </AssessmentSection>
              </TabsContent>
            </Tabs>
            <p className="flex items-start gap-2 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {t.officialHelp}
            </p>
          </>
        )}
    </div>
  );
}
