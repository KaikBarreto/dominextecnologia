import { getAcquisitionAttribution } from "@/lib/acquisitionAttribution";
import { BusinessCoreSelect } from '@/components/company/BusinessCoreSelect';
import { parseBusinessCore, registrationOfferSearchParams, type BusinessCore } from '@/lib/businessCore';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import * as LucideIcons from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeft, ArrowRight, Loader2, Check,
  Phone, Mail, Building2, User, Lock,
  MapPin, ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { phoneMask, cepMask } from '@/utils/masks';
import { cn } from '@/lib/utils';
import { captureUtmParams, resolveCompanyOriginKey, type OriginUtmKey } from '@/lib/whatsapp';
import { trackSignupConversion } from '@/lib/gtag';
import { trackMetaCompleteRegistration } from '@/lib/metaPixel';
import { useSignupSalespersonReservation } from '@/hooks/useSignupSalespersonReservation';
import { SignupWhatsAppFloatingButton } from '@/components/registration/SignupWhatsAppFloatingButton';
import logoWhite from '@/assets/logo-horizontal-verde.png';
import DarkVeil from '@/components/ui/DarkVeil';
import { SystemFooter } from '@/components/layout/SystemFooter';
import { PasswordInput } from '@/components/PasswordInput';
import { PasswordStrengthIndicator, isPasswordStrong } from '@/components/PasswordStrengthIndicator';
import { StepTransition } from '@/components/ui/step-transition';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { getSelectableSegments } from '@/utils/companySegments';
import { ORIGIN_OPTIONS } from '@/utils/companyOrigins';
import { resolveAffiliateOriginName } from '@/utils/companyOriginCatalog';
import { SelectableCardGrid, type SelectableCardOption } from '@/components/registration/SelectableCardGrid';
import { useLocale } from '@/lib/i18n';
import { localizeInternal } from '@/lib/i18n/localizeInternal';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import { detectRegionalFromMachine } from '@/lib/i18n/regionalDefaults';
import {
  DEFAULT_COUNTRY_CODE,
  getCountryDef,
  getCountryOptions,
  type CountryCode,
} from '@/lib/i18n/countries';
import { TermsOfServiceModal } from '@/components/TermsOfServiceModal';
import { TERMS_VERSION } from '@/data/termsOfUse';
import { isValidBrazilianPhone } from '@/lib/phone-validation';

interface RegistrationFormData {
  company_name: string;
  contact_name: string;
  company_email: string;
  company_phone: string;
  company_cnpj?: string;
  password: string;
  confirm_password: string;
}

// Ordem das etapas: Dados (1) → Segmento (2) → Origem (3) → Acesso (4) → Sucesso.
// Os rótulos vêm de `messages.registration.steps` (i18n) dentro do componente.

interface AddressData {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  codigo_ibge: string;
}

const EMPTY_ADDRESS: AddressData = {
  cep: '', logradouro: '', numero: '', complemento: '',
  bairro: '', cidade: '', uf: '', codigo_ibge: '',
};

// Regex de e-mail — mesma do validador do react-hook-form abaixo.
const EMAIL_REGEX = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

/** Brasil mantém a validação estrita atual; demais países seguem o limite E.164. */
function isValidCompanyPhone(value: string, countryCode: CountryCode): boolean {
  if (countryCode === 'BR') return isValidBrazilianPhone(value);
  const digits = value.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

// ── Catálogo de origens da etapa Origem ───────────────────────────────────────
//
// Fonte de verdade: RPC pública `get_signup_origins()` (tabela `company_origins`).
// `icon` chega como STRING (nome lucide, ex. "Globe") — resolvida aqui pro
// componente real. `utm_key` é a chave canônica usada pra atribuição automática
// por UTM (ver `resolveCompanyOriginKey()` em `@/lib/whatsapp`); o NOME exibido/
// gravado em `companies.origin` é sempre resolvido em runtime contra este
// catálogo, nunca hardcoded — se a origem for renomeada no painel, o cadastro
// acompanha sem precisar de deploy.
//
// Gotcha do gerador de types: o `Returns` da RPC em
// `src/integrations/supabase/types.ts` (NÃO EDITAR — é regenerado) marca
// `utm_key`/`show_in_signup` como não-nulos, mas `utm_key` É nulo pra
// Indicação/Feira/Evento. Por isso o tipo da linha é declarado à mão aqui.
interface SignupOriginRpcRow {
  name: string;
  icon: string;
  color: string;
  description: string | null;
  show_in_signup: boolean;
  utm_key: string | null;
}

interface ResolvedSignupOrigin {
  name: string;
  icon: LucideIcon;
  color: string;
  description: string | null;
  show_in_signup: boolean;
  /**
   * `string`, não `OriginUtmKey`: o catálogo também guarda chaves de canais
   * MANUAIS (ex.: `'affiliate'`, Programa de Afiliados) que `OriginUtmKey`
   * nunca inclui — essa união é só o conjunto que `resolveCompanyOriginKey()`
   * consegue INFERIR de UTM de tráfego orgânico/pago. Usar `OriginUtmKey`
   * aqui rejeitaria `'affiliate'` em tempo de compilação.
   */
  utm_key: string | null;
}

/** Ícone lucide por nome. Cai no `Globe` se o nome vindo do banco não existir mais. */
function iconFromName(name: string | null | undefined): LucideIcon {
  const icons = LucideIcons as unknown as Record<string, LucideIcon>;
  return (name && icons[name]) || LucideIcons.Globe;
}

// Fallback offline (RPC falhou/demorou/veio vazia) — espelha ORIGIN_OPTIONS
// (src/utils/companyOrigins.ts), que por sua vez espelha o catálogo real.
const FALLBACK_SIGNUP_ORIGINS: ResolvedSignupOrigin[] = ORIGIN_OPTIONS.map((o) => ({
  name: o.value,
  icon: o.icon as unknown as LucideIcon,
  color: o.color,
  description: o.description ?? null,
  show_in_signup: o.showInSignup ?? true,
  utm_key: o.utmKey ?? null,
}));

export default function Registration() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  // i18n do SITE PÚBLICO. `locale` também vai no body da edge self-register
  // (que devolve a mensagem de erro no idioma). `t` = grupo de strings do cadastro.
  const { locale, messages } = useLocale();
  const t = messages.registration;
  const [countryCode, setCountryCode] = useState<CountryCode>(() => {
    try {
      return detectRegionalFromMachine().countryCode;
    } catch {
      return DEFAULT_COUNTRY_CODE;
    }
  });
  const countryOptions = useMemo(() => getCountryOptions(locale), [locale]);
  const offerToken = searchParams.get('oferta');
  const hasOfferParam=searchParams.has('oferta');
  const coreHint = parseBusinessCore(searchParams.get('nucleo'));
  const {data:coreOffer,isLoading:coreOfferLoading,error:coreOfferError} = useQuery({
    queryKey:['public-registration-core-offer',offerToken],enabled:hasOfferParam,retry:false,
    queryFn:async()=>{
      const {data,error}=await supabase.rpc('get_public_registration_core_offer_v1',{p_token:offerToken!});
      if(error||!data) throw new Error('Este link não está mais disponível. Peça um novo link.');
      return data as {business_core:string;configuration:Record<string,unknown>};
    },
  });
  const registrationParams = useMemo(()=>registrationOfferSearchParams(searchParams,coreOffer),[searchParams,coreOffer]);
  const coreFromLink = parseBusinessCore(coreOffer?.business_core) ?? coreHint;
  const [businessCore,setBusinessCore] = useState<BusinessCore|null>(coreHint);
  const [step, setStep] = useState(coreHint ? 1 : 0);
  useEffect(()=>{
    if(coreFromLink){setBusinessCore(coreFromLink);setStep(current=>current===0?1:current);}
  },[coreFromLink]);
  const [selectedOrigin, setSelectedOrigin] = useState('');
  const [utmOriginKey, setUtmOriginKey] = useState<OriginUtmKey | null>(() => resolveCompanyOriginKey());
  // Segmento de atuação — obrigatório no cadastro da empresa. Só a Dominex
  // (painel admin) pode alterar depois; o tenant não edita nas Configurações.
  const [companySegment, setCompanySegment] = useState('');
  // Erro de e-mail já em uso — exibido inline abaixo do input na etapa Dados.
  const [emailError, setEmailError] = useState('');
  // Checagem em tempo real de e-mail já cadastrado (RPC anon-safe).
  const [emailChecking, setEmailChecking] = useState(false);
  // Trava o avanço da etapa Dados quando o e-mail está confirmado como em uso.
  const [emailTaken, setEmailTaken] = useState(false);
  const emailCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emailCheckSeq = useRef(0);
  // Modal de LEITURA dos Termos de Uso (readOnly), aberto pelo link do aviso de
  // aceite na etapa Acesso. O aceite em si é registrado no backend no momento do
  // cadastro (envia `terms_version`); este modal é só pra quem quer LER antes.
  const [showTermsModal, setShowTermsModal] = useState(false);
  // Endereço estruturado — OPCIONAL, accordion fechado por padrão na etapa Dados.
  const [addressOpen, setAddressOpen] = useState(false);
  const [addressData, setAddressData] = useState<AddressData>(EMPTY_ADDRESS);
  const [cepLoading, setCepLoading] = useState(false);

  // Autofill por CEP via ViaCEP. Opcional: erro não bloqueia nada, só não preenche.
  const handleCepLookup = async (rawCep: string) => {
    if (countryCode !== 'BR') return;
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!res.ok) throw new Error('cep');
      const data = await res.json();
      if (data?.erro) {
        toast({ variant: 'destructive', title: t.toastCepNotFound, description: t.toastCepNotFoundDesc });
        return;
      }
      setAddressData((prev) => ({
        ...prev,
        logradouro: data.logradouro || prev.logradouro,
        bairro: data.bairro || prev.bairro,
        cidade: data.localidade || prev.cidade,
        uf: data.uf || prev.uf,
        codigo_ibge: data.ibge || prev.codigo_ibge,
      }));
    } catch {
      toast({ variant: 'destructive', title: t.toastCepError, description: t.toastCepErrorDesc });
    } finally {
      setCepLoading(false);
    }
  };

  // Checa na RPC anon-safe se o e-mail já está cadastrado. Só roda com formato
  // válido. Falha de rede é silenciosa (não bloqueia o fluxo). Usa um seq pra
  // descartar respostas fora de ordem (debounce + blur podem se sobrepor).
  // Retorna `true` quando o e-mail está EM USO (pra trava síncrona no submit).
  const checkEmailAvailable = async (rawEmail: string): Promise<boolean> => {
    const email = (rawEmail || '').trim();
    if (!email || !EMAIL_REGEX.test(email)) {
      setEmailChecking(false);
      setEmailTaken(false);
      return false;
    }
    const seq = ++emailCheckSeq.current;
    setEmailChecking(true);
    try {
      const { data, error } = await supabase.rpc('check_email_available', { _email: email });
      if (seq !== emailCheckSeq.current) return false; // resposta obsoleta
      if (error) { setEmailTaken(false); return false; } // rede/RPC falhou → não trava
      if (data === false) {
        setEmailTaken(true);
        setEmailError(t.emailTaken);
        return true;
      }
      setEmailTaken(false);
      setEmailError('');
      return false;
    } catch {
      if (seq === emailCheckSeq.current) setEmailTaken(false);
      return false;
    } finally {
      if (seq === emailCheckSeq.current) setEmailChecking(false);
    }
  };

  // Captura utm_* cedo — cobre anúncio que aponta direto pro /cadastro e
  // persiste em sessionStorage antes de qualquer navegação interna.
  useEffect(() => {
    captureUtmParams(window.location.search);
    // Referral de IA sem UTM é inferido durante a captura; recalcula a chave
    // para o primeiro render de quem entrou diretamente em /cadastro.
    setUtmOriginKey(resolveCompanyOriginKey());
  }, []);

  // Catálogo de origens — RPC pública (fonte: `company_origins`), com fallback
  // estático se falhar/demorar/vier vazia. Disparado aqui no mount (não só
  // quando o step chega em 3) pra já estar resolvido quando a pessoa passar
  // pelas etapas Dados/Segmento — evita flash de loading na etapa Origem.
  const { data: originCatalog = FALLBACK_SIGNUP_ORIGINS, isLoading: originCatalogLoading } = useQuery({
    queryKey: ['signup-origins'],
    queryFn: async (): Promise<ResolvedSignupOrigin[]> => {
      const { data, error } = await supabase.rpc('get_signup_origins');
      if (error) throw error;
      const rows = (data || []) as SignupOriginRpcRow[];
      if (!rows.length) return FALLBACK_SIGNUP_ORIGINS;
      return rows.map((r) => ({
        name: r.name,
        icon: iconFromName(r.icon),
        color: r.color,
        description: r.description,
        show_in_signup: r.show_in_signup,
        utm_key: r.utm_key ?? null,
      }));
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  // Só as origens com show_in_signup=true viram CARD na etapa Origem (ordem já
  // vem certa da RPC: sort_order, name — não reordenar). "Tráfego Pago" fica de
  // fora de propósito: existe no catálogo só pra resolução de UTM, nunca é
  // "escolha" clicável da pessoa.
  const signupOriginCards = originCatalog.filter((o) => o.show_in_signup);
  // Cards da etapa Origem — nome do catálogo é o próprio valor gravado em
  // `origin` (nunca um rótulo inventado no client).
  const originCardOptions: SelectableCardOption[] = signupOriginCards.map((o) => ({
    value: o.name,
    label: o.name,
    color: o.color,
    icon: o.icon,
    description: o.description ?? undefined,
  }));

  // Origem do lead — prioridade:
  // 1. `origem` explícita da URL que NÃO seja o genérico 'Site' (links de venda/indicação);
  // 2. UTM capturada → chave canônica (resolveCompanyOriginKey) casada contra o
  //    `utm_key` do catálogo carregado → NOME real da origem (ex.: utm_source=chatgpt.com
  //    vira 'ai' vira "ChatGPT/IAs"; utm_medium=cpc vira 'paid' vira "Tráfego Pago");
  // 3. `origem=Site` genérico das CTAs da LP, mas SÓ quando vem acompanhado de
  //    outro sinal (ver genericSiteOriginOnly abaixo).
  // Origem vinda da URL: truthy SÓ quando há param/UTM real. Sem isso é null
  // → a etapa Origem APARECE no cadastro normal (`/cadastro` puro).
  const explicitOrigin = registrationParams.get('origem');
  // Segmento vindo de uma página de nicho do site (?segmento=cftv, etc.).
  // Só é aceito se for um segmento SELECIONÁVEL (os 9 do site + 'outro'); valores
  // inválidos/legados são ignorados. Pré-seleciona o card na etapa Segmento sem
  // auto-avançar — a pessoa confirma no Continuar.
  const segmentFromUrl = registrationParams.get('segmento');
  const refCode = registrationParams.get('ref'); // referral_code de indicação
  // Afiliado (Programa de Afiliados): slug OU uuid, propagado pelo "Gerar Link"
  // do painel master (GenerateLinkModal). A origem é TRAVADA na de afiliado —
  // prioridade sobre qualquer `?origem=` manual, mesma régua de prioridade do
  // link (ver handleGenerateLink lá). affiliate_id vai cru no body do
  // self-register, que resolve slug/uuid e grava companies.affiliate_id.
  const affiliateParam = registrationParams.get('afiliado');
  const utmOriginName = utmOriginKey
    ? originCatalog.find((o) => o.utm_key === utmOriginKey)?.name ?? null
    : null;
  // Nome canônico da origem "Afiliado" — resolvido pelo `utm_key` estável, nunca
  // por nome hardcoded (o CEO pode renomear a origem no painel).
  // `get_signup_origins()` devolve `show_in_signup = true` OR `utm_key IS NOT NULL`
  // (ver 20261004120300_company_origins_utm_key_e_revoke_anon.sql), e a linha de
  // afiliado tem `utm_key = 'affiliate'` — então ela CHEGA aqui e a resolução por
  // chave funciona, mesmo com `show_in_signup = false` (que só a impede de virar
  // card clicável na etapa Origem, ver `signupOriginCards` acima).
  // O fallback literal "Afiliado" segue existindo pro caso de a RPC falhar e o
  // catálogo cair no `FALLBACK_SIGNUP_ORIGINS` estático.
  // De todo modo, o valor que VAI PRO BANCO é decidido no servidor: a edge
  // self-register (service role, vê as 12 origens) sobrescreve a origem quando o
  // affiliate_id resolve. O nome aqui é UX — rótulo do passo pulado.
  const affiliateOriginName = affiliateParam ? resolveAffiliateOriginName(originCatalog) : null;
  // `?origem=Site` é o rótulo GENÉRICO das CTAs da landing: diz apenas "veio do
  // site", não existe no catálogo de origens e por isso nunca deveria ir pro
  // banco. Quando ele é o ÚNICO sinal de origem (sem UTM, sem `ref`, sem
  // `vendedor`), tratamos como se a URL não trouxesse origem: a etapa Origem
  // APARECE e a pessoa escolhe. Antes o 'Site' pulava a pergunta e era gravado,
  // o que jogava a atribuição fora e sujava o relatório do painel master.
  // `?origem=Site` ACOMPANHADO de UTM/`ref`/`vendedor` continua no caminho de
  // antes: o sinal bom é o outro parâmetro, e ele manda.
  // Lê `vendedor` direto do searchParams porque `referrer` só é declarado abaixo.
  const genericSiteOriginOnly =
    explicitOrigin === 'Site' && !utmOriginName && !refCode && !registrationParams.get('vendedor');
  const originFromUrl = affiliateOriginName
    ? affiliateOriginName
    : genericSiteOriginOnly
    ? null
    : ((explicitOrigin && explicitOrigin !== 'Site' ? explicitOrigin : null) ??
      utmOriginName ??
      (explicitOrigin || null));
  // Quando a origem da URL corresponde a uma OPÇÃO do catálogo (ex.: ?origem=Indicação),
  // a etapa Origem NÃO é pulada: ela aparece com o card já PRÉ-SELECIONADO e a pessoa
  // confirma no Continuar (mesma UX da pré-seleção de Segmento). Para origens que não
  // são opção do catálogo (UTM mapeada, string livre, etc.) mantém-se o pulo histórico.
  const originIsCatalogOption = !!originFromUrl && signupOriginCards.some((o) => o.name === originFromUrl);
  // Sales-link params
  const linkType = registrationParams.get('tipo'); // 'teste' | 'venda'
  const lockedPlan = registrationParams.get('plano') || null;
  const isLocked = registrationParams.get('bloqueado') === '1';
  const lockedPrice = registrationParams.get('preco');
  const lockedCycle = (registrationParams.get('ciclo') as 'monthly' | 'yearly' | null) || null;
  const promoMonths = registrationParams.get('meses_promo');
  const trialDaysParam = registrationParams.get('dias');
  const referrer = registrationParams.get('vendedor'); // referral_code do vendedor
  // Reserva do vendedor do rodízio (float do WhatsApp + empresa com o mesmo
  // vendedor). Link de vendedor já tem dono: não consome o rodízio.
  const { reservation: sellerReservation, reserve: reserveSeller } = useSignupSalespersonReservation(!referrer);
  // Pula a etapa Origem quando a origem veio de algum param de URL
  // (origem explícita/UTM, indicação `ref` ou vendedor) — EXCETO em dois casos:
  //   • a origem é uma opção do catálogo (ex.: ?origem=Indicação): a etapa fica
  //     visível com o card pré-selecionado pra a pessoa confirmar;
  //   • o único sinal é o `?origem=Site` genérico: originFromUrl já vira null
  //     acima, então a etapa aparece em branco e a pessoa escolhe.
  // Link de vendedor, `ref` e origem fora do catálogo (ex.: ?origem=BNI) seguem
  // pulando como antes.
  const skipOriginStep = !!offerToken || (!originIsCatalogOption && !!(originFromUrl || refCode || referrer));
  const isSale = linkType === 'venda';
  // Plano personalizado: módulos à la carte + máx. usuários vindos do link
  const lockedModulesParam = registrationParams.get('modulos');
  const lockedUsersParam = registrationParams.get('usuarios');
  const lockedModuleCodes = lockedModulesParam
    ? lockedModulesParam.split(',').map(m => m.trim()).filter(Boolean)
    : null;
  const isCustomPlan = isLocked && lockedPlan === 'personalizado';

  useEffect(() => {
    // Sem origem na URL → '' (usuário escolhe na etapa Origem). Nunca null no state string.
    setSelectedOrigin(originFromUrl || '');
  }, [originFromUrl]);

  // Pré-seleciona o segmento quando vem de uma página de nicho (?segmento=...).
  // Validamos contra getSelectableSegments() pra aceitar só os 9 do site + 'outro'
  // (ignora valores inválidos/legados). IMPORTANTE: só setamos o state (card fica
  // marcado) — NÃO chamamos advanceFromSegment/handleSegmentSelect, pra não disparar
  // o auto-avanço do card. A pessoa continua vendo a etapa Segmento e confirma no
  // botão Continuar. Pré-seleção ≠ clique simulado.
  useEffect(() => {
    if (!segmentFromUrl) return;
    const isSelectable = getSelectableSegments().some(s => s.value === segmentFromUrl);
    if (isSelectable) setCompanySegment(segmentFromUrl);
  }, [segmentFromUrl]);

  const { register, handleSubmit, watch, formState: { errors }, trigger } = useForm<RegistrationFormData>();
  const emailValue = watch('company_email');
  const passwordValue = watch('password') || '';
  const confirmValue = watch('confirm_password') || '';

  // Resumo público do plano personalizado: a RPC retorna somente código/nome,
  // sem expor preços nem o restante do catálogo comercial.
  const { data: lockedModuleInfo = [] } = useQuery({
    queryKey: ['registration-locked-modules', lockedModulesParam],
    enabled: isCustomPlan && !!lockedModuleCodes?.length,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_public_registration_modules', {
        p_codes: lockedModuleCodes!,
      });
      if (error) throw error;
      return data || [];
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegistrationFormData) => {
      // Endereço opcional → formata só se o usuário preencheu (espelha o Eco).
      const formattedAddress = addressData.logradouro
        ? `${addressData.logradouro}${addressData.numero ? `, ${addressData.numero}` : ''}${addressData.complemento ? ` - ${addressData.complemento}` : ''}${addressData.bairro ? ` - ${addressData.bairro}` : ''}${addressData.cidade ? ` - ${addressData.cidade}` : ''}${addressData.uf ? `${countryCode === 'BR' ? '/' : ', '}${addressData.uf}` : ''}${addressData.cep ? ` - ${countryCode === 'BR' ? 'CEP' : 'Postal'}: ${addressData.cep}` : ''}`
        : '';
      // País confirmado no formulário define os defaults DO TENANT. O idioma
      // pessoal do primeiro usuário continua sendo o idioma escolhido na página.
      const regional = getCountryDef(countryCode);
      // Envio do cadastro também é "primeira intenção": garante a reserva antes
      // de criar a empresa. Limite de 4 s — o rodízio normal do servidor cobre
      // qualquer falha ou demora, o cadastro nunca espera por isso.
      const reserved = await Promise.race([
        reserveSeller(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);
      const { data: result, error } = await supabase.functions.invoke('self-register', {
        body: {
          business_core: businessCore,
          registration_offer_token: offerToken,
          company_name: data.company_name,
          company_cnpj: data.company_cnpj,
          company_email: data.company_email,
          company_phone: data.company_phone,
          contact_name: data.contact_name,
          password: data.password,
          // Aceite dos Termos de Uso: o próprio ato de criar a conta registra o
          // aceite no backend. Enviamos a VERSÃO vigente dos termos exibidos no
          // aviso da etapa Acesso (fonte única: src/data/termsOfUse.ts).
          terms_version: TERMS_VERSION,
          company_address: formattedAddress || null,
          origin: selectedOrigin || null,
          // Indique e Ganhe: código da empresa cliente que indicou (?ref=).
          customer_referral_code: refCode || null,
          // First/last touch da sessão (UTMs, referral de IA, página e idioma),
          // sem IP nem URL completa de origem. A edge sanitiza antes de persistir.
          acquisition_attribution: getAcquisitionAttribution(),
          segment: companySegment || null,
          // Idioma atual → a edge devolve a mensagem de erro no mesmo idioma.
          locale,
          // País + defaults regionais do tenant. A edge revalida tudo.
          country_code: countryCode,
          language: regional.language,
          currency: regional.currency,
          timezone: regional.timezone,
          user_language: locale,
          // Link/affiliate params
          link_type: linkType || null,
          locked_plan: lockedPlan,
          is_locked: isLocked,
          locked_price: lockedPrice ? parseFloat(lockedPrice) : null,
          billing_cycle: lockedCycle,
          promo_months: promoMonths ? parseInt(promoMonths) : null,
          trial_days: trialDaysParam ? parseInt(trialDaysParam) : null,
          referral_code: referrer || null,
          // Afiliado (Programa de Afiliados): slug OU uuid cru — a edge resolve
          // e exige is_active=true, nunca confia neste valor pra gravar direto.
          affiliate_id: affiliateParam || null,
          // Plano personalizado (módulos à la carte do link)
          modules: isCustomPlan && lockedModuleCodes?.length ? lockedModuleCodes : null,
          max_users: lockedUsersParam ? parseInt(lockedUsersParam) : null,
          // Token opaco da reserva; o servidor valida e decide o vendedor.
          salesperson_reservation_token: reserved?.token ?? sellerReservation?.token ?? null,
        },
      });

      if (result?.error) throw new Error(result.error);
      if (error) {
        let msg = t.toastErrorFallback;
        // FunctionsHttpError: `error.context` é a Response da edge (não { body }).
        // Lê o JSON de erro pra extrair a mensagem real (ex.: e-mail duplicado).
        const ctx = (error as { context?: Response & { body?: unknown } })?.context;
        try {
          if (ctx && typeof ctx.json === 'function') {
            const parsed = await ctx.clone().json();
            if (parsed?.error) msg = parsed.error;
          } else {
            const body = ctx?.body;
            const parsed = typeof body === 'string' ? JSON.parse(body) : body;
            if (parsed?.error) msg = parsed.error;
          }
        } catch { /* ignore */ }
        throw new Error(msg);
      }
      if (!result?.success) throw new Error(t.toastErrorFallback);
      return result;
    },
    onSuccess: async (result, variables) => {
      // Conversão do Google Ads (meta "Inscrições"). Disparada AQUI, com a
      // empresa já criada e ainda na página /cadastro: o redirect pro
      // /dashboard é client-side (react-router), então o Google nunca veria um
      // page load pra medir sozinho. Silenciosa e sem await — nunca atrasa nem
      // quebra o fluxo do cadastro.
      trackSignupConversion();
      // Pixel da Meta: mesma regra (empresa criada no servidor), uma vez por
      // cadastro, eventID = cadastro_<empresa> para deduplicar com a CAPI.
      const createdCompanyId = (result as { company?: { id?: string } })?.company?.id;
      if (createdCompanyId) {
        trackMetaCompleteRegistration({
          companyId: createdCompanyId,
          email: variables.company_email,
          phone: variables.company_phone,
          countryCode,
        });
      }
      toast({
        title: t.toastSuccess,
        description: isSale ? t.toastRedirectingPayment : t.toastRedirecting,
      });
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: variables.company_email,
        password: variables.password,
      });
      if (loginError) {
        navigate('/login');
      } else {
        // Sales link → go straight to checkout to finalize payment.
        // Quando o link trava o plano (bloqueado=1), propagamos a trava pro
        // checkout via ?bloqueado=1: o cliente não pode trocar de plano lá
        // (nem pagar o preço de um plano mais barato). A cobrança ainda é
        // reconciliada server-side contra o plano/valor gravado na empresa.
        const target = isSale
          ? (isLocked ? '/checkout?bloqueado=1' : '/checkout')
          : '/dashboard';
        setTimeout(() => navigate(target), 500);
      }
    },
    onError: (error: Error) => {
      const msg = error?.message || t.toastErrorFallback;
      // Detecção de e-mail duplicado tolerante a idioma: a edge devolve a
      // mensagem no idioma do body; cobrimos pt/en/es/fr por substring. Se não
      // casar, cai no toast genérico (que já exibe a mensagem devolvida).
      const lower = msg.toLowerCase();
      const isDuplicate =
        lower.includes('já está cadastrado') ||
        lower.includes('already registered') ||
        lower.includes('já está em uso') ||
        lower.includes('already in use') ||
        lower.includes('ya está') ||
        lower.includes('déjà');
      if (isDuplicate) {
        // E-mail já em uso → leva o usuário de volta à etapa Dados e mostra
        // a mensagem vermelha inline abaixo do input de e-mail.
        setEmailError(t.emailTaken);
        setStep(1);
        toast({ variant: 'destructive', title: t.toastEmailTakenTitle, description: t.toastEmailTakenDesc });
      } else {
        toast({ variant: 'destructive', title: t.toastError, description: msg });
      }
    },
  });

  // Avança a partir do Segmento (step 2). Recebe o valor escolhido pra cobrir
  // tanto o auto-avançar do card quanto o botão Continuar (state pode não ter
  // propagado no mesmo tick do clique). Pula Origem quando veio de URL.
  const advanceFromSegment = (segment: string) => {
    if (!segment) {
      toast({ variant: 'destructive', title: t.toastSelectSegment, description: t.toastSelectSegmentDesc });
      return;
    }
    setStep(skipOriginStep ? 4 : 3);
  };

  // Avança a partir da Origem (step 3) → Acesso (step 4).
  const advanceFromOrigin = (origin: string) => {
    if (!origin) {
      toast({ variant: 'destructive', title: t.toastSelectOrigin, description: t.toastSelectOriginDesc });
      return;
    }
    setStep(4);
  };

  // Clique no card de Segmento: seta o valor E avança automaticamente.
  const handleSegmentSelect = (value: string) => {
    setCompanySegment(value);
    advanceFromSegment(value);
  };

  // Clique no card de Origem: seta o valor E avança automaticamente.
  const handleOriginSelect = (value: string) => {
    setSelectedOrigin(value);
    advanceFromOrigin(value);
  };

  const onSubmit = async (data: RegistrationFormData) => {
    if (step === 0) {
      if(!businessCore) {toast({variant:'destructive',title:'Escolha Loja ou Serviços para continuar.'});return;}
      setStep(1);
    } else if (step === 1) {
      // Etapa Dados — valida campos obrigatórios. Endereço é opcional (não trava).
      const valid = await trigger(['company_name', 'contact_name', 'company_email', 'company_phone']);
      if (!valid) return;
      // Bloqueia o avanço com e-mail já em uso. Resolve a checagem agora (await)
      // pra cobrir o caso de o debounce não ter rodado / ainda estar em voo.
      if (emailCheckTimer.current) { clearTimeout(emailCheckTimer.current); emailCheckTimer.current = null; }
      const taken = emailTaken || (await checkEmailAvailable(data.company_email));
      if (taken) {
        setEmailError(t.emailTaken);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      advanceFromSegment(companySegment);
    } else if (step === 3) {
      advanceFromOrigin(selectedOrigin);
    } else if (step === 4) {
      const valid = await trigger(['password', 'confirm_password']);
      if (!valid) return;
      if (data.password !== data.confirm_password) {
        toast({ variant: 'destructive', title: t.toastPasswordMismatch });
        return;
      }
      if (!isPasswordStrong(data.password)) {
        toast({ variant: 'destructive', title: t.toastPasswordWeak, description: t.toastPasswordWeakDesc });
        return;
      }
      registerMutation.mutate(data);
    }
  };

  const handlePrevious = () => {
    if (step === 4 && skipOriginStep) setStep(2);
    else if (step > 1 || (step === 1 && !coreFromLink)) setStep(step - 1);
  };

  // Dynamic step labels — quando a origem vem da URL, a etapa Origem some.
  const formStepLabels = skipOriginStep
    ? [t.steps.data, t.steps.segment, t.steps.access, t.steps.success]
    : [t.steps.data, t.steps.segment, t.steps.origin, t.steps.access, t.steps.success];
  const displayLabels = coreFromLink ? formStepLabels : ['Perfil',...formStepLabels];
  const displayStep = (skipOriginStep && step >= 4 ? step - 1 : step) + (coreFromLink ? 0 : 1);

  if(hasOfferParam&&(coreOfferLoading||coreOfferError)) return <div className="flex min-h-screen items-center justify-center p-6"><p role="status">{coreOfferError ? 'Este link não está mais disponível. Peça um novo link.' : 'Conferindo as condições do seu link…'}</p></div>;

  return (
    <div className="relative min-h-[100dvh] flex flex-col sm:items-center sm:justify-center sm:p-4 overflow-hidden">
      <div className="fixed inset-0 z-0">
        <DarkVeil hueShift={53} speed={0.5} />
      </div>

      {/* Seletor de idioma fixo no canto superior direito (via portal). Troca de
          idioma preservando query, pelo switchLocalePath do próprio seletor. */}
      <LanguageSelector variant="corner" />

      <div className="relative z-10 w-full max-w-2xl lg:max-w-4xl flex flex-col flex-1 sm:flex-initial">
        {/* Logo — desktop fica no topo, mobile fica flutuando sobre o veil */}
        <div className="flex flex-col items-center px-6 pt-[max(env(safe-area-inset-top),2rem)] pb-6 sm:p-0 sm:mb-8">
          <img src={logoWhite} alt="Dominex" className="h-14 w-auto mb-2" />
          <p className="text-white/80 text-xs sm:text-sm tracking-wider sm:tracking-normal">{t.logoTagline}</p>
        </div>

        <Card className="border-0 border-t border-white/10 sm:border sm:border-white/15 bg-black/30 sm:bg-black/40 backdrop-blur-2xl sm:backdrop-blur-xl shadow-2xl rounded-t-[28px] sm:rounded-xl flex-1 sm:flex-initial animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-0 sm:fade-in duration-500 ease-out">
          <div className="mx-auto h-1 w-10 rounded-full bg-white/30 mt-3 mb-1 sm:hidden" />
          <CardContent className="p-6 xl:p-8 pb-[max(env(safe-area-inset-bottom),3rem)] sm:pb-6">
            <div className="space-y-6">

              {/* Header */}
              <div className="text-center space-y-2">
                <h1 className="text-xl font-medium text-white uppercase tracking-[0.15em]">
                  {t.title}
                </h1>
                <p className="text-white/50 text-xs uppercase tracking-[0.1em]">
                  {t.subtitle}
                </p>
              </div>

              {/* Step Indicators — no mobile estreita um pouco (conectores menores)
                  pra afastar os passos das bordas laterais. */}
              <div className="flex items-start justify-center px-5 sm:px-0">
                {displayLabels.map((label, i) => {
                  const s = i + 1;
                  return (
                    <div key={s} className="flex items-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <div className={cn(
                          'w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors',
                          s < displayStep && 'bg-primary text-primary-foreground',
                          s === displayStep && 'bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2 ring-offset-transparent',
                          s > displayStep && 'bg-white/10 text-white/40'
                        )}>
                          {s < displayStep ? <Check className="h-4 w-4" /> : s}
                        </div>
                        <span className={cn(
                          'text-[10px] whitespace-nowrap uppercase tracking-widest',
                          s <= displayStep ? 'text-primary font-medium' : 'text-white/40'
                        )}>
                          {label}
                        </span>
                      </div>
                      {s < displayLabels.length && (
                        <div className={cn(
                          'w-4 sm:w-8 h-0.5 mx-0.5 sm:mx-1 mt-3.5 sm:mt-4 self-start',
                          s < displayStep ? 'bg-primary' : 'bg-white/15'
                        )} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Resumo do plano personalizado bloqueado pelo link */}
              {isCustomPlan && lockedModuleInfo.length > 0 && step <= 4 && (
                <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 space-y-2">
                  <p className="text-sm text-primary font-medium">{t.customPlanTitle}</p>
                  <ul className="text-xs text-white/70 space-y-1">
                    {lockedModuleInfo.map((m) => (
                      <li key={m.code} className="flex items-center gap-1.5">
                        <Check className="h-3 w-3 text-primary shrink-0" />{m.name}
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-white/50 pt-2 border-t border-white/10">
                    {t.customPlanMonthly}
                  </p>
                </div>
              )}

              {/* Form */}
              <form
                onSubmit={handleSubmit(onSubmit)}
                // Primeiro campo digitado = primeira intenção → reserva o
                // vendedor (idempotente; sem nova tentativa a cada tecla).
                onInputCapture={() => { void reserveSeller(false); }}
                className="space-y-4"
              >
                <StepTransition stepKey={String(step)} index={step} className="space-y-4">
                {/* Step 1: Company Data */}
                {step === 0 && <BusinessCoreSelect value={businessCore} onChange={setBusinessCore} dark/>}
                {step === 1 && (
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="reg-company-name" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.companyName}</Label>
                      <div className="relative mt-1">
                        <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                        <Input
                          id="reg-company-name" autoComplete="organization" aria-required="true" aria-invalid={!!errors.company_name} aria-describedby={errors.company_name ? "reg-company-name-error" : undefined}
                          {...register('company_name', { required: t.errorCompanyNameRequired })}
                          placeholder={t.companyNamePlaceholder}
                          className="pl-10 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                        />
                      </div>
                      {errors.company_name && <p id="reg-company-name-error" role="alert" className="text-sm text-destructive mt-1">{errors.company_name.message}</p>}
                    </div>

                    <div>
                      <Label htmlFor="reg-country" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">
                        {t.country}
                      </Label>
                      <SearchableSelect
                        id="reg-country"
                        options={countryOptions}
                        value={countryCode}
                        onValueChange={(value) => setCountryCode(getCountryDef(value).code)}
                        placeholder={t.countryPlaceholder}
                        searchPlaceholder={t.countrySearchPlaceholder}
                        emptyMessage={t.countryEmpty}
                        className="mt-1 border-primary/30 bg-primary/[0.08] text-white hover:bg-primary/[0.12] hover:text-white"
                      />
                      <p className="mt-1 text-xs text-white/50">{t.countryHint}</p>
                    </div>

                    <div>
                      <Label htmlFor="reg-contact-name" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.contactName}</Label>
                      <div className="relative mt-1">
                        <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                        <Input
                          id="reg-contact-name" autoComplete="name" aria-required="true" aria-invalid={!!errors.contact_name} aria-describedby={errors.contact_name ? "reg-contact-name-error" : undefined}
                          {...register('contact_name', { required: t.errorContactNameRequired })}
                          placeholder={t.contactNamePlaceholder}
                          className="pl-10 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                        />
                      </div>
                      {errors.contact_name && <p id="reg-contact-name-error" role="alert" className="text-sm text-destructive mt-1">{errors.contact_name.message}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="reg-email" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.email}</Label>
                        <div className="relative mt-1">
                          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                          <Input
                            id="reg-email" autoComplete="email" aria-required="true"
                            type="email"
                            {...register('company_email', {
                              required: t.errorEmailRequired,
                              pattern: { value: EMAIL_REGEX, message: t.errorEmailInvalid },
                              // Ao editar: limpa o erro/trava e agenda checagem com debounce
                              // de ~500ms quando o e-mail tem formato válido.
                              onChange: (e) => {
                                if (emailError) setEmailError('');
                                if (emailTaken) setEmailTaken(false);
                                const value = e.target.value;
                                if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current);
                                if (EMAIL_REGEX.test((value || '').trim())) {
                                  emailCheckTimer.current = setTimeout(() => checkEmailAvailable(value), 500);
                                } else {
                                  setEmailChecking(false);
                                }
                              },
                              // Ao sair do campo: checa na hora (cancela o debounce pendente).
                              onBlur: (e) => {
                                if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current);
                                checkEmailAvailable(e.target.value);
                              },
                            })}
                            placeholder={t.emailPlaceholder}
                            aria-invalid={emailError || errors.company_email ? true : undefined}
                            aria-describedby={[
                              errors.company_email ? 'reg-email-error' : null,
                              emailError ? 'company-email-error' : null,
                            ].filter(Boolean).join(' ') || undefined}
                            className={cn(
                              'pl-10 pr-9 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary',
                              emailError && 'border-destructive focus:border-destructive'
                            )}
                          />
                          {emailChecking && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-white/50" />}
                        </div>
                        {errors.company_email && <p id="reg-email-error" role="alert" className="text-sm text-destructive mt-1">{errors.company_email.message}</p>}
                        {emailChecking && !emailError && <p className="text-xs text-white/50 mt-1">{t.emailChecking}</p>}
                        {emailError && <p id="company-email-error" className="text-xs text-destructive mt-1">{emailError}</p>}
                      </div>

                      <div>
                        <Label htmlFor="reg-phone" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.phone}</Label>
                        <div className="relative mt-1">
                          <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                          <Input
                            id="reg-phone" autoComplete="tel" aria-required="true" aria-invalid={!!errors.company_phone} aria-describedby={errors.company_phone ? "reg-phone-error" : undefined}
                            {...register('company_phone', {
                              required: t.errorPhoneRequired,
                              validate: (value) => isValidCompanyPhone(value, countryCode) || t.errorPhoneInvalid,
                              onChange: (e) => {
                                e.target.value = countryCode === 'BR'
                                  ? phoneMask(e.target.value)
                                  : e.target.value.replace(/[^\d+()\s.-]/g, '').slice(0, 24);
                              },
                            })}
                            placeholder={t.phonePlaceholder}
                            maxLength={countryCode === 'BR' ? 15 : 24}
                            className="pl-10 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                          />
                        </div>
                        {errors.company_phone && <p id="reg-phone-error" role="alert" className="text-sm text-destructive mt-1">{errors.company_phone.message}</p>}
                      </div>
                    </div>

                    {/* Endereço — opcional, accordion fechado por padrão */}
                    <Collapsible open={addressOpen} onOpenChange={setAddressOpen}>
                      <CollapsibleTrigger asChild>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3.5 py-3 text-left transition-colors hover:border-white/20 hover:bg-white/10"
                        >
                          <span className="flex items-center gap-2 text-sm text-white/80">
                            <MapPin className="h-4 w-4 text-white/50" />
                            {t.addressTitle}
                            <span className="text-[11px] text-white/40">{t.addressOptional}</span>
                          </span>
                          <ChevronDown className={cn('h-4 w-4 text-white/50 transition-transform', addressOpen && 'rotate-180')} />
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="overflow-hidden">
                        <div className="space-y-4 pt-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="sm:col-span-1">
                              <Label htmlFor="reg-cep" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.cep}</Label>
                              <div className="relative mt-1">
                                <Input
                                  id="reg-cep" autoComplete="postal-code"
                                  inputMode={countryCode === 'BR' ? 'numeric' : 'text'}
                                  value={addressData.cep}
                                  onChange={(e) => {
                                    const next = countryCode === 'BR'
                                      ? cepMask(e.target.value)
                                      : e.target.value.slice(0, 16);
                                    setAddressData((prev) => ({ ...prev, cep: next }));
                                    if (countryCode === 'BR' && next.replace(/\D/g, '').length === 8) {
                                      handleCepLookup(next);
                                    }
                                  }}
                                  onBlur={(e) => {
                                    if (countryCode === 'BR') handleCepLookup(e.target.value);
                                  }}
                                  placeholder={t.cepPlaceholder}
                                  maxLength={countryCode === 'BR' ? 9 : 16}
                                  className="bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary pr-9"
                                />
                                {cepLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-white/50" />}
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <Label htmlFor="reg-street" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.street}</Label>
                              <Input
                                id="reg-street" autoComplete="address-line1"
                                value={addressData.logradouro}
                                onChange={(e) => setAddressData((prev) => ({ ...prev, logradouro: e.target.value }))}
                                placeholder={t.streetPlaceholder}
                                className="mt-1 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                              <Label htmlFor="reg-number" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.number}</Label>
                              <Input
                                id="reg-number" autoComplete="address-line2"
                                value={addressData.numero}
                                onChange={(e) => setAddressData((prev) => ({ ...prev, numero: e.target.value }))}
                                placeholder={t.numberPlaceholder}
                                className="mt-1 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <Label htmlFor="reg-complement" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.complement}</Label>
                              <Input
                                id="reg-complement" autoComplete="address-line3"
                                value={addressData.complemento}
                                onChange={(e) => setAddressData((prev) => ({ ...prev, complemento: e.target.value }))}
                                placeholder={t.complementPlaceholder}
                                className="mt-1 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                              />
                            </div>
                          </div>

                          <div>
                            <Label htmlFor="reg-neighborhood" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.neighborhood}</Label>
                            <Input
                              id="reg-neighborhood" autoComplete="address-level3"
                              value={addressData.bairro}
                              onChange={(e) => setAddressData((prev) => ({ ...prev, bairro: e.target.value }))}
                              placeholder={t.neighborhoodPlaceholder}
                              className="mt-1 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="sm:col-span-2">
                              <Label htmlFor="reg-city" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.city}</Label>
                              <Input
                                id="reg-city" autoComplete="address-level2"
                                value={addressData.cidade}
                                onChange={(e) => setAddressData((prev) => ({ ...prev, cidade: e.target.value }))}
                                placeholder={t.cityPlaceholder}
                                className="mt-1 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                              />
                            </div>
                            <div>
                              <Label htmlFor="reg-state" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.state}</Label>
                              <Input
                                id="reg-state" autoComplete="address-level1"
                                value={addressData.uf}
                                onChange={(e) => setAddressData((prev) => ({
                                  ...prev,
                                  uf: countryCode === 'BR'
                                    ? e.target.value.toUpperCase().slice(0, 2)
                                    : e.target.value.slice(0, 80),
                                }))}
                                placeholder={t.statePlaceholder}
                                maxLength={countryCode === 'BR' ? 2 : 80}
                                className={cn(
                                  'mt-1 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary',
                                  countryCode === 'BR' && 'uppercase',
                                )}
                              />
                            </div>
                          </div>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  </div>
                )}

                {/* Step 2: Segmento — clicar num card já avança */}
                {step === 2 && (
                  <SelectableCardGrid
                    title={t.segmentTitle}
                    subtitle={t.segmentSubtitle}
                    options={getSelectableSegments()}
                    selectedValue={companySegment}
                    onSelect={handleSegmentSelect}
                  />
                )}

                {/* Step 3: Origem — mesmos cards do Segmento, clicar já avança.
                    Catálogo quase sempre já resolvido (RPC disparada no mount);
                    o spinner só aparece se a pessoa for rápida demais. */}
                {step === 3 && (
                  originCatalogLoading ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-12 text-white/50">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  ) : (
                    <SelectableCardGrid
                      title={t.originTitle}
                      subtitle={t.originSubtitle}
                      options={originCardOptions}
                      selectedValue={selectedOrigin}
                      onSelect={handleOriginSelect}
                    />
                  )
                )}

                {/* Step 4: Access */}
                {step === 4 && (
                  <div className="space-y-4">
                    <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                      <p className="text-sm text-white/70">
                        <strong className="text-white">{t.accessEmailLabel}</strong> {emailValue}
                      </p>
                    </div>

                    <div>
                      <Label htmlFor="reg-password" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.password}</Label>
                      <div className="relative mt-1">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50 z-10" />
                        <PasswordInput
                          id="reg-password" autoComplete="new-password" aria-required="true" aria-invalid={!!errors.password} aria-describedby={errors.password ? "reg-password-error" : undefined}
                          {...register('password', { required: t.errorPasswordRequired, validate: (v) => isPasswordStrong(v) || t.errorPasswordMinReqs })}
                          placeholder={t.passwordPlaceholder}
                          className="pl-10 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                        />
                      </div>
                      <PasswordStrengthIndicator password={passwordValue} />
                      {errors.password && <p id="reg-password-error" role="alert" className="text-sm text-destructive mt-1">{errors.password.message}</p>}
                    </div>

                    <div>
                      <Label htmlFor="reg-confirm-password" className="text-xs font-normal uppercase tracking-[0.1em] text-white/60">{t.confirmPassword}</Label>
                      <div className="relative mt-1">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50 z-10" />
                        <PasswordInput
                          id="reg-confirm-password" autoComplete="new-password" aria-required="true" aria-invalid={!!errors.confirm_password} aria-describedby={errors.confirm_password ? "reg-confirm-password-error" : undefined}
                          {...register('confirm_password', { required: t.errorConfirmPasswordRequired })}
                          placeholder={t.confirmPasswordPlaceholder}
                          matchAgainst={passwordValue}
                          value={confirmValue}
                          className="pl-10 bg-primary/[0.08] border-primary/30 text-white placeholder:text-white/50 focus:border-primary"
                        />
                      </div>
                      {errors.confirm_password && <p id="reg-confirm-password-error" role="alert" className="text-sm text-destructive mt-1">{errors.confirm_password.message}</p>}
                    </div>

                    {/* Trial info — texto simples, sem card */}
                    <div className="text-center space-y-0.5">
                      <p className="text-sm text-white/70">{t.trialLine1}</p>
                      <p className="text-xs text-white/50">{t.trialLine2}</p>
                    </div>

                    {/* Aviso de aceite dos Termos — SEM checkbox, só informativo.
                        O aceite é registrado no backend ao criar a conta. "Termos
                        de Uso" abre o modal de leitura; "Política de Privacidade"
                        vai pra rota pública /privacidade em nova aba. */}
                    <p className="text-center text-xs text-white/50 leading-relaxed">
                      {t.termsNoticePrefix}
                      <button
                        type="button"
                        onClick={() => setShowTermsModal(true)}
                        className="font-semibold text-white underline underline-offset-2 hover:text-primary transition-colors"
                      >
                        {t.termsNoticeTermsLink}
                      </button>
                      {t.termsNoticeAnd}
                      <a
                        href={localizeInternal('/privacidade', locale)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-white underline underline-offset-2 hover:text-primary transition-colors"
                      >
                        {t.termsNoticePrivacyLink}
                      </a>
                      {t.termsNoticeSuffix}
                    </p>
                  </div>
                )}
                </StepTransition>

                {/* Navigation Buttons */}
                {step <= 4 && (
                  // pr no celular/tablet: o float fixo do WhatsApp fica na
                  // lateral direita e não pode cobrir o botão de enviar.
                  <div className="flex gap-2 pt-2 pr-[4.5rem] md:pr-0">
                    {(step > 1 || (step === 1 && !coreFromLink)) && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handlePrevious}
                        className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white hover:border-white/30 uppercase tracking-widest text-xs"
                      >
                        <ArrowLeft className="h-4 w-4" /> {t.back}
                      </Button>
                    )}
                    <Button
                      type="submit"
                      className="flex-1 gap-2 uppercase tracking-widest text-sm font-semibold"
                      disabled={registerMutation.isPending}
                    >
                      {registerMutation.isPending ? (
                        <><Loader2 className="h-4 w-4 animate-spin" /> {t.creating}</>
                      ) : step === 4 ? (
                        t.createAccount
                      ) : (
                        <>{t.continue} <ArrowRight className="h-4 w-4" /></>
                      )}
                    </Button>
                  </div>
                )}
              </form>

              {/* Login link */}
              {step <= 4 && (
                <div className="text-center text-xs text-white/50 pt-4 border-t border-white/10 uppercase tracking-widest">
                  {t.haveAccount}{' '}
                  <Link to={localizeInternal('/login', locale)} className="text-white font-bold hover:text-primary transition-colors">
                    {t.doLogin}
                  </Link>
                </div>
              )}
            </div>

            {/* Rodapé com versão / Auctus / copyright dentro do sheet pra herdar safe-area padding */}
            <div className="mt-6 pt-4 border-t border-white/10">
              <SystemFooter variant="dark" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal de LEITURA dos Termos de Uso (readOnly) — aberto pelo link do
          aviso de aceite na etapa Acesso. Só leitura: fecha por ESC/X/clique
          fora normalmente. O aceite acontece ao criar a conta (terms_version). */}
      {showTermsModal && (
        <TermsOfServiceModal readOnly open onOpenChange={setShowTermsModal} />
      )}

      {/* Mesmo float do site, com o WhatsApp do vendedor reservado. */}
      {step <= 4 && (
        <SignupWhatsAppFloatingButton reservation={sellerReservation} reserve={reserveSeller} />
      )}
    </div>
  );
}
