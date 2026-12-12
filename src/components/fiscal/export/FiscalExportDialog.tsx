import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, FileText, Loader2, Package } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { LabeledSwitch } from '@/components/ui/labeled-switch';
import { DateRangeFilter, useDateRangeFilter } from '@/components/ui/DateRangeFilter';
import { ALL_EMITENTES, EmitenteSelect } from '@/components/fiscal/emitente/EmitenteSelect';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { useFiscalExport } from '@/contexts/FiscalExportContext';
import { useFiscalConfigs } from '@/hooks/useFiscalConfigs';
import { useFiscalExportPreview } from '@/hooks/useFiscalExportPreview';
import { useGoodsFiscalAccess } from '@/hooks/useGoodsFiscalAccess';
import { useUserCompany } from '@/hooks/useUserCompany';
import { MESSAGES } from '@/lib/i18n/messages';
import { todayInTz } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { countDocuments } from '@/utils/fiscalExport/normalize';
import {
  FISCAL_DOC_KINDS,
  type FiscalDocKind,
  type FiscalEnvironment,
  type FiscalExportInput,
  type FiscalKindCounts,
} from '@/utils/fiscalExport/types';

interface FiscalExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** YYYY-MM-DD pelo relógio local: `toISOString()` deslocaria o dia para UTC. */
function toIsoDate(date: Date | undefined): string {
  if (!date) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

type DurationKey = 'under30s' | 'about1min' | 'oneToTwo' | 'threeToFive' | 'fiveToTen' | 'overTen';

/**
 * Estimativa do tempo do pacote. O que pesa são as idas à rota fiscal: cada
 * arquivo de NF-e/NFC-e é liberado individualmente e o DANFSe é gerado na hora.
 */
function estimateSeconds(goodsFiles: number, nfsePdfs: number, documents: number): number {
  return 3 + goodsFiles * 0.12 + nfsePdfs * 0.9 + documents * 0.02;
}

function durationKey(seconds: number): DurationKey {
  if (seconds <= 30) return 'under30s';
  if (seconds <= 90) return 'about1min';
  if (seconds <= 150) return 'oneToTwo';
  if (seconds <= 330) return 'threeToFive';
  if (seconds <= 660) return 'fiveToTen';
  return 'overTen';
}

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Label className="text-sm font-semibold">{title}</Label>
        {aside}
      </div>
      {children}
    </section>
  );
}

function CheckOption({
  checked,
  onChange,
  label,
  hint,
  trailing,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
  trailing?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        'flex items-start gap-2.5 rounded-lg border p-2.5 transition-colors',
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-muted/50',
        checked && !disabled && 'border-foreground/40 bg-muted/40',
      )}
    >
      <Checkbox
        checked={checked && !disabled}
        disabled={disabled}
        onCheckedChange={(value) => onChange(value === true)}
        className="mt-0.5"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-snug">{label}</span>
        {hint && <span className="block text-xs leading-snug text-muted-foreground">{hint}</span>}
      </span>
      {trailing}
    </label>
  );
}

const selectedCount = (
  counts: FiscalKindCounts,
  filter: { autorizadas: boolean; canceladas: boolean; rejeitadas: boolean },
) =>
  (filter.autorizadas ? counts.autorizadas : 0) +
  (filter.canceladas ? counts.canceladas : 0) +
  (filter.rejeitadas ? counts.rejeitadas : 0);

export function FiscalExportDialog({ open, onOpenChange }: FiscalExportDialogProps) {
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalExport.dialog;
  const { companyId } = useUserCompany();
  const { configs, labelsById, isMultiEmitente } = useFiscalConfigs();
  const goodsAccess = useGoodsFiscalAccess();
  const { state: exportState, startExport } = useFiscalExport();
  const isExporting = exportState.status === 'running';

  const { preset, range, setPreset, setRange } = useDateRangeFilter('this_month');
  const [emitter, setEmitter] = useState<string>(ALL_EMITENTES);
  const [kinds, setKinds] = useState<FiscalDocKind[]>(FISCAL_DOC_KINDS);
  const [includeSaida, setIncludeSaida] = useState(true);
  const [includeEntrada, setIncludeEntrada] = useState(true);
  const [autorizadas, setAutorizadas] = useState(true);
  const [canceladas, setCanceladas] = useState(true);
  const [rejeitadas, setRejeitadas] = useState(false);
  const [environment, setEnvironment] = useState<FiscalEnvironment>('producao');
  const [includeXml, setIncludeXml] = useState(true);
  const [includeGoodsPdf, setIncludeGoodsPdf] = useState(true);
  const [includeNfsePdf, setIncludeNfsePdf] = useState(false);
  const [includeExcel, setIncludeExcel] = useState(true);
  const [includePdfSummary, setIncludePdfSummary] = useState(true);

  // Emitente removido ou de outra empresa nunca fica selecionado em silêncio.
  useEffect(() => {
    if (emitter !== ALL_EMITENTES && !configs.some((config) => config.id === emitter)) setEmitter(ALL_EMITENTES);
  }, [configs, emitter]);

  const startDate = toIsoDate(range.from);
  // Exportar nota que ainda não existe não faz sentido: "Este mês" e "Este ano"
  // terminam no futuro, então o fim é limitado a hoje no fuso da empresa.
  const endDate = useMemo(() => {
    const end = toIsoDate(range.to);
    const today = todayInTz(timezone);
    return end && end > today ? today : end;
  }, [range.to, timezone]);
  const periodValid = !!startDate && !!endDate && startDate <= endDate;

  // O que cada tipo exige: NF-e/NFC-e pedem acesso à emissão de produtos; as
  // recebidas só existem em produção.
  const kindBlocked = (kind: FiscalDocKind): string | null => {
    if ((kind === 'nfe' || kind === 'nfce') && !goodsAccess.isLoading && !goodsAccess.allowed) return t.goodsAccessDenied;
    if ((kind === 'inbound_nfe' || kind === 'inbound_nfse') && environment === 'homologacao') return t.receivedOnlyProduction;
    return null;
  };
  const activeKinds = FISCAL_DOC_KINDS.filter((kind) => kinds.includes(kind) && !kindBlocked(kind));
  const selectableKinds = FISCAL_DOC_KINDS.filter((kind) => !kindBlocked(kind));
  // `activeKinds` nasce de novo a cada render; a chave textual estabiliza os memos.
  const activeKindsKey = activeKinds.join(',');

  const input = useMemo<FiscalExportInput | null>(() => {
    if (!companyId || !periodValid) return null;
    return {
      company_id: companyId,
      fiscal_config_id: emitter === ALL_EMITENTES ? null : emitter,
      start_date: startDate,
      end_date: endDate,
      time_zone: timezone || null,
      kinds: activeKinds,
      include_saida: includeSaida,
      include_entrada: includeEntrada,
      include_autorizadas: autorizadas,
      include_canceladas: canceladas,
      include_rejeitadas: rejeitadas,
      environment,
      include_xml: includeXml,
      include_goods_pdf: includeGoodsPdf,
      include_nfse_pdf: includeNfsePdf,
      include_excel: includeExcel,
      include_pdf_summary: includePdfSummary,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    companyId, periodValid, emitter, startDate, endDate, timezone, activeKindsKey, includeSaida, includeEntrada,
    autorizadas, canceladas, rejeitadas, environment, includeXml, includeGoodsPdf, includeNfsePdf, includeExcel,
    includePdfSummary,
  ]);

  const preview = useFiscalExportPreview(input, open);
  const counts = useMemo(
    () => (input && preview.data ? countDocuments(preview.data, input) : null),
    [input, preview.data],
  );
  const statusFilter = { autorizadas, canceladas, rejeitadas };
  const totalSelected = counts ? activeKinds.reduce((sum, kind) => sum + selectedCount(counts[kind], statusFilter), 0) : 0;
  const totalPending = counts ? activeKinds.reduce((sum, kind) => sum + counts[kind].pendentes, 0) : 0;

  const kindsValid = activeKinds.length > 0;
  const operationValid = !activeKinds.includes('nfe') || includeSaida || includeEntrada;
  const statusValid = autorizadas || canceladas || rejeitadas;
  const filesValid = includeXml || includeGoodsPdf || includeNfsePdf || includeExcel || includePdfSummary;
  const filtersValid = periodValid && kindsValid && operationValid && statusValid && filesValid;
  const counting = preview.isFetching;
  const canExport = filtersValid && !!input && !!counts && !counting && !preview.isError && totalSelected > 0 && !isExporting;

  const estimate = useMemo(() => {
    if (!counts) return null;
    const fiscalFiles = (kind: FiscalDocKind) =>
      (autorizadas ? counts[kind].autorizadas : 0) + (canceladas ? counts[kind].canceladas : 0);
    const goodsKinds = activeKinds.filter((kind) => kind === 'nfe' || kind === 'nfce');
    const goodsXml = includeXml ? goodsKinds.reduce((sum, kind) => sum + fiscalFiles(kind), 0) : 0;
    const goodsPdf = includeGoodsPdf && autorizadas ? goodsKinds.reduce((sum, kind) => sum + counts[kind].autorizadas, 0) : 0;
    const nfsePdf = includeNfsePdf && autorizadas && activeKinds.includes('nfse') ? counts.nfse.autorizadas : 0;
    return estimateSeconds(goodsXml + goodsPdf, nfsePdf, totalSelected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts, activeKindsKey, autorizadas, canceladas, includeXml, includeGoodsPdf, includeNfsePdf, totalSelected]);

  const toggleKind = (kind: FiscalDocKind, value: boolean) =>
    setKinds((current) => (value ? [...new Set([...current, kind])] : current.filter((entry) => entry !== kind)));

  const handleDownload = () => {
    if (!canExport || !input) return;
    const selected = emitter === ALL_EMITENTES ? null : configs.find((config) => config.id === emitter) ?? null;
    const principal = configs.find((config) => config.is_default) ?? configs[0] ?? null;
    const identity = selected ?? principal;
    // O pipeline segue no provider global: o modal fecha e a barra acompanha.
    void startExport(input, {
      company: {
        name: identity?.razao_social?.trim() || identity?.nome_fantasia?.trim() || 'Empresa',
        cnpj: identity?.cnpj ?? null,
        emitter_label: selected ? labelsById[selected.id]?.full ?? null : null,
      },
      emitterLabels: Object.fromEntries(Object.entries(labelsById).map(([id, label]) => [id, label.short])),
      multiEmitter: isMultiEmitente,
    });
    onOpenChange(false);
  };

  // Resumo no rodapé: fica visível o tempo todo, sem depender da rolagem dos filtros.
  const summary = !filtersValid ? (
    <p className="text-muted-foreground">{t.preview.adjust}</p>
  ) : preview.isError ? (
    <div className="flex flex-wrap items-center gap-2">
      <p className="flex items-center gap-1.5 text-destructive">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {t.preview.error}
      </p>
      <Button variant="outline" size="sm" className="h-7" onClick={() => void preview.refetch()}>
        {t.preview.retry}
      </Button>
    </div>
  ) : counting || !counts ? (
    <p className="flex items-center gap-2 text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {t.preview.counting}
    </p>
  ) : totalSelected === 0 ? (
    <p className="text-muted-foreground">{t.preview.none}</p>
  ) : (
    <>
      <p className="flex items-center gap-2 font-semibold">
        <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
        {t.preview.total.replace('{count}', String(totalSelected))}
      </p>
      {estimate != null && (
        <p className="text-xs text-muted-foreground">
          {t.preview.estimate.replace('{time}', t.durations[durationKey(estimate)])}
        </p>
      )}
      {totalPending > 0 && (
        <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {t.preview.pending.replace('{count}', String(totalPending))}
        </p>
      )}
      {estimate != null && estimate > 60 && <p className="text-xs leading-snug text-muted-foreground">{t.preview.keepTabOpen}</p>}
    </>
  );

  const footer = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5 text-sm" aria-live="polite">
        {summary}
      </div>
      <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row">
        <Button
          variant="outline"
          onClick={() => onOpenChange(false)}
          className="hover:border-red-600 hover:bg-red-600 hover:text-white"
        >
          {isExporting ? t.close : t.cancel}
        </Button>
        <Button onClick={handleDownload} disabled={!canExport} className="gap-2">
          {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
          {isExporting ? t.running : t.download}
        </Button>
      </div>
    </div>
  );

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={t.title}
      description={t.description}
      className="sm:max-w-2xl"
      footer={footer}
    >
      <div className="space-y-5">
        <div className={cn('grid gap-4', isMultiEmitente && 'sm:grid-cols-2')}>
          {isMultiEmitente && (
            <Section title={t.emitter}>
              <EmitenteSelect
                variant="filter"
                options={configs}
                includeInactive
                value={emitter}
                onChange={setEmitter}
                className="h-10 w-full sm:w-full [&>span]:!flex"
                ariaLabel={t.emitter}
              />
              <p className="text-xs text-muted-foreground">{t.emitterHint}</p>
            </Section>
          )}
          <Section title={t.period}>
            <DateRangeFilter value={range} preset={preset} onPresetChange={setPreset} onRangeChange={setRange} />
            {!periodValid && <p className="text-xs text-destructive">{t.periodRequired}</p>}
          </Section>
        </div>

        <Section
          title={t.documents}
          aside={
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setKinds(FISCAL_DOC_KINDS)}>
                {t.selectAll}
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setKinds([])}>
                {t.clearAll}
              </Button>
            </div>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {FISCAL_DOC_KINDS.map((kind) => {
              const blocked = kindBlocked(kind);
              const active = activeKinds.includes(kind);
              return (
                <CheckOption
                  key={kind}
                  checked={kinds.includes(kind)}
                  disabled={!!blocked}
                  onChange={(value) => toggleKind(kind, value)}
                  label={t.kinds[kind]}
                  hint={blocked ?? t.kindHints[kind]}
                  trailing={
                    active && counts && !counting ? (
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {selectedCount(counts[kind], statusFilter)}
                      </span>
                    ) : null
                  }
                />
              );
            })}
          </div>
          {!kindsValid && selectableKinds.length > 0 && <p className="text-xs text-destructive">{t.documentsRequired}</p>}
        </Section>

        <Section title={t.status}>
          <div className="grid gap-2 sm:grid-cols-3">
            <CheckOption checked={autorizadas} onChange={setAutorizadas} label={t.autorizadas} />
            <CheckOption checked={canceladas} onChange={setCanceladas} label={t.canceladas} />
            <CheckOption checked={rejeitadas} onChange={setRejeitadas} label={t.rejeitadas} />
          </div>
          {!statusValid && <p className="text-xs text-destructive">{t.statusRequired}</p>}
        </Section>

        <div className="grid gap-4 sm:grid-cols-2">
          <Section title={t.operation}>
            <div className="grid grid-cols-2 gap-2">
              <CheckOption checked={includeSaida} onChange={setIncludeSaida} label={t.saida} disabled={!activeKinds.includes('nfe')} />
              <CheckOption checked={includeEntrada} onChange={setIncludeEntrada} label={t.entrada} disabled={!activeKinds.includes('nfe')} />
            </div>
            {!operationValid && <p className="text-xs text-destructive">{t.operationRequired}</p>}
          </Section>
          <Section title={t.environment}>
            <div className="flex min-h-[42px] items-center">
              <LabeledSwitch<FiscalEnvironment>
                value={environment}
                onChange={setEnvironment}
                off={{ value: 'producao', label: t.producao }}
                on={{ value: 'homologacao', label: t.homologacao }}
                aria-label={t.environment}
              />
            </div>
            {environment === 'homologacao' && (
              <p className="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t.homologacaoHint}
              </p>
            )}
          </Section>
        </div>

        <Section title={t.files}>
          <div className="grid gap-2 sm:grid-cols-2">
            <CheckOption checked={includeXml} onChange={setIncludeXml} label={t.xml} hint={t.xmlHint} />
            <CheckOption checked={includeGoodsPdf} onChange={setIncludeGoodsPdf} label={t.goodsPdf} hint={t.goodsPdfHint} />
            <CheckOption checked={includeNfsePdf} onChange={setIncludeNfsePdf} label={t.nfsePdf} hint={t.nfsePdfHint} />
            <CheckOption checked={includeExcel} onChange={setIncludeExcel} label={t.excel} hint={t.excelHint} />
            <CheckOption checked={includePdfSummary} onChange={setIncludePdfSummary} label={t.pdfSummary} hint={t.pdfSummaryHint} />
          </div>
          {!filesValid && <p className="text-xs text-destructive">{t.filesRequired}</p>}
        </Section>
      </div>
    </ResponsiveModal>
  );
}
