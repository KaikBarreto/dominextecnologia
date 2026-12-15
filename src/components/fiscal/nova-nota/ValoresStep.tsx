import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { pisCofinsExtintosNaData } from '../../../../supabase/functions/_shared/ibscbs-aliquotas';
import { reformaTributaria } from '@/lib/i18n/messages/app/reformaTributaria';
import { AlertTriangle } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { NumericInput } from '@/components/ui/numeric-input';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatMoney } from '@/lib/format';
import type { NfseValoresState, TpRetIssqn, NfseTaxResult } from './types';

interface ValoresStepProps {
  dataCompetencia?: string;
  valores: NfseValoresState;
  onChange: (patch: Partial<NfseValoresState>) => void;
  taxes: NfseTaxResult;
  errors: string[];
  /** Empresa optante do Simples Nacional (vem da configuração fiscal). */
  isSimples?: boolean;
}

/** Formata número como string PT-BR com vírgula (ex.: "1234,50"). */
function toDisplayBR(v: number): string {
  if (!v) return '';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Converte string PT-BR pra number (ex.: "1.234,50" → 1234.5). */
function fromDisplayBR(s: string): number {
  const clean = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(clean);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function ValoresStep({ valores, onChange, taxes, errors, isSimples = false, dataCompetencia }: ValoresStepProps) {
  const { locale, currency } = useAppLocaleContext();
  const s = MESSAGES[locale].app.nfse.stepper;
  const reforma = reformaTributaria[locale];
  const extintos = !!dataCompetencia && pisCofinsExtintosNaData(dataCompetencia);
  const temRetencaoAntiga = valores.valorPis > 0 || valores.valorCofins > 0;

  // ---- Buffer de texto do campo hero (valorServico) ----
  // Evita reformatar enquanto o usuário digita.
  const [valorText, setValorText] = useState(() =>
    valores.valorServico ? toDisplayBR(valores.valorServico) : '',
  );
  const editingValor = useRef(false);

  useEffect(() => {
    if (editingValor.current) {
      editingValor.current = false;
      return;
    }
    const displayed = fromDisplayBR(valorText);
    if (displayed !== valores.valorServico) {
      setValorText(valores.valorServico ? toDisplayBR(valores.valorServico) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valores.valorServico]);

  // ---- Buffers de texto para os campos de retenção federal (R$ absolutos) ----
  const [pisText, setPisText] = useState(() => (valores.valorPis ? toDisplayBR(valores.valorPis) : ''));
  const [cofinsText, setCofinsText] = useState(() => (valores.valorCofins ? toDisplayBR(valores.valorCofins) : ''));
  const [csllText, setCsllText] = useState(() => (valores.valorCsll ? toDisplayBR(valores.valorCsll) : ''));
  const [inssText, setInssText] = useState(() => (valores.valorInss ? toDisplayBR(valores.valorInss) : ''));
  const [irrfText, setIrrfText] = useState(() => (valores.valorIrrf ? toDisplayBR(valores.valorIrrf) : ''));
  const [deducoesText, setDeducoesText] = useState(() =>
    valores.deducoes ? toDisplayBR(valores.deducoes) : '',
  );
  const [descCondText, setDescCondText] = useState(() =>
    valores.descontoCondicionado ? toDisplayBR(valores.descontoCondicionado) : '',
  );
  const [descIncondText, setDescIncondText] = useState(() =>
    valores.descontoIncondicionado ? toDisplayBR(valores.descontoIncondicionado) : '',
  );
  const [aliqText, setAliqText] = useState(() => (valores.aliquotaIssqn ? String(valores.aliquotaIssqn).replace('.', ',') : ''));
  const [percSnText, setPercSnText] = useState(() =>
    valores.percentualTribSn ? String(valores.percentualTribSn).replace('.', ',') : '',
  );

  const valorError = errors.find((e) => e.includes('valor') || e.includes('value'));
  /** Erro do percentual do Simples (comparação exata: vale em qualquer idioma). */
  const percSnError = errors.find((e) => e === s.valores.percTribSn.required);
  /**
   * Rejeição E0625: empresa do Simples sem retenção de ISS não pode informar
   * alíquota. Aviso, não bloqueio — quem decide é o contador.
   */
  const avisoAliquotaE0625 = isSimples && valores.tpRetIssqn === '1';

  const tpRetOptions: { value: TpRetIssqn; label: string }[] = [
    { value: '1', label: s.valores.tpRetIssqn.op1 },
    { value: '2', label: s.valores.tpRetIssqn.op2 },
    { value: '3', label: s.valores.tpRetIssqn.op3 },
  ];

  return (
    <div className="space-y-5">
      {/* Hero: Valor do serviço */}
      <div className="space-y-2">
        <Label htmlFor="nfse-valor" className="text-base font-semibold">
          {s.valores.valorServico.label}{' '}
          <span className="text-destructive">*</span>
        </Label>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold text-muted-foreground shrink-0">R$</span>
          <NumericInput
            id="nfse-valor"
            decimal
            maxDecimals={2}
            value={valorText}
            onValueChange={(v) => {
              editingValor.current = true;
              setValorText(v);
              onChange({ valorServico: fromDisplayBR(v) });
            }}
            className="h-14 text-3xl font-bold tabular-nums px-3"
            placeholder="0,00"
          />
        </div>
        {valorError && <p className="text-sm text-destructive">{valorError}</p>}
        {!valores.valorServico && !valorError && (
          <p className="text-sm text-destructive">{s.valores.valorServico.required}</p>
        )}
      </div>

      <Separator />

      <div className="space-y-3">
        <Label className="text-base">{s.valores.ajustes.sectionTitle}</Label>
        <p className="text-[11px] text-muted-foreground -mt-1">{s.valores.ajustes.hint}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="nfse-deducoes" className="text-xs text-muted-foreground">
              {s.valores.ajustes.deducoes}
            </Label>
            <NumericInput
              id="nfse-deducoes"
              decimal
              maxDecimals={2}
              value={deducoesText}
              onValueChange={(v) => {
                setDeducoesText(v);
                onChange({ deducoes: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nfse-desc-cond" className="text-xs text-muted-foreground">
              {s.valores.ajustes.descontoCondicionado}
            </Label>
            <NumericInput
              id="nfse-desc-cond"
              decimal
              maxDecimals={2}
              value={descCondText}
              onValueChange={(v) => {
                setDescCondText(v);
                onChange({ descontoCondicionado: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nfse-desc-incond" className="text-xs text-muted-foreground">
              {s.valores.ajustes.descontoIncondicionado}
            </Label>
            <NumericInput
              id="nfse-desc-incond"
              decimal
              maxDecimals={2}
              value={descIncondText}
              onValueChange={(v) => {
                setDescIncondText(v);
                onChange({ descontoIncondicionado: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* ISS */}
      <div className="space-y-3">
        <Label className="text-base">{s.valores.iss.sectionTitle}</Label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div className="space-y-1.5">
            <Label htmlFor="nfse-aliq">
              {s.valores.iss.aliquota.label}{' '}
              <span className="text-muted-foreground font-normal text-xs">
                {s.valores.iss.aliquota.optional}
              </span>
            </Label>
            <NumericInput
              id="nfse-aliq"
              decimal
              maxDecimals={4}
              value={aliqText}
              onValueChange={(v) => {
                setAliqText(v);
                onChange({ aliquotaIssqn: fromDisplayBR(v) });
              }}
              placeholder="0,00"
            />
            {avisoAliquotaE0625 && (
              <p className="flex items-start gap-1.5 text-[11px] text-warning">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-px" />
                <span>{s.valores.iss.aliquota.avisoSimplesSemRetencao}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{s.valores.tpRetIssqn.label}</Label>
            <Select
              value={valores.tpRetIssqn}
              onValueChange={(v) => onChange({ tpRetIssqn: v as TpRetIssqn })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tpRetOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <Separator />

      {/* Retenções federais — valores absolutos em R$. */}
      <div className="space-y-3">
        <Label className="text-base">{s.valores.retencoes.sectionTitle}</Label>
        <p className="text-[11px] text-muted-foreground -mt-1">
          {s.valores.retencoes.hint}
        </p>
        {extintos && <div className="space-y-2 text-sm text-muted-foreground"><p>{reforma.extinct}</p>{temRetencaoAntiga && <><p className="text-destructive">{reforma.review}</p><Button type="button" variant="outline" onClick={() => { setPisText(''); setCofinsText(''); onChange({ valorPis: 0, valorCofins: 0 }); }}>{reforma.clear}</Button></>}</div>}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {(!extintos || temRetencaoAntiga) && <><div className="space-y-1.5">
            <Label htmlFor="nfse-pis" className="text-xs text-muted-foreground">
              {s.valores.retencoes.pis}
            </Label>
            <NumericInput
              id="nfse-pis"
              decimal
              maxDecimals={2}
              value={pisText}
              onValueChange={(v) => {
                setPisText(v);
                onChange({ valorPis: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nfse-cofins" className="text-xs text-muted-foreground">
              {s.valores.retencoes.cofins}
            </Label>
            <NumericInput
              id="nfse-cofins"
              decimal
              maxDecimals={2}
              value={cofinsText}
              onValueChange={(v) => {
                setCofinsText(v);
                onChange({ valorCofins: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
          </>}<div className="space-y-1.5">
            <Label htmlFor="nfse-csll" className="text-xs text-muted-foreground">
              {s.valores.retencoes.csll}
            </Label>
            <NumericInput
              id="nfse-csll"
              decimal
              maxDecimals={2}
              value={csllText}
              onValueChange={(v) => {
                setCsllText(v);
                onChange({ valorCsll: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nfse-inss" className="text-xs text-muted-foreground">
              {s.valores.retencoes.inss}
            </Label>
            <NumericInput
              id="nfse-inss"
              decimal
              maxDecimals={2}
              value={inssText}
              onValueChange={(v) => {
                setInssText(v);
                onChange({ valorInss: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nfse-irrf" className="text-xs text-muted-foreground">
              {s.valores.retencoes.irrf}
            </Label>
            <NumericInput
              id="nfse-irrf"
              decimal
              maxDecimals={2}
              value={irrfText}
              onValueChange={(v) => {
                setIrrfText(v);
                onChange({ valorIrrf: fromDisplayBR(v) });
              }}
              placeholder="0,00"
              className="h-9"
            />
          </div>
        </div>
      </div>

      {/* Simples Nacional (percentual total de tributos) */}
      <div className="space-y-1.5">
        <Label htmlFor="nfse-perc-sn">
          {s.valores.percTribSn.label}{' '}
          {isSimples ? (
            <span className="text-destructive">*</span>
          ) : (
            <span className="text-muted-foreground font-normal text-xs">
              {s.valores.percTribSn.optional}
            </span>
          )}
        </Label>
        <NumericInput
          id="nfse-perc-sn"
          decimal
          maxDecimals={4}
          value={percSnText}
          onValueChange={(v) => {
            setPercSnText(v);
            onChange({ percentualTribSn: fromDisplayBR(v) });
          }}
          placeholder="0,00"
          className="h-9"
        />
        {percSnError && <p className="text-sm text-destructive">{percSnError}</p>}
        <p className="text-[11px] text-muted-foreground">
          {isSimples ? s.valores.percTribSn.hintSimples : s.valores.percTribSn.hint}
        </p>
      </div>

      <Separator />

      {/* Prévia do cálculo */}
      <div className="rounded-lg border border-border/60 overflow-hidden">
        <div className="bg-muted/60 border-b border-border px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-foreground/80">
          {s.valores.previa.title.replace('{aliq}', String(valores.aliquotaIssqn || 0))}
        </div>
        <div className="divide-y divide-border/60 text-sm">
          <PreviaLinha label={s.valores.previa.valorServico} value={valores.valorServico} currency={currency} locale={locale} />
          {valores.deducoes > 0 && (
            <PreviaLinha label={s.valores.previa.deducoes} value={valores.deducoes} currency={currency} locale={locale} />
          )}
          {valores.descontoIncondicionado > 0 && (
            <PreviaLinha label={s.valores.previa.descontoIncondicionado} value={valores.descontoIncondicionado} currency={currency} locale={locale} />
          )}
          <PreviaLinha label={s.valores.previa.baseCalculo} value={taxes.baseCalculo} currency={currency} locale={locale} />
          <PreviaLinha
            label={s.valores.previa.iss.replace(
              '{tipo}',
              // '1' = não retido → ISS devido pelo prestador.
              valores.tpRetIssqn === '1'
                ? s.valores.previa.issDue
                : s.valores.previa.issRetido,
            )}
            value={taxes.issValor}
            currency={currency}
            locale={locale}
          />
          {taxes.totalRetencoesFederais > 0 && (
            <PreviaLinha
              label={s.valores.previa.retencoesFederais}
              value={taxes.totalRetencoesFederais}
              currency={currency}
              locale={locale}
            />
          )}
          <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40">
            <span className="font-bold text-foreground">{s.valores.previa.liquido}</span>
            <span className="text-base font-bold text-foreground tabular-nums">
              {formatMoney(taxes.valorLiquido, currency, locale as any)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviaLinha({
  label,
  value,
  currency,
  locale,
}: {
  label: string;
  value: number;
  currency: string;
  locale: string;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">
        {formatMoney(value, currency, locale as any)}
      </span>
    </div>
  );
}

export default ValoresStep;
