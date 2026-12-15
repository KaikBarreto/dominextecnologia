import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Building2, CheckCircle2, AlertCircle, AlertTriangle, Info, Landmark, Loader2, MapPin, RefreshCw, Shield, Wrench, ReceiptText, Hash, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { SettingsSidebarLayout, type SettingsTab } from '@/components/SettingsSidebarLayout';
import {
  useFiscalSettings,
  dataFiscalBrasil,
  emissaoNacionalObrigatoriaSimples,
  isFiscalReadyToEmit,
  normalizeRegApTribSN,
  type FiscalAmbiente,
  type FiscalSettingsEditable,
  type RegApTribSN,
} from '@/hooks/useFiscalSettings';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { useCertificateCustodyConsent } from '@/hooks/useCertificateCustodyConsent';
import { useFiscalCertificateAuditInvalidator } from '@/hooks/useFiscalCertificateAudit';
import { invokeNfse } from '@/utils/nfseEdge';
import { supabase } from '@/integrations/supabase/client';
import { type CnpjData } from '@/components/customers/CnpjDocumentInput';
import { ieDaUf, mesmaIe, resultadoDeCampos } from '@/utils/consultaIe';
import { sugerirRegime } from '@/utils/regimeSugerido';
import { cnpjMask, cepMask } from '@/utils/masks';
import { formatDate as formatDateLib } from '@/lib/format';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { FISCAL_SCREEN_PERMISSION } from '@/components/fiscal/fiscalPermissions';
import { EmpresaSection } from '@/components/fiscal/EmpresaSection';
import { CertificadoSection } from '@/components/fiscal/CertificadoSection';
import { ImpostosSection, type IeHint, type RegimeHint } from '@/components/fiscal/ImpostosSection';
import { ServicosSection } from '@/components/fiscal/ServicosSection';
import { automaticCoverageCheckKey } from '@/lib/fiscal/automaticCoverage';
import { GoodsSettingsSection } from '@/components/fiscal/GoodsSettingsSection';
import { SimplesReformaFields, type SimplesReformaForm } from '@/components/fiscal/SimplesReformaFields';
import { resolverOpcaoRegimeRegularDoSimples, resolverPercentuaisDoSimples, resolverAtividadeDoSimples } from '@/lib/fiscal/simplesRegimeRegularConfig';
import { gravacaoDaResposta } from '@/lib/fiscal/simplesPerguntaOpcao';
import { nfseIbsCbsCompleto, nfseIbsCbsPelaMetade } from '@/components/fiscal/nova-nota/types';
import { FiscalNumberingSection } from '@/components/fiscal/FiscalNumberingSection';
import { resolveAppSlug } from '@/lib/i18n/appRouteSlugs';
import { NfseIbsCbsFields } from '@/components/fiscal/nova-nota/NfseIbsCbsFields';
import { useFiscalConfigs, type FiscalConfigOption } from '@/hooks/useFiscalConfigs';
import { FiscalConfigSwitcher } from '@/components/fiscal/emitente/FiscalConfigSwitcher';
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

export { FISCAL_SCREEN_PERMISSION };

/** Seções da tela de Configurações fiscais. */
export type FiscalSettingsSection =
  | 'certificado'
  | 'empresa'
  | 'impostos'
  | 'numeracao'
  | 'cenarios'
  | 'transportadora'
  | 'servicos'
  // Aliases mantidos para deep-links antigos.
  | 'mercadorias'
  | 'ibscbs';

function normalizeSection(raw: string | null, scenariosPage: boolean): FiscalSettingsSection {
  if (scenariosPage) return 'cenarios';
  if (raw === 'mercadorias') return 'cenarios';
  if (raw === 'ibscbs') return 'impostos';
  return raw === 'certificado'
    || raw === 'empresa'
    || raw === 'impostos'
    || raw === 'numeracao'
    || raw === 'cenarios'
    || raw === 'transportadora'
    || raw === 'servicos'
    ? raw
    : 'certificado';
}

interface FiscalSettingsProps {
  embedded?: boolean;
  activeSection?: FiscalSettingsSection;
  onSectionChange?: (section: FiscalSettingsSection) => void;
}

/** Form local — strings cruas pra inputs controlados (evita o "0" preso). */
interface FiscalForm extends SimplesReformaForm {
  regime_tributario: string;
  inscricao_municipal: string;
  inscricao_estadual: string;
  municipio_ibge: string;
  fiscal_ambiente: FiscalAmbiente;
  reg_ap_trib_sn: RegApTribSN;
  percentual_trib_sn: string;
  nfse_ibscbs_ativo: boolean;
  nfse_ibscbs_cindop: string;
  nfse_ibscbs_cst: string;
  nfse_ibscbs_cclasstrib: string;
  nfse_ibscbs_indfinal: '0' | '1';
  nfse_ibscbs_inddest: '0' | '1';
  // Identidade/endereço da empresa — salvos em company_settings (espelhados
  // pra `companies` por trigger server-side).
  razao_social: string;
  cnpj: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

const EMPTY_FORM: FiscalForm = {
  regime_tributario: 'simples_nacional',
  inscricao_municipal: '',
  inscricao_estadual: '',
  municipio_ibge: '',
  // Default Produção: o cliente final emite nota de verdade. Homologação é opt-in.
  fiscal_ambiente: 'producao',
  reg_ap_trib_sn: '1',
  percentual_trib_sn: '',
  ibscbs_regime_regular_inicio: '',
  ibscbs_regime_regular_renuncia: '',
  cativ_sn: '',
  simples_cbs_percentual: '',
  simples_ibs_percentual: '',

  nfse_ibscbs_ativo: false,
  nfse_ibscbs_cindop: '',
  nfse_ibscbs_cst: '',
  nfse_ibscbs_cclasstrib: '',
  nfse_ibscbs_indfinal: '0',
  nfse_ibscbs_inddest: '0',
  razao_social: '',
  cnpj: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

/** Dias até a validade do certificado. */
function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

/**
 * Converte string PT-BR (vírgula decimal) pra number, ou `null` se vazio/inválido
 * — espelha `fromDisplayBR` do `ValoresStep` (nova nota), mas devolve `null` em
 * vez de `0` porque aqui o campo é opcional (default, não obrigatório na nota).
 */
function percentualTribSnFromDisplay(s: string): number | null {
  const clean = s.trim().replace(/\./g, '').replace(',', '.');
  const n = parseFloat(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Configurações Fiscais — tela própria (era modal até a 1.25.x).
 *
 * Múltiplas configurações fiscais: cada linha de `company_fiscal_settings` é um
 * CNPJ emitente. O alternador do topo escolhe QUAL está sendo editado
 * (`?emitente=<id>`; ausente = principal). O editor é remontado por emitente
 * (`key`), então nenhum estado de formulário, certificado ou cobertura vaza de
 * um CNPJ para outro. Trocar com alteração pendente pede confirmação.
 *
 * Para emitir: dados fiscais salvos + município no Padrão Nacional + A1 válido.
 */
export default function FiscalSettings(props: FiscalSettingsProps) {
  const { locale } = useAppLocaleContext();
  const tc = MESSAGES[locale].app.fiscalConfigs;
  const [searchParams, setSearchParams] = useSearchParams();
  const { configs, defaultConfig } = useFiscalConfigs();
  const requestedId = searchParams.get('emitente');
  const selected = (requestedId ? configs.find((c) => c.id === requestedId) : null) ?? defaultConfig;
  // Principal = caminho histórico (sem id); adicional = editado por id.
  const editingId = selected && !selected.is_default ? selected.id : null;
  const dirtyRef = useRef(false);
  const [pendingSwitch, setPendingSwitch] = useState<{ id: string; section?: FiscalSettingsSection } | null>(null);

  const applySwitch = useCallback((id: string, section?: FiscalSettingsSection) => {
    const next = new URLSearchParams(searchParams);
    const target = configs.find((c) => c.id === id);
    if (!target || target.is_default) next.delete('emitente');
    else next.set('emitente', id);
    if (section) next.set('tab', section);
    dirtyRef.current = false;
    setSearchParams(next, { replace: false });
  }, [configs, searchParams, setSearchParams]);

  const requestSwitch = useCallback((id: string, section?: FiscalSettingsSection) => {
    if (id === selected?.id && !section) return;
    if (dirtyRef.current && id !== selected?.id) {
      setPendingSwitch({ id, section });
      return;
    }
    applySwitch(id, section);
  }, [applySwitch, selected?.id]);

  const switcher = (
    <FiscalConfigSwitcher
      selectedId={selected?.id ?? null}
      onSelect={(id) => requestSwitch(id)}
      onCreated={(id) => applySwitch(id, 'empresa')}
    />
  );

  return (
    <>
      <FiscalSettingsEditor
        key={editingId ?? 'principal'}
        {...props}
        fiscalConfigId={editingId}
        emitente={editingId ? selected : null}
        onDirtyChange={(dirty) => { dirtyRef.current = dirty; }}
        switcher={switcher}
      />
      <AlertDialog open={!!pendingSwitch} onOpenChange={(open) => { if (!open) setPendingSwitch(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tc.manager.dirtyTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tc.manager.dirtyBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc.manager.dirtyStay}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingSwitch) applySwitch(pendingSwitch.id, pendingSwitch.section);
                setPendingSwitch(null);
              }}
            >
              {tc.manager.dirtyDiscard}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface FiscalSettingsEditorProps extends FiscalSettingsProps {
  /** null = configuração principal (identidade em Configurações → Empresa). */
  fiscalConfigId: string | null;
  /** Emitente adicional em edição (identidade própria). */
  emitente: FiscalConfigOption | null;
  onDirtyChange: (dirty: boolean) => void;
  switcher: ReactNode;
}

function FiscalSettingsEditor({
  embedded = false,
  activeSection,
  onSectionChange,
  fiscalConfigId,
  emitente,
  onDirtyChange,
  switcher,
}: FiscalSettingsEditorProps) {
  const isAdditional = !!fiscalConfigId;
  const { updateIdentity, updateCnpj } = useFiscalConfigs();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.nfse;
  const tc = MESSAGES[locale].app.fiscalConfigs;
  const scenariosPage = resolveAppSlug(location.pathname, locale) === 'fiscalScenarios';

  const {
    settings,
    isLoading,
    isError,
    refetch: refetchFiscal,
    save,
    isSaving,
    invalidate,
  } = useFiscalSettings(fiscalConfigId);
  const {
    settings: companySettings,
    isLoading: isLoadingCompany,
    isError: isCompanyError,
    refetch: refetchCompany,
    updateSettings,
  } = useCompanySettings();

  const [section, setSectionState] = useState<FiscalSettingsSection>(() =>
    normalizeSection(activeSection ?? searchParams.get('tab'), scenariosPage),
  );
  const [taxTab, setTaxTab] = useState<'empresa' | 'ibscbs'>(() =>
    activeSection === 'ibscbs' || searchParams.get('tab') === 'ibscbs' ? 'ibscbs' : 'empresa',
  );
  const setSection = useCallback(
    (next: FiscalSettingsSection) => {
      const normalized = normalizeSection(next, scenariosPage);
      setSectionState(normalized);
      if (next === 'ibscbs') setTaxTab('ibscbs');
      onSectionChange?.(normalized);
      if (embedded) return;
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tab', normalized);
      setSearchParams(nextParams, { replace: true });
    },
    [embedded, onSectionChange, scenariosPage, searchParams, setSearchParams],
  );

  useEffect(() => {
    const next = normalizeSection(activeSection ?? searchParams.get('tab'), scenariosPage);
    if (next !== section) setSectionState(next);
    if (activeSection === 'ibscbs') setTaxTab('ibscbs');
  }, [activeSection, scenariosPage, searchParams, section]);

  const [form, setForm] = useState<FiscalForm>(EMPTY_FORM);
  const setField = useCallback((patch: Partial<FiscalForm>) => {
    setForm((p) => ({ ...p, ...patch }));
    onDirtyChange(true);
  }, [onDirtyChange]);
  const hydrated = useRef(false);
  const companyHydrated = useRef(false);
  /** Garante que o auto-backfill do IBGE rode no máximo 1x por carregamento da tela. */
  const ibgeBackfilledRef = useRef(false);

  // Resultado da checagem de cobertura do município. Em homologação, ausência
  // de parametrização prévia é informativa: o envio da DPS fará a validação.
  // Nunca derruba o salvamento.
  const [coverageError, setCoverageError] = useState<{
    kind: 'not_covered' | 'homologation_unconfirmed' | 'error';
    message: string;
  } | null>(null);
  const [checkingCoverage, setCheckingCoverage] = useState(false);

  /**
   * Avisos da consulta de CNPJ sobre inscrição estadual e regime tributário.
   * Puramente informativos: a consulta só PREENCHE campo vazio e nunca
   * sobrescreve o que o usuário (ou o banco) já tinha. Ambos ficam visíveis na
   * seção Tributação, onde os dois campos moram.
   */
  const [ieHint, setIeHint] = useState<IeHint | null>(null);
  const [regimeHint, setRegimeHint] = useState<RegimeHint | null>(null);

  // `null` usa o valor persistido; `false` bloqueia durante/falha da consulta;
  // uma string identifica o IBGE efetivamente confirmado nesta sessão. Assim
  // uma cobertura antiga nunca continua verde depois de trocar o município.
  const [coverageConfirmedInSession, setCoverageConfirmedInSession] = useState<string | false | null>(null);
  /** Uma tentativa automática por combinação persistida de A1, município e ambiente. */
  const automaticCoverageAttemptRef = useRef<string | null>(null);


  // Certificado
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState('');
  const [certName, setCertName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  /**
   * Consentimento específico de custódia (Seção 12 dos Termos). Começa SEMPRE
   * desmarcado: aceite tácito não vale para guarda de chave privada de
   * terceiro. Ver `useCertificateCustodyConsent`.
   */
  const [consentChecked, setConsentChecked] = useState(false);
  const { recordConsent, isRecordingConsent } = useCertificateCustodyConsent();
  const refreshCertificateAudit = useFiscalCertificateAuditInvalidator();

  // Hidrata o form 1x quando os dados chegam.
  useEffect(() => {
    if (!isLoading && !hydrated.current) {
      hydrated.current = true;
      setForm((p) => ({
        ...p,
        regime_tributario: settings.regime_tributario || 'simples_nacional',
        inscricao_municipal: settings.inscricao_municipal || '',
        inscricao_estadual: settings.inscricao_estadual || '',
        municipio_ibge: settings.municipio_ibge || '',
        fiscal_ambiente: settings.fiscal_ambiente,
        reg_ap_trib_sn: normalizeRegApTribSN(settings.reg_ap_trib_sn),
        percentual_trib_sn:
          settings.percentual_trib_sn != null ? String(settings.percentual_trib_sn).replace('.', ',') : '',
        ibscbs_regime_regular_inicio: settings.ibscbs_regime_regular_inicio || '',
        ibscbs_regime_regular_renuncia: settings.ibscbs_regime_regular_renuncia || '',
        cativ_sn: settings.cativ_sn || '',
        simples_cbs_percentual: settings.simples_cbs_percentual == null ? '' : String(settings.simples_cbs_percentual).replace('.', ','),
        simples_ibs_percentual: settings.simples_ibs_percentual == null ? '' : String(settings.simples_ibs_percentual).replace('.', ','),
        nfse_ibscbs_ativo: settings.nfse_ibscbs_ativo,
        nfse_ibscbs_cindop: settings.nfse_ibscbs_cindop || '',
        nfse_ibscbs_cst: settings.nfse_ibscbs_cst || '',
        nfse_ibscbs_cclasstrib: settings.nfse_ibscbs_cclasstrib || '',
        nfse_ibscbs_indfinal: settings.nfse_ibscbs_indfinal === '1' ? '1' : '0',
        nfse_ibscbs_inddest: settings.nfse_ibscbs_inddest === '1' ? '1' : '0',
      }));
    }
  }, [isLoading, settings]);

  // Hidrata os campos de identidade/endereço 1x: principal = cadastro da
  // empresa (company_settings); adicional = colunas próprias do emitente.
  useEffect(() => {
    if (isAdditional) {
      if (!emitente || companyHydrated.current) return;
      companyHydrated.current = true;
      setForm((p) => ({
        ...p,
        razao_social: emitente.razao_social || '',
        cnpj: emitente.cnpj ? cnpjMask(emitente.cnpj) : '',
        cep: emitente.cep ? cepMask(emitente.cep) : '',
        logradouro: emitente.logradouro || '',
        numero: emitente.numero || '',
        complemento: emitente.complemento || '',
        bairro: emitente.bairro || '',
        cidade: emitente.cidade || '',
        uf: emitente.uf || '',
      }));
      return;
    }
    if (!isLoadingCompany && companySettings && !companyHydrated.current) {
      companyHydrated.current = true;
      setForm((p) => ({
        ...p,
        razao_social: companySettings.name || '',
        // Salvo só com dígitos no banco; exibe mascarado (regra do CEO).
        cnpj: companySettings.document ? cnpjMask(companySettings.document) : '',
        cep: companySettings.zip_code || '',
        logradouro: companySettings.address || '',
        numero: companySettings.address_number || '',
        complemento: companySettings.complement || '',
        bairro: companySettings.neighborhood || '',
        cidade: companySettings.city || '',
        uf: companySettings.state || '',
      }));
    }
  }, [isAdditional, emitente, isLoadingCompany, companySettings]);

  // Auto-backfill do código IBGE: quando ambas as hidratações já rodaram, o
  // IBGE ainda está vazio mas o CEP está disponível, consulta silenciosamente
  // a edge `cep-lookup` e preenche `municipio_ibge` em memória — sem toast,
  // sem auto-save.
  const backfillIbge = useCallback(async (cep: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('cep-lookup', { body: { cep } });
      if (error || !data) return;
      const ibge = data.ibge ?? data.codigo_ibge;
      const ibgeStr = ibge != null ? String(ibge).trim() : '';
      if (ibgeStr) setForm((p) => ({ ...p, municipio_ibge: ibgeStr }));
    } catch {
      // Falha silenciosa: o usuário pode resolver via StateCitySelector.
    }
  }, []);

  useEffect(() => {
    if (isLoading || isLoadingCompany) return;
    if (!hydrated.current || !companyHydrated.current) return;
    if (ibgeBackfilledRef.current) return;

    setForm((p) => {
      if (p.municipio_ibge.trim()) {
        ibgeBackfilledRef.current = true;
        return p;
      }
      const cepDigits = p.cep.replace(/\D/g, '');
      if (cepDigits.length === 8) {
        ibgeBackfilledRef.current = true;
        void backfillIbge(cepDigits);
      }
      return p;
    });
  }, [isLoading, isLoadingCompany, backfillIbge]);

  /** Optante do Simples Nacional — condiciona o campo de apuração de tributos. */
  const isSimples = form.regime_tributario === 'simples_nacional';
  const hasCertificate = !!settings.certificado_ref;
  const expiresAt = settings.certificate_expires_at
    ? new Date(settings.certificate_expires_at).getTime()
    : Number.NaN;
  const expiresDays = daysUntil(settings.certificate_expires_at);
  const expired = hasCertificate && Number.isFinite(expiresAt) && expiresAt <= Date.now();
  const expiringSoon = !expired && expiresDays != null && expiresDays <= 30;
  const certificateReady = hasCertificate && Number.isFinite(expiresAt) && expiresAt > Date.now();

  /**
   * Verifica se o município do endereço fiscal já emite NFS-e no padrão nacional.
   * É essa checagem que libera o selo "Apto a emitir". Nunca lança: qualquer
   * falha vira mensagem informativa na tela.
   */
  const runCoverageCheck = useCallback(
    async ({
      silent = false,
      certificateAlreadyPersisted = false,
    }: { silent?: boolean; certificateAlreadyPersisted?: boolean } = {}) => {
      const ibge = form.municipio_ibge.trim();
      if (!ibge) return 'skipped' as const;
      if (!certificateReady && !certificateAlreadyPersisted) {
        setSection('certificado');
        setCoverageError({ kind: 'error', message: t.settings.empresa.coverageNeedsCertificate });
        if (!silent) toast.warning(t.settings.empresa.coverageNeedsCertificate);
        return 'error' as const;
      }
      setCoverageConfirmedInSession(false);
      setCheckingCoverage(true);
      try {
        const res = await invokeNfse<{ pode_emitir?: boolean }>(
          'nfse-check-coverage',
          isAdditional ? { ibge, fiscal_config_id: fiscalConfigId } : { ibge },
        );
        if (!res.ok) {
          const actionable =
            res.unconfigured ||
            res.errorCode === 'missing_ibge' ||
            res.errorCode === 'invalid_ibge' ||
            res.errorCode === 'certificado_ausente';
          const message = (actionable ? res.message : null) ?? t.settings.empresa.coverageCheckError;
          setCoverageError({ kind: 'error', message });
          if (!silent) toast.warning(message);
          return 'error' as const;
        }
        if (res.data?.pode_emitir === true) {
          setCoverageConfirmedInSession(ibge);
          setCoverageError(null);
          if (!silent) toast.success(t.settings.empresa.coverageOkToast);
          return 'ready' as const;
        } else {
          setCoverageConfirmedInSession(false);
          const isHomologation = settings.fiscal_ambiente === 'homologacao';
          const message = isHomologation
            ? t.settings.empresa.coverageHomologationUnconfirmed
            : t.settings.empresa.coverageNotCovered;
          setCoverageError({
            kind: isHomologation ? 'homologation_unconfirmed' : 'not_covered',
            message,
          });
          if (!silent) toast.warning(message);
          return 'not_covered' as const;
        }
      } catch {
        setCoverageConfirmedInSession(false);
        setCoverageError({ kind: 'error', message: t.settings.empresa.coverageCheckError });
        if (!silent) toast.warning(t.settings.empresa.coverageCheckError);
        return 'error' as const;
      } finally {
        setCheckingCoverage(false);
        await invalidate();
      }
    },
    [form.municipio_ibge, settings.fiscal_ambiente, certificateReady, t, invalidate, setSection, isAdditional, fiscalConfigId],
  );

  // Salva tributação / ambiente (company_fiscal_settings via useFiscalSettings).
  const handleSave = async () => {
    const classificacao = { codigoIndicadorOperacao: form.nfse_ibscbs_cindop, cst: form.nfse_ibscbs_cst, classificacaoTributaria: form.nfse_ibscbs_cclasstrib };
    if (nfseIbsCbsPelaMetade(classificacao)) {
      toast.error('Complete a classificação IBS/CBS: cIndOp (6 dígitos), CST (3) e cClassTrib (6).');
      setTaxTab('ibscbs');
      setSection('impostos');
      return;
    }
    const opcao = resolverOpcaoRegimeRegularDoSimples({ simples: isSimples, inicio: form.ibscbs_regime_regular_inicio, renuncia: form.ibscbs_regime_regular_renuncia, atividade: form.cativ_sn });
    const percentuais = resolverPercentuaisDoSimples({ simples: isSimples, excessoDeSublimite: false, comOpcaoPeloRegimeRegular: !!form.ibscbs_regime_regular_inicio, cbs: form.simples_cbs_percentual, ibs: form.simples_ibs_percentual });
    if (!opcao.valido || !percentuais.valido) {
      toast.error('erro' in opcao ? opcao.erro : 'erro' in percentuais ? percentuais.erro : 'Confira os dados do Simples.');
      setTaxTab('empresa'); setSection('impostos'); return;
    }
    const mudancaOpcao = (settings.ibscbs_regime_regular_inicio || '') !== (opcao.inicio || '');
    const resposta = mudancaOpcao && isSimples
      ? gravacaoDaResposta(opcao.inicio ? 'sim' : 'nao', new Date(), opcao.inicio, opcao.atividade)
      : {};
    const payload: Partial<FiscalSettingsEditable> = {
      ...resposta,
      ibscbs_regime_regular_inicio: opcao.inicio,
      ibscbs_regime_regular_renuncia: opcao.renuncia,
      cativ_sn: resolverAtividadeDoSimples({ simples: isSimples, usaNaNota: !!opcao.inicio || percentuais.cbs !== null, atividade: form.cativ_sn }),
      simples_cbs_percentual: percentuais.cbs,
      simples_ibs_percentual: percentuais.ibs,
      regime_tributario: form.regime_tributario || null,
      inscricao_municipal: form.inscricao_municipal.trim() || null,
      inscricao_estadual: form.inscricao_estadual.trim() || null,
      municipio_ibge: form.municipio_ibge.trim() || null,
      fiscal_ambiente: form.fiscal_ambiente,
      reg_ap_trib_sn: isSimples ? form.reg_ap_trib_sn : '1',
      percentual_trib_sn: percentualTribSnFromDisplay(form.percentual_trib_sn),
      nfse_ibscbs_ativo: nfseIbsCbsCompleto(classificacao),
      nfse_ibscbs_cindop: nfseIbsCbsCompleto(classificacao) ? form.nfse_ibscbs_cindop : null,
      nfse_ibscbs_cst: nfseIbsCbsCompleto(classificacao) ? form.nfse_ibscbs_cst : null,
      nfse_ibscbs_cclasstrib: nfseIbsCbsCompleto(classificacao) ? form.nfse_ibscbs_cclasstrib : null,
      nfse_ibscbs_indfinal: form.nfse_ibscbs_indfinal,
      nfse_ibscbs_inddest: form.nfse_ibscbs_inddest,
    };
    try {
      await save(payload);
      onDirtyChange(false);
      toast.success(t.settings.impostos.toasts.saveSuccess);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.settings.impostos.toasts.saveError);
    }
  };

  /**
   * Salva os dados da EMPRESA: identidade/endereço em company_settings (espelha
   * pra `companies`, usados pelo motor fiscal) e os campos fiscais próprios
   * (IM/IE/IBGE/ambiente) em company_fiscal_settings.
   */
  const handleSaveCompany = async () => {
    const requiredMissing =
      !form.razao_social.trim() ||
      form.cnpj.replace(/\D/g, '').length !== 14 ||
      !form.inscricao_municipal.trim() ||
      form.cep.replace(/\D/g, '').length !== 8 ||
      !form.logradouro.trim() ||
      !form.cidade.trim() ||
      !form.uf.trim() ||
      !form.municipio_ibge.trim();
    if (requiredMissing) {
      toast.error(t.settings.empresa.requiredFields);
      return;
    }

    const fiscalPayload: Partial<FiscalSettingsEditable> = {
      regime_tributario: form.regime_tributario || null,
      inscricao_municipal: form.inscricao_municipal.trim() || null,
      inscricao_estadual: form.inscricao_estadual.trim() || null,
      municipio_ibge: form.municipio_ibge.trim() || null,
      fiscal_ambiente: form.fiscal_ambiente,
      reg_ap_trib_sn: isSimples ? form.reg_ap_trib_sn : '1',
    };
    try {
      if (isAdditional && fiscalConfigId) {
        // Adicional: identidade própria na linha do emitente, nunca no
        // cadastro da empresa (que é a identidade da principal).
        const cnpjDigits = form.cnpj.replace(/\D/g, '');
        if (cnpjDigits !== (emitente?.cnpj ?? '')) {
          await updateCnpj({ id: fiscalConfigId, cnpj: cnpjDigits });
        }
        await Promise.all([
          updateIdentity({
            id: fiscalConfigId,
            values: {
              razao_social: form.razao_social,
              cep: form.cep,
              logradouro: form.logradouro,
              numero: form.numero,
              complemento: form.complemento,
              bairro: form.bairro,
              cidade: form.cidade,
              uf: form.uf,
            },
          }),
          save(fiscalPayload),
        ]);
        onDirtyChange(false);
        toast.success(t.settings.certificado.toasts.saveSuccess);
        if (certificateReady) await runCoverageCheck({ silent: true });
        else setSection('certificado');
        return;
      }
      await Promise.all([
        updateSettings.mutateAsync({
          name: form.razao_social.trim(),
          document: form.cnpj.replace(/\D/g, '') || null,
          zip_code: form.cep.replace(/\D/g, '') || null,
          address: form.logradouro.trim() || null,
          address_number: form.numero.trim() || null,
          complement: form.complemento.trim() || null,
          neighborhood: form.bairro.trim() || null,
          city: form.cidade.trim() || null,
          state: form.uf || null,
        }),
        save(fiscalPayload),
      ]);

      onDirtyChange(false);
      toast.success(t.settings.certificado.toasts.saveSuccess);
      if (certificateReady) await runCoverageCheck({ silent: true });
      else setSection('certificado');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.settings.certificado.toasts.saveError);
    }
  };

  /**
   * CEP → preenche endereço + código IBGE.
   */
  const handleAddressFound = (data: {
    logradouro?: string;
    bairro?: string;
    cidade?: string;
    estado?: string;
    uf?: string;
    ibge?: string | number;
    codigo_ibge?: string | number;
  }) => {
    const ibge = data.ibge ?? data.codigo_ibge;
    setForm((p) => ({
      ...p,
      logradouro: data.logradouro || p.logradouro,
      bairro: data.bairro || p.bairro,
      cidade: data.cidade || p.cidade,
      uf: data.uf || data.estado || p.uf,
      municipio_ibge: ibge != null && String(ibge).trim() ? String(ibge).trim() : p.municipio_ibge,
    }));
  };

  /**
   * CNPJ (consulta pública) → pré-preenche razão social, endereço fiscal,
   * inscrição estadual e sugere o regime tributário. Só preenche campo VAZIO —
   * empresa já cadastrada não pode ter endereço, IE ou regime trocados por
   * baixo dos panos ao reabrir esta tela.
   *
   * IE: só a inscrição ATIVA da UF do endereço fiscal (IE de outra UF é
   * rejeição 234 na SEFAZ). Ver `src/utils/consultaIe.ts`.
   *
   * REGIME: o campo nasce com 'simples_nacional' (default do EMPTY_FORM), então
   * "vazio" aqui tem dois significados. Preenchemos direto só quando o campo
   * está literalmente vazio; quando a empresa ainda NÃO salvou regime nenhum
   * (`settings.regime_tributario` nulo) e a consulta discorda do default,
   * apenas SUGERIMOS, com a procedência e um botão. Regime já salvo não é
   * tocado nem sugerido: esse valor vai pro provedor de emissão.
   */
  const handleCnpjDataFound = useCallback(
    (data: CnpjData) => {
      let shouldBackfillIbge = false;
      let backfillZip = '';
      let nextIeHint: IeHint | null = null;
      let nextRegimeHint: RegimeHint | null = null;
      setForm((p) => {
        const next = { ...p };
        if (data.razaoSocial && !p.razao_social.trim()) next.razao_social = data.razaoSocial;
        const cepWasEmpty = !p.cep.trim();
        if (data.zipCode && cepWasEmpty) next.cep = cepMask(data.zipCode);
        if (data.address && !p.logradouro.trim()) next.logradouro = data.address;
        if (data.addressNumber && !p.numero.trim()) next.numero = data.addressNumber;
        if (data.complement && !p.complemento.trim()) next.complemento = data.complement;
        if (data.neighborhood && !p.bairro.trim()) next.bairro = data.neighborhood;
        if (data.city && !p.cidade.trim()) next.cidade = data.city;
        if (data.state && !p.uf.trim()) next.uf = data.state;
        if (data.zipCode && cepWasEmpty && !p.municipio_ibge.trim()) {
          shouldBackfillIbge = true;
          backfillZip = data.zipCode;
        }

        // ── Inscrição estadual ──────────────────────────────────────────────
        const ieRes = resultadoDeCampos({
          inscricoes: data.inscricoesEstaduais,
          situacaoCadastral: data.situacaoCadastral,
          indisponivel: data.ieIndisponivel,
        });
        // UF do form; se ainda estiver vazia, a que a consulta devolveu.
        const ufAlvo = (p.uf.trim() || data.state || '').trim();
        const achada = ieDaUf(ieRes, ufAlvo);
        const ieAtual = p.inscricao_estadual.trim();
        if (!ieAtual) {
          if (achada) {
            next.inscricao_estadual = achada.inscricao_estadual;
            nextIeHint = { kind: 'preenchida', ie: achada.inscricao_estadual, uf: achada.uf };
          } else if (ieRes.success && (ieRes.inscricoes?.length ?? 0) === 0) {
            // Afirmação de ausência (≠ falha de consulta).
            nextIeHint = { kind: 'ausente' };
          } else if (!ieRes.success) {
            nextIeHint = { kind: 'indisponivel' };
          }
        } else if (achada && !mesmaIe(ieAtual, achada.inscricao_estadual)) {
          nextIeHint = {
            kind: 'divergente',
            ie: achada.inscricao_estadual,
            uf: achada.uf,
            atual: ieAtual,
          };
        }

        // ── Regime tributário ───────────────────────────────────────────────
        const sugestao = sugerirRegime({
          optanteSimples: data.optanteSimples,
          optanteMei: data.optanteMei,
          anoOpcaoSimples: data.anoOpcaoSimples,
          anoOpcaoMei: data.anoOpcaoMei,
          regimeEcf: data.regimeEcf,
        });
        if (sugestao) {
          if (!p.regime_tributario.trim()) {
            next.regime_tributario = sugestao.regime;
            nextRegimeHint = { ...sugestao, applied: true };
          } else if (!settings.regime_tributario && sugestao.regime !== p.regime_tributario) {
            nextRegimeHint = { ...sugestao, applied: false };
          }
        }

        return next;
      });
      setIeHint(nextIeHint);
      setRegimeHint(nextRegimeHint);
      if (shouldBackfillIbge) void backfillIbge(backfillZip);
    },
    [backfillIbge, settings.regime_tributario],
  );

  /** Troca a IE pela que a consulta trouxe (ação explícita do usuário). */
  const handleUseSintegraIe = useCallback(() => {
    if (ieHint?.kind !== 'divergente') return;
    const { ie, uf } = ieHint;
    setForm((p) => ({ ...p, inscricao_estadual: ie }));
    setIeHint({ kind: 'preenchida', ie, uf });
  }, [ieHint]);

  /** Aplica o regime sugerido (ação explícita do usuário). */
  const handleUseSuggestedRegime = useCallback(() => {
    if (!regimeHint || regimeHint.applied) return;
    const { regime } = regimeHint;
    setForm((p) => ({ ...p, regime_tributario: regime }));
    setRegimeHint({ ...regimeHint, applied: true });
  }, [regimeHint]);

  const handleCertSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pfx') && !lower.endsWith('.p12')) {
      toast.error(t.settings.certificado.toasts.invalidFile);
      return;
    }
    setCertFile(file);
    if (!certName) setCertName(file.name);
  };

  const handleUploadCertificate = async () => {
    if (!certFile) {
      toast.error(t.settings.certificado.toasts.noFile);
      return;
    }
    if (!certPassword.trim()) {
      toast.error(t.settings.certificado.toasts.noPassword);
      return;
    }
    if (!consentChecked) {
      toast.error(t.settings.certificado.toasts.consentRequired);
      return;
    }
    setUploadingCert(true);
    try {
      // A ORDEM IMPORTA: a autorização é registrada ANTES de o arquivo sair
      // daqui. Se o registro falhar, abortamos o envio.
      try {
        await recordConsent();
      } catch {
        toast.error(t.settings.certificado.toasts.consentError);
        return;
      }

      const fd = new FormData();
      fd.append('file', certFile, certFile.name);
      fd.append('password', certPassword);
      fd.append('nome', certName.trim() || certFile.name);
      // Emitente adicional: o A1 é DESTE CNPJ (a edge confere o titular).
      if (isAdditional && fiscalConfigId) fd.append('fiscal_config_id', fiscalConfigId);
      const res = await invokeNfse('nfse-upload-certificate', fd);
      if (!res.ok) {
        toast.error(res.message ?? t.settings.certificado.toasts.uploadError);
        return;
      }
      toast.success(res.message ?? t.settings.certificado.toasts.uploadSuccess);
      setCertFile(null);
      setCertPassword('');
      setConsentChecked(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await invalidate();
      void refreshCertificateAudit();
      if (form.municipio_ibge.trim()) {
        setSection('empresa');
        await runCoverageCheck({ silent: true, certificateAlreadyPersisted: true });
      }
    } finally {
      setUploadingCert(false);
    }
  };

  const currentIbge = form.municipio_ibge.trim();
  const persistedIbge = settings.municipio_ibge?.trim() ?? '';
  const automaticCoverageKey = automaticCoverageCheckKey({
    certificateReady,
    certificateRef: settings.certificado_ref,
    certificateExpiresAt: settings.certificate_expires_at,
    municipalityAlreadyEnabled: settings.pode_emitir,
    currentIbge,
    persistedIbge,
    currentEnvironment: form.fiscal_ambiente,
    persistedEnvironment: settings.fiscal_ambiente,
  });

  // A1 válido + município/ambiente já salvos devem liberar a configuração sem
  // exigir clique. Falha ou ausência de cobertura continua visível e o botão
  // permanece disponível para retry manual.
  useEffect(() => {
    if (!automaticCoverageKey || checkingCoverage) return;
    if (automaticCoverageAttemptRef.current === automaticCoverageKey) return;

    automaticCoverageAttemptRef.current = automaticCoverageKey;
    void runCoverageCheck({ silent: true });
  }, [automaticCoverageKey, checkingCoverage, runCoverageCheck]);

  const municipalityReady =
    typeof coverageConfirmedInSession === 'string'
      ? coverageConfirmedInSession === currentIbge
      : coverageConfirmedInSession === false
        ? false
        : !!currentIbge && currentIbge === persistedIbge && settings.pode_emitir;
  const nationalEmissionRequiredBySimple = emissaoNacionalObrigatoriaSimples(
    form.regime_tributario,
    dataFiscalBrasil(Date.now()),
  );
  const municipalityReadyForEmission =
    form.fiscal_ambiente === 'homologacao'
    || municipalityReady
    || nationalEmissionRequiredBySimple;
  const readyToEmit = isFiscalReadyToEmit({
    ...settings,
    fiscal_ambiente: form.fiscal_ambiente,
    pode_emitir: municipalityReadyForEmission,
    regime_tributario: form.regime_tributario,
  });

  const navTabs: SettingsTab[] = [
    { value: 'certificado', label: t.settings.sections.certificado, icon: Shield, group: 'Emissão' },
    { value: 'empresa', label: t.settings.sections.empresa, icon: Building2, group: 'Emissão' },
    { value: 'impostos', label: 'Impostos', icon: Landmark, group: 'Regras fiscais' },
    { value: 'cenarios', label: 'Cenários Fiscais', icon: ReceiptText, group: 'Regras fiscais' },
    { value: 'numeracao', label: 'Numeração', icon: Hash, group: 'Documentos' },
    { value: 'transportadora', label: 'Transportadora', icon: Truck, group: 'Documentos' },
    { value: 'servicos', label: t.settings.sections.servicos, icon: Wrench, group: 'Documentos' },
  ];

  const anyLoading = isLoading || isLoadingCompany;
  const loadError = isError || isCompanyError;

  return (
    <div className={cn('space-y-4 min-w-0 w-full max-w-full overflow-x-hidden', isMobile && !embedded && 'pb-24')}>
      {!embedded && <div className="mb-1">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 -ml-2 text-muted-foreground"
          onClick={() => navigate('/notas-fiscais/nfe')}
        >
          <ArrowLeft className="h-4 w-4" />
          {t.settings.back}
        </Button>
      </div>}

      {!embedded && <MobilePageHeader
        title={t.settings.title}
        subtitle={t.settings.pageSubtitle}
        icon={Shield}
      />}

      {switcher}

      {!embedded && !anyLoading && !loadError && (
        <div className="rounded-lg border border-border p-3 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {readyToEmit ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
            )}
            <span>{readyToEmit ? t.settings.readyBadge : t.settings.incompleteBadge}</span>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <MapPin className={`h-4 w-4 shrink-0 ${municipalityReadyForEmission ? 'text-success' : 'text-warning'}`} />
              <span className="min-w-0 flex-1 text-muted-foreground">
                {municipalityReady || nationalEmissionRequiredBySimple
                  ? t.settings.empresa.statusCoverageOk
                  : form.fiscal_ambiente === 'homologacao'
                    ? t.settings.empresa.statusCoverageHomologation
                  : t.settings.empresa.statusCoveragePending}
              </span>
              {!municipalityReady && !nationalEmissionRequiredBySimple && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={checkingCoverage}
                  onClick={() => {
                    if (!certificateReady) setSection('certificado');
                    else if (form.municipio_ibge.trim()) void runCoverageCheck();
                    else setSection('empresa');
                  }}
                >
                  {checkingCoverage ? <Loader2 className="h-4 w-4 animate-spin" /> : t.settings.empresa.checkCoverageShort}
                </Button>
              )}
            </div>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <Shield className={`h-4 w-4 shrink-0 ${certificateReady ? 'text-success' : 'text-warning'}`} />
              <span className="min-w-0 flex-1 text-muted-foreground">
                {certificateReady && settings.certificate_expires_at
                  ? t.settings.certificado.certValidUntil.replace(
                      '{date}',
                      formatDateLib(settings.certificate_expires_at, locale, timezone),
                    )
                  : hasCertificate && expired
                    ? t.settings.certificado.certExpired.replace(
                        '{date}',
                        formatDateLib(settings.certificate_expires_at!, locale, timezone),
                      )
                    : hasCertificate
                      ? t.settings.certificado.certValidityUnknown
                      : t.settings.empresa.statusCertPending}
              </span>
              {!certificateReady && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setSection('certificado')}>
                  {hasCertificate ? t.settings.certificado.replaceBtn : t.settings.certificado.uploadBtn}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {anyLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <div className="rounded-lg border border-border p-6 text-center space-y-3">
          <AlertTriangle className="mx-auto h-7 w-7 text-destructive" />
          <div>
            <p className="font-semibold text-destructive">{t.settings.loadErrorTitle}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.settings.loadError}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void Promise.all([refetchFiscal(), refetchCompany()])}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            {t.settings.retryBtn}
          </Button>
        </div>
      ) : (
        <SettingsSidebarLayout
          variant="sidebar"
          mobileNativeScroll={embedded}
          tabs={navTabs}
          activeTab={section}
          onTabChange={(v) => setSection(v as FiscalSettingsSection)}
        >
          <div className="space-y-4">
            {/* Dica do passo atual — reforça a ordem empresa → certificado. */}
            {(section === 'empresa' || section === 'certificado') && (
              <Alert className="border-primary/20 bg-muted/40">
                <Info className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  {section === 'empresa' ? t.settings.steps.hintEmpresa : t.settings.steps.hintCertificado}
                </AlertDescription>
              </Alert>
            )}

            {section === 'empresa' && (
              <EmpresaSection
                t={t}
                form={form}
                onChange={setField}
                onAddressFound={handleAddressFound}
                onCnpjDataFound={handleCnpjDataFound}
                onSave={handleSaveCompany}
                saving={isSaving || updateSettings.isPending}
                checkingCoverage={checkingCoverage}
                certificateReady={certificateReady}
                onCheckCoverage={() => runCoverageCheck()}
                coverageError={coverageError}
                onGoToCertificado={() => setSection('certificado')}
                identityNote={isAdditional ? tc.identity.description : null}
              />
            )}

            {section === 'certificado' && (
              <CertificadoSection
                t={t}
                locale={locale}
                timezone={timezone}
                hasCertificate={hasCertificate}
                certificateExpiresAt={settings.certificate_expires_at}
                expired={expired}
                expiringSoon={expiringSoon}
                expiresDays={expiresDays}
                fileInputRef={fileInputRef}
                certFile={certFile}
                certName={certName}
                onCertNameChange={setCertName}
                certPassword={certPassword}
                onCertPasswordChange={setCertPassword}
                showPassword={showPassword}
                onToggleShowPassword={() => setShowPassword((s) => !s)}
                onCertSelect={handleCertSelect}
                consentChecked={consentChecked}
                onConsentChange={setConsentChecked}
                uploadingCert={uploadingCert}
                isRecordingConsent={isRecordingConsent}
                onUpload={handleUploadCertificate}
              />
            )}

            {section === 'cenarios' && (
              <GoodsSettingsSection
                environment={form.fiscal_ambiente}
                certificateReady={certificateReady}
                mode="scenarios"
                compact
              />
            )}

            {section === 'impostos' && (
              <div className="space-y-5">
                  <div className="flex gap-6 overflow-x-auto border-b" role="tablist" aria-label="Seções de impostos">
                    <button type="button" role="tab" aria-selected={taxTab === 'empresa'} onClick={() => setTaxTab('empresa')} className={cn('shrink-0 border-b-2 px-1 py-3 text-sm font-semibold transition-colors', taxTab === 'empresa' ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>Empresa</button>
                    <button type="button" role="tab" aria-selected={taxTab === 'ibscbs'} onClick={() => setTaxTab('ibscbs')} className={cn('shrink-0 border-b-2 px-1 py-3 text-sm font-semibold transition-colors', taxTab === 'ibscbs' ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>NFS-e · IBS/CBS</button>
                  </div>
                  {taxTab === 'empresa' ? (
                    <ImpostosSection
                      t={t}
                      form={form}
                      onChange={setField}
                      onSave={handleSave}
                      saving={isSaving}
                      ieHint={ieHint}
                      onUseSintegraIe={handleUseSintegraIe}
                      regimeHint={regimeHint}
                      onUseSuggestedRegime={handleUseSuggestedRegime}
                    >
                      {isSimples && <SimplesReformaFields form={form} onChange={setField} />}
                    </ImpostosSection>
                  ) : (
                    <div className="mx-auto w-full max-w-4xl space-y-8 py-2">
                      <NfseIbsCbsFields
                        value={{
                          ativo: form.nfse_ibscbs_ativo,
                          codigoIndicadorOperacao: form.nfse_ibscbs_cindop,
                          cst: form.nfse_ibscbs_cst,
                          classificacaoTributaria: form.nfse_ibscbs_cclasstrib,
                          consumidorFinal: form.nfse_ibscbs_indfinal,
                          destinatarioDiferente: form.nfse_ibscbs_inddest,
                        }}
                        onChange={(patch) => { onDirtyChange(true); setForm((prev) => ({
                          ...prev,
                          ...(patch.ativo !== undefined ? { nfse_ibscbs_ativo: patch.ativo } : {}),
                          ...(patch.codigoIndicadorOperacao !== undefined ? { nfse_ibscbs_cindop: patch.codigoIndicadorOperacao } : {}),
                          ...(patch.cst !== undefined ? { nfse_ibscbs_cst: patch.cst } : {}),
                          ...(patch.classificacaoTributaria !== undefined ? { nfse_ibscbs_cclasstrib: patch.classificacaoTributaria } : {}),
                          ...(patch.consumidorFinal !== undefined ? { nfse_ibscbs_indfinal: patch.consumidorFinal } : {}),
                          ...(patch.destinatarioDiferente !== undefined ? { nfse_ibscbs_inddest: patch.destinatarioDiferente } : {}),
                        })); }}
                      />
                      <div className="flex justify-end border-t border-border pt-5">
                        <Button type="button" onClick={handleSave} disabled={isSaving} className="min-w-40">
                          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Salvar configuração
                        </Button>
                      </div>
                    </div>
                  )}
              </div>
            )}

            {section === 'numeracao' && <FiscalNumberingSection fiscalConfigId={fiscalConfigId} />}

            {section === 'transportadora' && (
              <GoodsSettingsSection
                environment={form.fiscal_ambiente}
                certificateReady={certificateReady}
                visibleTabs={['carriers']}
                compact
              />
            )}

            {section === 'servicos' && <ServicosSection t={t} />}
          </div>
        </SettingsSidebarLayout>
      )}
    </div>
  );
}
