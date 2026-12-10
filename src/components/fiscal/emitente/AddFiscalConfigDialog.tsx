import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CnpjDocumentInput, type CnpjData } from '@/components/customers/CnpjDocumentInput';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { useFiscalConfigs, isFiscalConfigLimitError } from '@/hooks/useFiscalConfigs';
import { ieDaUf, resultadoDeCampos } from '@/utils/consultaIe';
import { sugerirRegime } from '@/utils/regimeSugerido';

interface AddFiscalConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (fiscalConfigId: string) => void;
  /** O banco recusou por limite: a tela abre a oferta de contratação. */
  onLimitReached: () => void;
}

interface AddressSeed {
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  telefone?: string;
  email?: string;
}

/** Cadastro de um CNPJ emitente ADICIONAL. A consulta pública preenche o que achar. */
export function AddFiscalConfigDialog({ open, onOpenChange, onCreated, onLimitReached }: AddFiscalConfigDialogProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalConfigs.addDialog;
  const tRegimes = MESSAGES[locale].app.nfse.settings.impostos.regimes;
  const { createConfig, isCreating, updateIdentity } = useFiscalConfigs();
  const [cnpj, setCnpj] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [apelido, setApelido] = useState('');
  const [regime, setRegime] = useState('simples_nacional');
  const [ie, setIe] = useState('');
  const [im, setIm] = useState('');
  const [address, setAddress] = useState<AddressSeed>({});

  const reset = () => {
    setCnpj(''); setRazaoSocial(''); setNomeFantasia(''); setApelido('');
    setRegime('simples_nacional'); setIe(''); setIm(''); setAddress({});
  };

  const handleData = (data: CnpjData) => {
    if (data.razaoSocial) setRazaoSocial((v) => v || data.razaoSocial!);
    if (data.nomeFantasia) setNomeFantasia((v) => v || data.nomeFantasia!);
    setAddress({
      cep: data.zipCode, logradouro: data.address, numero: data.addressNumber, complemento: data.complement,
      bairro: data.neighborhood, cidade: data.city, uf: data.state, telefone: data.phone, email: data.email,
    });
    const ieRes = resultadoDeCampos({
      inscricoes: data.inscricoesEstaduais,
      situacaoCadastral: data.situacaoCadastral,
      indisponivel: data.ieIndisponivel,
    });
    const achada = ieDaUf(ieRes, data.state ?? '');
    if (achada) setIe((v) => v || achada.inscricao_estadual);
    const sugestao = sugerirRegime({
      optanteSimples: data.optanteSimples,
      optanteMei: data.optanteMei,
      anoOpcaoSimples: data.anoOpcaoSimples,
      anoOpcaoMei: data.anoOpcaoMei,
      regimeEcf: data.regimeEcf,
    });
    if (sugestao) setRegime(sugestao.regime);
  };

  const submit = async () => {
    if (cnpj.replace(/\D/g, '').length !== 14) { toast.error(t.invalidCnpj); return; }
    if (!razaoSocial.trim()) { toast.error(t.missingName); return; }
    try {
      const id = await createConfig({
        cnpj, razao_social: razaoSocial, apelido, nome_fantasia: nomeFantasia,
        regime_tributario: regime, inscricao_estadual: ie, inscricao_municipal: im,
      });
      // Endereço da consulta pública: adianta o passo seguinte (Empresa).
      if (Object.values(address).some(Boolean)) {
        await updateIdentity({ id, values: { ...address } }).catch(() => undefined);
      }
      toast.success(t.success);
      reset();
      onOpenChange(false);
      onCreated(id);
    } catch (error) {
      if (isFiscalConfigLimitError(error)) {
        onOpenChange(false);
        onLimitReached();
        return;
      }
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={(next) => { if (!next && !isCreating) onOpenChange(false); }}
      title={t.title}
      description={t.description}
      lockBackdrop
      footer={(
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isCreating}>{t.cancel}</Button>
          <Button type="button" onClick={() => void submit()} disabled={isCreating}>
            {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t.submit}
          </Button>
        </div>
      )}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="add-fiscal-config-cnpj">{t.cnpj}</Label>
          <CnpjDocumentInput cnpjOnly buscarIe value={cnpj} onChange={setCnpj} onDataFound={handleData} />
          <p className="text-xs text-muted-foreground">{t.lookup}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="add-fiscal-config-razao">{t.razaoSocial}</Label>
          <Input id="add-fiscal-config-razao" value={razaoSocial} onChange={(e) => setRazaoSocial(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="add-fiscal-config-fantasia">{t.nomeFantasia}</Label>
            <Input id="add-fiscal-config-fantasia" value={nomeFantasia} onChange={(e) => setNomeFantasia(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="add-fiscal-config-apelido">{t.apelido}</Label>
            <Input id="add-fiscal-config-apelido" maxLength={40} value={apelido} onChange={(e) => setApelido(e.target.value)} />
            <p className="text-xs text-muted-foreground">{t.apelidoHint}</p>
          </div>
        </div>
        <div className="space-y-2">
          <Label>{t.regime}</Label>
          <Select value={regime} onValueChange={setRegime}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="simples_nacional">{tRegimes.simplesNacional}</SelectItem>
              <SelectItem value="lucro_presumido">{tRegimes.lucroPresumido}</SelectItem>
              <SelectItem value="lucro_real">{tRegimes.lucroReal}</SelectItem>
              <SelectItem value="mei">{tRegimes.mei}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="add-fiscal-config-ie">{t.ie}</Label>
            <Input id="add-fiscal-config-ie" value={ie} onChange={(e) => setIe(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="add-fiscal-config-im">{t.im}</Label>
            <Input id="add-fiscal-config-im" value={im} onChange={(e) => setIm(e.target.value)} />
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
}
