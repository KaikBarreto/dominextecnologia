import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { reformaTributaria } from '@/lib/i18n/messages/app/reformaTributaria';
import { LabeledSwitch } from '@/components/ui/labeled-switch';
import { Label } from '@/components/ui/label';
import { NumericInput } from '@/components/ui/numeric-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ATIVIDADES_DO_SIMPLES, formatarDiaDaOpcao, opcoesDeInicioDoRegimeRegular, opcoesDeSaidaDoRegimeRegular } from '@/lib/fiscal/simplesRegimeRegularConfig';
import { inicioSugeridoDaOpcao } from '@/lib/fiscal/simplesPerguntaOpcao';

export interface SimplesReformaForm {
  ibscbs_regime_regular_inicio: string;
  ibscbs_regime_regular_renuncia: string;
  cativ_sn: string;
  simples_cbs_percentual: string;
  simples_ibs_percentual: string;
}

export function SimplesReformaFields({ form, onChange }: { form: SimplesReformaForm; onChange: (patch: Partial<SimplesReformaForm>) => void }) {
  const { locale } = useAppLocaleContext();
  const t = reformaTributaria[locale];
  const comOpcao = !!form.ibscbs_regime_regular_inicio;
  return <section className="space-y-4 border-t pt-5" aria-labelledby="simples-reforma-title">
    <div className="space-y-1"><h3 id="simples-reforma-title" className="font-semibold">{t.title}</h3><p className="text-sm text-muted-foreground">{t.scope}</p></div>
    <div className="flex flex-col items-start gap-3">
      <Label>{t.option}</Label>
      <LabeledSwitch value={comOpcao ? 'fora' : 'dentro'} off={{ value: 'dentro', label: t.inside }} on={{ value: 'fora', label: t.outside }} aria-label={t.option}
        onChange={(v) => onChange({ ibscbs_regime_regular_inicio: v === 'fora' ? inicioSugeridoDaOpcao(new Date(Math.max(Date.now(), Date.parse('2027-01-01T12:00:00Z')))) : '', ibscbs_regime_regular_renuncia: '' })} />
      <p className="text-sm text-muted-foreground">{t.help}</p>
    </div>
    {comOpcao ? <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label>{t.start}</Label><Select value={form.ibscbs_regime_regular_inicio} onValueChange={(value) => onChange({ ibscbs_regime_regular_inicio: value, ibscbs_regime_regular_renuncia: '' })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{opcoesDeInicioDoRegimeRegular(new Date(), form.ibscbs_regime_regular_inicio).map((dia) => <SelectItem key={dia} value={dia}>{formatarDiaDaOpcao(dia)}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label>{t.end}</Label><Select value={form.ibscbs_regime_regular_renuncia || 'nenhuma'} onValueChange={(value) => onChange({ ibscbs_regime_regular_renuncia: value === 'nenhuma' ? '' : value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="nenhuma">{t.noEnd}</SelectItem>{opcoesDeSaidaDoRegimeRegular(form.ibscbs_regime_regular_inicio, new Date(), form.ibscbs_regime_regular_renuncia).map((dia) => <SelectItem key={dia} value={dia}>{formatarDiaDaOpcao(dia)}</SelectItem>)}</SelectContent></Select></div>
    </div> : <div className="grid gap-4 sm:grid-cols-2">
      {(['cbs', 'ibs'] as const).map((imposto) => { const campo = `simples_${imposto}_percentual` as const; return <div key={imposto} className="space-y-2"><Label htmlFor={campo}>{t[imposto]}</Label><NumericInput id={campo} decimal maxDecimals={4} value={form[campo]} onValueChange={(value) => onChange({ [campo]: value })} placeholder="0,0000" /></div>; })}
    </div>}
    {(comOpcao || form.simples_cbs_percentual.trim() !== '') && <div className="space-y-2"><Label>{t.activity}</Label><Select value={form.cativ_sn || '01'} onValueChange={(v) => onChange({ cativ_sn: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ATIVIDADES_DO_SIMPLES.map(({ codigo, rotulo }) => <SelectItem key={codigo} value={codigo}>{locale === 'pt-br' ? rotulo : codigo}</SelectItem>)}</SelectContent></Select></div>}
    <p className="text-xs text-muted-foreground">{t.rates}</p>
  </section>;
}
