import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, CircleHelp, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useFiscalSettings } from '@/hooks/useFiscalSettings';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { reformaTributaria } from '@/lib/i18n/messages/app/reformaTributaria';
import { devePerguntarOpcaoDoSimples, gravacaoDaResposta, inicioSugeridoDaOpcao, type RespostaOpcaoDoSimples } from '@/lib/fiscal/simplesPerguntaOpcao';
import { formatarDiaDaOpcao, opcoesDeInicioDoRegimeRegular } from '@/lib/fiscal/simplesRegimeRegularConfig';

/** Uma pergunta por emitente principal. Fechar adia até a próxima montagem da tela. */
export function SimplesOpcaoPergunta() {
  const { settings, isLoading, isError, save, isSaving } = useFiscalSettings();
  const { locale } = useAppLocaleContext();
  const t = reformaTributaria[locale];
  const [adiado, setAdiado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [inicio, setInicio] = useState(() => inicioSugeridoDaOpcao());
  useEffect(() => { setAdiado(false); setConfirmar(false); }, [settings.id]);
  const open = !isLoading && !isError && !adiado && !!settings.id && devePerguntarOpcaoDoSimples(settings);
  const responder = async (resposta: RespostaOpcaoDoSimples) => {
    try {
      await save(gravacaoDaResposta(resposta, new Date(), inicio, settings.cativ_sn));
      setAdiado(true); setConfirmar(false); toast.success(t.saved);
    } catch { toast.error(t.error); }
  };
  const escolhas = [
    { resposta: 'nao' as const, label: t.no, help: t.noHelp, Icon: CheckCircle2, color: 'bg-emerald-600' },
    { resposta: 'sim' as const, label: t.yes, help: t.yesHelp, Icon: ArrowUpRight, color: 'bg-blue-600' },
    { resposta: 'nao_sei' as const, label: t.unsure, help: t.unsureHelp, Icon: CircleHelp, color: 'bg-amber-600' },
  ];
  return <ResponsiveModal open={open} onOpenChange={(v) => { if (!v && !isSaving) setAdiado(true); }} title={t.question} description={t.help}>
    {confirmar ? <div className="space-y-5">
      <div className="space-y-2"><label className="text-sm font-medium" htmlFor="simples-inicio">{t.start}</label><Select value={inicio} onValueChange={setInicio} disabled={isSaving}><SelectTrigger id="simples-inicio"><SelectValue /></SelectTrigger><SelectContent>{opcoesDeInicioDoRegimeRegular(new Date(), inicio).map((dia) => <SelectItem key={dia} value={dia}>{formatarDiaDaOpcao(dia)}</SelectItem>)}</SelectContent></Select></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={isSaving} onClick={() => setConfirmar(false)}>{t.back}</Button><Button disabled={isSaving} onClick={() => responder('sim')}>{isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{t.confirm}</Button></div>
    </div> : <div className="space-y-3">{escolhas.map(({ resposta, label, help, Icon, color }) => <button key={resposta} type="button" disabled={isSaving} className="flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline focus-visible:outline-2 disabled:opacity-50" onClick={() => resposta === 'sim' ? setConfirmar(true) : responder(resposta)}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white ${color}`}><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 space-y-1"><span className="block font-semibold">{label}</span>{resposta === 'nao' && <span className="inline-block rounded bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">{t.default}</span>}<span className="block text-sm text-muted-foreground">{help}</span></span>
    </button>)}</div>}
  </ResponsiveModal>;
}
