import { useEffect, useMemo, useState } from 'react';
import { FileCheck2, FileText, Hash, Info, Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumericInput } from '@/components/ui/numeric-input';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/mobile/EmptyState';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useGoodsFiscalCatalogs, type NfeSeries } from '@/hooks/useGoodsFiscalCatalogs';
import { useGoodsFiscalSettings } from '@/hooks/useGoodsFiscalSettings';
import { useFiscalSettings, validateDpsNumbering } from '@/hooks/useFiscalSettings';

type NumberingTab = 'nfe' | 'nfse';
type SeriesForm = Omit<Partial<NfeSeries>, 'series'> & {
  series: string;
  lastNumberUsed: string;
  advanceLastNumberUsed: string;
};

type SeriesMutation = Partial<NfeSeries> & {
  lastNumberUsed?: number;
  advanceLastNumberUsed?: number;
};

const NO_SERIES = '__none__';

function emptySeries(): SeriesForm {
  return {
    label: '',
    series: '1',
    direction: 'saida',
    active: true,
    lastNumberUsed: '0',
    advanceLastNumberUsed: '',
  };
}

function directionLabel(direction: NfeSeries['direction']) {
  if (direction === 'entrada') return 'Entrada';
  if (direction === 'ambos') return 'Entrada e saída';
  return 'Saída';
}

/** Numeração do emitente em edição (`fiscalConfigId` null = principal). */
export function FiscalNumberingSection({ fiscalConfigId = null }: { fiscalConfigId?: string | null }) {
  const [tab, setTab] = useState<NumberingTab>('nfe');

  return (
    <div className="min-w-0 space-y-5">
      <Tabs value={tab} onValueChange={(value) => setTab(value as NumberingTab)}>
        <TabsList variant="underline" aria-label="Documentos fiscais" className="min-w-max">
          <TabsTrigger value="nfe" variant="underline">NF-e</TabsTrigger>
          <TabsTrigger value="nfse" variant="underline">NFS-e</TabsTrigger>
        </TabsList>
        <TabsContent value="nfe" className="mt-5">
          <NfeNumbering fiscalConfigId={fiscalConfigId} />
        </TabsContent>
        <TabsContent value="nfse" className="mt-5">
          <NfseNumbering fiscalConfigId={fiscalConfigId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NfeNumbering({ fiscalConfigId }: { fiscalConfigId: string | null }) {
  const catalogs = useGoodsFiscalCatalogs(fiscalConfigId);
  const fiscalSettings = useGoodsFiscalSettings(fiscalConfigId);
  const nfeSettings = fiscalSettings.settings.nfe;
  const [form, setForm] = useState<SeriesForm>(emptySeries);
  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const [deletion, setDeletion] = useState<NfeSeries | null>(null);
  const [sameSeries, setSameSeries] = useState(true);

  useEffect(() => {
    if (fiscalSettings.isLoading) return;
    const { defaultEntrySeriesId, defaultExitSeriesId } = nfeSettings;
    setSameSeries(
      (!defaultEntrySeriesId && !defaultExitSeriesId)
      || (!!defaultEntrySeriesId && defaultEntrySeriesId === defaultExitSeriesId),
    );
  }, [
    fiscalSettings.isLoading,
    nfeSettings,
  ]);

  const defaultEntryId = nfeSettings.defaultEntrySeriesId;
  const defaultExitId = nfeSettings.defaultExitSeriesId;
  const firstSeriesId = catalogs.series[0]?.id ?? '';
  const busy = catalogs.isMutating || fiscalSettings.isSaving;

  const selectedBothId = useMemo(
    () => defaultEntryId || defaultExitId || firstSeriesId,
    [defaultEntryId, defaultExitId, firstSeriesId],
  );

  const saveDefaults = async (entryId: string, exitId: string) => {
    try {
      await fiscalSettings.save({
        ...fiscalSettings.settings,
        nfe: {
          ...nfeSettings,
          defaultEntrySeriesId: entryId,
          defaultExitSeriesId: exitId,
        },
      });
      toast.success('Séries padrão atualizadas.');
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const handleSameSeriesChange = async (checked: boolean) => {
    setSameSeries(checked);
    if (checked) {
      const selected = selectedBothId;
      await saveDefaults(selected, selected);
      return;
    }

    const entryId = defaultEntryId || selectedBothId;
    const exitId = defaultExitId === entryId ? '' : defaultExitId;
    await saveDefaults(entryId, exitId);
  };

  const openNewSeries = () => {
    setForm(emptySeries());
    setSeriesModalOpen(true);
  };

  const openEditSeries = (series: NfeSeries) => {
    setForm({
      ...series,
      series: String(series.series),
      lastNumberUsed: '',
      advanceLastNumberUsed: String(Math.max(0, series.nextNumber - 1)),
    });
    setSeriesModalOpen(true);
  };

  const saveSeries = async () => {
    if (!form.label?.trim() || !Number.isInteger(Number(form.series)) || Number(form.series) < 0 || Number(form.series) > 889) {
      toast.error('Informe o nome e uma série entre 0 e 889.');
      return;
    }

    if (!form.id && (!Number.isInteger(Number(form.lastNumberUsed)) || Number(form.lastNumberUsed) < 0 || Number(form.lastNumberUsed) > 999_999_998)) {
      toast.error('Informe a última numeração utilizada entre 0 e 999.999.998.');
      return;
    }

    if (form.id) {
      const lastNumber = Number(form.advanceLastNumberUsed);
      if (!Number.isInteger(lastNumber) || lastNumber < Number(form.nextNumber) - 1 || lastNumber > 999_999_998) {
        toast.error(`A numeração só pode avançar. A próxima NF-e desta série já é a nº ${form.nextNumber}.`);
        return;
      }
    }

    try {
      const record: SeriesMutation = {
        id: form.id,
        label: form.label,
        series: Number(form.series),
        direction: form.direction,
        active: form.active,
        ...(form.id
          ? { advanceLastNumberUsed: Number(form.advanceLastNumberUsed) }
          : { lastNumberUsed: Number(form.lastNumberUsed) }),
      };
      await catalogs.upsertSeries(record);
      toast.success(form.id ? 'Série atualizada.' : 'Série adicionada.');
      setSeriesModalOpen(false);
      setForm(emptySeries());
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const deleteSeries = async () => {
    if (!deletion) return;
    try {
      await catalogs.deleteSeries(deletion.id);
      toast.success('Série excluída.');
      setDeletion(null);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  if (catalogs.isLoading || fiscalSettings.isLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  }

  if (catalogs.isError || fiscalSettings.isError) {
    return (
      <div className="rounded-xl border border-destructive/50 p-5">
        <p className="font-semibold text-destructive">Não foi possível carregar a numeração da NF-e.</p>
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => void Promise.all([catalogs.refetch(), fiscalSettings.refetch()])}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Série padrão das suas notas</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Configure qual série é usada por padrão ao emitir uma NF-e nova.</p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/50 p-3">
          <div className="space-y-0.5">
            <Label htmlFor="same-nfe-series" className="text-sm font-medium">Entrada e saída usam a mesma série</Label>
            <p className="text-xs text-muted-foreground">Deixe ligado se você usa uma única série para todas as NF-e.</p>
          </div>
          <Switch id="same-nfe-series" checked={sameSeries} disabled={busy} onCheckedChange={(checked) => void handleSameSeriesChange(checked)} />
        </div>

        {sameSeries ? (
          <SeriesSelect
            id="default-nfe-series"
            label="Série padrão"
            value={selectedBothId}
            series={catalogs.series}
            disabled={busy || catalogs.series.length === 0}
            onChange={(seriesId) => void saveDefaults(seriesId, seriesId)}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <SeriesSelect
              id="default-entry-nfe-series"
              label="Série padrão para entrada"
              value={defaultEntryId}
              series={catalogs.series}
              disabled={busy || catalogs.series.length === 0}
              onChange={(seriesId) => void saveDefaults(seriesId, defaultExitId)}
            />
            <SeriesSelect
              id="default-exit-nfe-series"
              label="Série padrão para saída"
              value={defaultExitId}
              series={catalogs.series}
              disabled={busy || catalogs.series.length === 0}
              onChange={(seriesId) => void saveDefaults(defaultEntryId, seriesId)}
            />
          </div>
        )}

        {catalogs.series.length === 0 && (
          <p className="text-xs text-muted-foreground">Adicione uma série para definir a numeração padrão da NF-e.</p>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Suas séries</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Cadastre séries usadas em outros sistemas para continuar a numeração de onde parou.</p>
        </div>

        <div className="divide-y overflow-hidden rounded-lg border bg-muted/30">
          {catalogs.series.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<Hash className="h-9 w-9" />}
              title="Nenhuma série cadastrada"
              description="Adicione a primeira série para começar."
            />
          ) : catalogs.series.map((series) => (
            <div key={series.id} className="flex items-center justify-between gap-3 bg-background/60 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{series.label || `Série ${series.series}`}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Série {series.series} · {directionLabel(series.direction)} · Última NF-e {Math.max(0, series.nextNumber - 1)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button type="button" variant="edit-ghost" size="icon" aria-label={`Editar ${series.label}`} onClick={() => openEditSeries(series)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button type="button" variant="destructive-ghost" size="icon" aria-label={`Excluir ${series.label}`} onClick={() => setDeletion(series)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" className="w-full" onClick={openNewSeries}>
          <Plus className="mr-2 h-4 w-4" />Adicionar série
        </Button>
      </section>

      <ResponsiveModal
        open={seriesModalOpen}
        onOpenChange={setSeriesModalOpen}
        title={form.id ? 'Editar série da NF-e' : 'Adicionar série da NF-e'}
        description="A numeração é reservada no servidor e nunca volta para um número anterior."
        footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setSeriesModalOpen(false)} disabled={catalogs.isMutating}>Cancelar</Button>
            <Button type="button" onClick={() => void saveSeries()} disabled={catalogs.isMutating}>
              {catalogs.isMutating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar série
            </Button>
          </div>
        )}
      >
        <div className="space-y-4 py-1">
          <div className="space-y-2">
            <Label htmlFor="series-label">Nome</Label>
            <Input id="series-label" value={form.label ?? ''} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} placeholder="Ex.: NF-e principal" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="series-number">Número da série</Label>
              <NumericInput
                id="series-number"
                disabled={!!form.id}
                value={form.series}
                onValueChange={(series) => setForm((current) => ({ ...current, series }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="series-direction">Uso da série</Label>
              <Select value={form.direction ?? 'saida'} onValueChange={(direction: NfeSeries['direction']) => setForm((current) => ({ ...current, direction }))}>
                <SelectTrigger id="series-direction"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="saida">Saída</SelectItem>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="ambos">Entrada e saída</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="series-last-number">Última NF-e emitida</Label>
            <NumericInput
              id="series-last-number"
              value={form.id ? form.advanceLastNumberUsed : form.lastNumberUsed}
              onValueChange={(value) => setForm((current) => form.id
                ? { ...current, advanceLastNumberUsed: value }
                : { ...current, lastNumberUsed: value })}
            />
            <p className="text-xs text-muted-foreground">
              A próxima emissão será a nº {(form.id ? Number(form.advanceLastNumberUsed || Math.max(0, Number(form.nextNumber) - 1)) : Number(form.lastNumberUsed || 0)) + 1}.
            </p>
          </div>
        </div>
      </ResponsiveModal>

      <AlertDialog open={!!deletion} onOpenChange={(open) => { if (!open) setDeletion(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir série da NF-e?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deletion?.label}” será removida. Se a série já tiver documentos vinculados, o servidor impedirá a exclusão para preservar o histórico fiscal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void deleteSeries()}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SeriesSelect({ id, label, value, series, disabled, onChange }: {
  id: string;
  label: string;
  value: string;
  series: NfeSeries[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value || NO_SERIES} disabled={disabled} onValueChange={(next) => onChange(next === NO_SERIES ? '' : next)}>
        <SelectTrigger id={id}><SelectValue placeholder="Selecione uma série" /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_SERIES}>Sem série padrão</SelectItem>
          {series.map((item) => <SelectItem key={item.id} value={item.id}>{item.label || `Série ${item.series}`} · série {item.series}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function NfseNumbering({ fiscalConfigId }: { fiscalConfigId: string | null }) {
  const fiscalSettings = useFiscalSettings(fiscalConfigId);
  const [series, setSeries] = useState('1');
  const [lastNumber, setLastNumber] = useState('0');

  useEffect(() => {
    if (fiscalSettings.isLoading) return;
    setSeries(fiscalSettings.settings.serie_dps || '1');
    setLastNumber(String(fiscalSettings.settings.ultimo_numero_dps));
  }, [
    fiscalSettings.isLoading,
    fiscalSettings.settings.serie_dps,
    fiscalSettings.settings.ultimo_numero_dps,
  ]);

  const parsedLastNumber = Number(lastNumber || 0);
  const nextNumber = Number.isSafeInteger(parsedLastNumber) ? parsedLastNumber + 1 : 1;
  const hasChanges = String(Number(series || 0)) !== String(Number(fiscalSettings.settings.serie_dps || '1'))
    || parsedLastNumber !== fiscalSettings.settings.ultimo_numero_dps;

  const saveNumbering = async () => {
    const values = { serieDps: series, ultimoNumeroDps: parsedLastNumber };
    const validationError = validateDpsNumbering(values, fiscalSettings.settings.ultimo_numero_dps);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      await fiscalSettings.saveDpsNumbering(values);
      toast.success('Numeração da DPS atualizada.');
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  if (fiscalSettings.isLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  }

  if (fiscalSettings.isError) {
    return (
      <div className="rounded-xl border border-destructive/50 p-5">
        <p className="font-semibold text-destructive">Não foi possível carregar a numeração da DPS.</p>
        <Button type="button" variant="outline" className="mt-4" onClick={() => void fiscalSettings.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Numeração da DPS</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Configure a série e o sequencial da Declaração de Prestação de Serviço enviada pela Dominex.
          </p>
        </div>

        <div className="rounded-lg border bg-muted/30 p-4 sm:p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="dps-series">Série da DPS</Label>
              <NumericInput
                id="dps-series"
                value={series}
                onValueChange={setSeries}
                disabled={fiscalSettings.isSaving}
                aria-describedby="dps-series-help"
              />
              <p id="dps-series-help" className="text-xs leading-relaxed text-muted-foreground">
                Para emissão por sistema próprio/API, use uma série entre 1 e 49.999.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dps-last-number">Último número da DPS utilizado</Label>
              <NumericInput
                id="dps-last-number"
                value={lastNumber}
                onValueChange={setLastNumber}
                disabled={fiscalSettings.isSaving}
                aria-describedby="dps-last-number-help"
              />
              <p id="dps-last-number-help" className="text-xs leading-relaxed text-muted-foreground">
                A próxima DPS será a nº {nextNumber.toLocaleString('pt-BR')}. O sequencial só pode avançar.
              </p>
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t pt-4">
            <Button type="button" onClick={() => void saveNumbering()} disabled={!hasChanges || fiscalSettings.isSaving}>
              {fiscalSettings.isSaving
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <Save className="mr-2 h-4 w-4" />}
              Salvar numeração
            </Button>
          </div>
        </div>
      </section>

      <section className="rounded-lg border bg-background p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">Número final da NFS-e</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              A série acima identifica a DPS, não a nota fiscal. Ao converter a DPS, a Sefin Nacional atribui automaticamente o número oficial da NFS-e.
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Se você está migrando de outro sistema, informe a última DPS já utilizada para evitar duplicidade na sequência.</p>
      </div>
    </div>
  );
}
