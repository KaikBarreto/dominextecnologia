import '@/components/forms/partner-forms.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, CheckCircle2, AlertCircle, Camera, RefreshCw, X } from 'lucide-react';
import { supabaseAnon } from '@/integrations/supabase/anonClient';
import { extractShortCode } from '@/utils/prettyLinks';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { LabeledSwitch } from '@/components/ui/labeled-switch';
import { CepLookup } from '@/components/CepLookup';
import { resolvePrimaryContrast } from '@/hooks/useWhiteLabel';
import { cpfCnpjMask, phoneMask, cepMask } from '@/utils/masks';
import { compressSelfie } from '@/utils/imageConvert';
import { PublicFormFillingLayout } from '@/components/forms/PublicFormFillingLayout';
import { formatPublicFormDate, publicFormFillingText } from '@/components/forms/publicFormFillingText';
import { PublicFormQuestionField, publicFormQuestionDomId } from '@/components/forms/PublicFormQuestionField';
import { uploadPublicFormFile } from '@/utils/publicFormUpload';
import {
  buildAnswersPayload, isAnswerEmpty, parsePublicFormQuestions, validatePublicFormAnswers,
  type PublicFormAnswers, type PublicFormAnswerValue,
} from '@/lib/publicFormQuestions';

// -----------------------------------------------------------------------------
// Tipos do contrato do backend (RPC get_lead_capture_form).
// -----------------------------------------------------------------------------
type FieldKey =
  | 'name' | 'customer_type' | 'document' | 'email' | 'phone' | 'celular'
  | 'company_name' | 'nome_fantasia' | 'zip_code' | 'address' | 'address_number'
  | 'neighborhood' | 'complement' | 'city' | 'state' | 'notes' | 'photo_url';

interface FieldSetting { enabled?: boolean; required?: boolean }

interface FormPayload {
  title: string;
  description: string | null;
  field_config: Partial<Record<FieldKey, FieldSetting>>;
  require_consent: boolean;
  consent_text: string | null;
  is_active: boolean;
  expired: boolean;
  /** `lead` cria cliente (comportamento de sempre); `generic` só coleta respostas. */
  purpose?: 'lead' | 'generic';
  success_message?: string | null;
  /** Perguntas personalizadas; normalizadas por `parsePublicFormQuestions`. */
  questions?: unknown;
}

interface CompanySettingsPayload {
  white_label_enabled?: boolean;
  white_label_primary_color?: string | null;
  white_label_logo_url?: string | null;
  white_label_icon_url?: string | null;
  name?: string | null;
  logo_url?: string | null;
  language?: string | null;
}

interface RpcResult {
  form: FormPayload;
  company_settings: CompanySettingsPayload;
}

// -----------------------------------------------------------------------------
// i18n leve: só o chrome da tela. Rótulos de campo ficam em PT-BR (contexto
// regulatório brasileiro). Idioma vem de company_settings.language.
// -----------------------------------------------------------------------------
type Lang = 'pt-br' | 'en' | 'es' | 'fr';
function normalizeLang(l?: string | null): Lang {
  const v = (l ?? '').toLowerCase();
  if (v.startsWith('en')) return 'en';
  if (v.startsWith('es')) return 'es';
  if (v.startsWith('fr')) return 'fr';
  return 'pt-br';
}

const UI = {
  'pt-br': {
    submit: 'Enviar cadastro', sending: 'Enviando...',
    submitGeneric: 'Enviar respostas',
    successTitle: 'Cadastro enviado com sucesso',
    successBody: 'Recebemos seus dados. Em breve entraremos em contato.',
    successTitleGeneric: 'Respostas enviadas com sucesso',
    successBodyGeneric: 'Recebemos suas respostas. Obrigado!',
    uploadWaitMsg: 'Aguarde o envio do arquivo terminar.',
    notFoundTitle: 'Formulário não encontrado',
    notFoundBody: 'Confira o link e tente novamente.',
    unavailableTitle: 'Formulário indisponível',
    unavailableBody: 'Este formulário não está mais disponível.',
    requiredMsg: 'Preencha os campos obrigatórios.',
    consentMsg: 'É preciso aceitar os termos para enviar.',
    consentFallback: 'Autorizo o contato e o tratamento dos meus dados para fins de atendimento, conforme a Lei Geral de Proteção de Dados (LGPD).',
    optional: '(opcional)',
    pf: 'Pessoa física', pj: 'Pessoa jurídica',
    photoPick: 'Tirar foto ou escolher da galeria',
    photoChange: 'Trocar foto',
    photoRemove: 'Remover foto',
    photoUploading: 'Enviando foto...',
    photoWaitMsg: 'Aguarde a foto terminar de enviar.',
  },
  en: {
    submit: 'Submit', sending: 'Sending...',
    submitGeneric: 'Submit answers',
    successTitle: 'Registration sent successfully',
    successBody: 'We received your details. We will contact you soon.',
    successTitleGeneric: 'Answers sent successfully',
    successBodyGeneric: 'We received your answers. Thank you!',
    uploadWaitMsg: 'Please wait for the file to finish uploading.',
    notFoundTitle: 'Form not found',
    notFoundBody: 'Please check the link and try again.',
    unavailableTitle: 'Form unavailable',
    unavailableBody: 'This form is no longer available.',
    requiredMsg: 'Please fill in the required fields.',
    consentMsg: 'You must accept the terms to submit.',
    consentFallback: 'I authorize contact and the processing of my data for service purposes.',
    optional: '(optional)',
    pf: 'Individual', pj: 'Company',
    photoPick: 'Take a photo or choose from gallery',
    photoChange: 'Change photo',
    photoRemove: 'Remove photo',
    photoUploading: 'Uploading photo...',
    photoWaitMsg: 'Please wait for the photo to finish uploading.',
  },
  es: {
    submit: 'Enviar', sending: 'Enviando...',
    submitGeneric: 'Enviar respuestas',
    successTitle: 'Registro enviado con éxito',
    successBody: 'Recibimos tus datos. Pronto nos pondremos en contacto.',
    successTitleGeneric: 'Respuestas enviadas con éxito',
    successBodyGeneric: 'Recibimos tus respuestas. ¡Gracias!',
    uploadWaitMsg: 'Espera a que el archivo termine de subir.',
    notFoundTitle: 'Formulario no encontrado',
    notFoundBody: 'Verifica el enlace e inténtalo de nuevo.',
    unavailableTitle: 'Formulario no disponible',
    unavailableBody: 'Este formulario ya no está disponible.',
    requiredMsg: 'Completa los campos obligatorios.',
    consentMsg: 'Debes aceptar los términos para enviar.',
    consentFallback: 'Autorizo el contacto y el tratamiento de mis datos con fines de atención.',
    optional: '(opcional)',
    pf: 'Persona física', pj: 'Persona jurídica',
    photoPick: 'Tomar foto o elegir de la galería',
    photoChange: 'Cambiar foto',
    photoRemove: 'Quitar foto',
    photoUploading: 'Subiendo foto...',
    photoWaitMsg: 'Espera a que la foto termine de subir.',
  },
  fr: {
    submit: 'Envoyer', sending: 'Envoi...',
    submitGeneric: 'Envoyer les réponses',
    successTitle: 'Inscription envoyée avec succès',
    successBody: 'Nous avons reçu vos informations. Nous vous contacterons bientôt.',
    successTitleGeneric: 'Réponses envoyées avec succès',
    successBodyGeneric: 'Nous avons reçu vos réponses. Merci !',
    uploadWaitMsg: 'Veuillez attendre la fin de l`envoi du fichier.',
    notFoundTitle: 'Formulaire introuvable',
    notFoundBody: 'Vérifiez le lien et réessayez.',
    unavailableTitle: 'Formulaire indisponible',
    unavailableBody: 'Ce formulaire n`est plus disponible.',
    requiredMsg: 'Veuillez remplir les champs obligatoires.',
    consentMsg: 'Vous devez accepter les conditions pour envoyer.',
    consentFallback: 'J`autorise le contact et le traitement de mes données à des fins de service.',
    optional: '(facultatif)',
    pf: 'Particulier', pj: 'Entreprise',
    photoPick: 'Prendre une photo ou choisir dans la galerie',
    photoChange: 'Changer la photo',
    photoRemove: 'Supprimer la photo',
    photoUploading: 'Envoi de la photo...',
    photoWaitMsg: 'Veuillez attendre la fin de l`envoi de la photo.',
  },
} as const;

const FIELD_LABELS: Record<FieldKey, string> = {
  name: 'Nome', customer_type: 'Tipo de cliente', document: 'CPF / CNPJ',
  email: 'E-mail', phone: 'Telefone', celular: 'Celular',
  company_name: 'Razão social', nome_fantasia: 'Nome fantasia',
  zip_code: 'CEP', address: 'Endereço', address_number: 'Número',
  neighborhood: 'Bairro', complement: 'Complemento', city: 'Cidade',
  state: 'Estado (UF)', notes: 'Observações', photo_url: 'Foto',
};

// Ordem de exibição estável.
const FIELD_ORDER: FieldKey[] = [
  'name', 'customer_type', 'document', 'company_name', 'nome_fantasia',
  'email', 'phone', 'celular', 'zip_code', 'address', 'address_number',
  'neighborhood', 'complement', 'city', 'state', 'photo_url', 'notes',
];

// Converte um File em data URL ("data:image/...;base64,...") — o mesmo shape
// que a edge lead-capture-upload-photo decodifica (aceita data URL ou base64 puro).
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// -----------------------------------------------------------------------------
// White-label: aplica a marca DO DONO DO LINK via CSS var, SEM cachear (regra-lei
// #2 / incidente 1.8.4). Espelha applyCompany de TechnicianOS. Cleanup restaura
// do cache do viewer logado (se houver) ou remove — nunca escreve o cache.
// -----------------------------------------------------------------------------
function hexToHsl(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  const r = parseInt(result[1], 16) / 255;
  const g = parseInt(result[2], 16) / 255;
  const b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export default function PublicLeadCapture() {
  const { code } = useParams<{ code: string }>();

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<RpcResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [values, setValues] = useState<Partial<Record<FieldKey, string>>>({});
  const [customerType, setCustomerType] = useState<'pf' | 'pj'>('pf');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const honeypotRef = useRef('');
  const requestId=useRef(crypto.randomUUID());
  const inFlight=useRef(false);
  const [reviewing, setReviewing] = useState(false);

  // ── Perguntas personalizadas ──
  // `answers` guarda o valor bruto por question.id; `answerError` é o PRIMEIRO
  // problema apontado por validatePublicFormAnswers (um campo por vez). Foto e
  // assinatura sobem na hora (edge de upload) e guardam só a URL; `busyUploads`
  // segura o botão de envio enquanto algum ainda está subindo.
  const [answers, setAnswers] = useState<PublicFormAnswers>({});
  const [answerError, setAnswerError] = useState<{ questionId: string | null; message: string } | null>(null);
  const [busyUploads, setBusyUploads] = useState<Set<string>>(() => new Set());

  // ── Foto: upload acontece ao selecionar (ANTES do envio), não no submit. ──
  // `photoUrl` só fica preenchida quando o upload teve sucesso — é o único
  // valor que vai em `fields.photo_url`. `photoGenRef` invalida uploads em
  // andamento quando o usuário troca/remove a foto no meio do caminho (evita
  // uma resposta tardia sobrescrever um estado mais novo).
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoGenRef = useRef(0);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const shortCode = useMemo(() => extractShortCode(code) ?? code ?? '', [code]);
  const lang = normalizeLang(result?.company_settings?.language);
  const ui = UI[lang];

  // Aplica white-label do dono do link. SEM cachear.
  const applyCompanyBrand = useCallback((cs: CompanySettingsPayload | null) => {
    const root = document.documentElement.style;
    if (cs?.white_label_enabled && cs.white_label_primary_color) {
      const hsl = hexToHsl(cs.white_label_primary_color);
      if (hsl) {
        // Texto (branco ou escuro-neutro) derivado da mesma cor do dono do
        // link — sem isso o botão de envio cairia no branco fixo do :root.
        const { primary: resolvedPrimary, foreground } = resolvePrimaryContrast(hsl);
        root.setProperty('--primary', resolvedPrimary);
        root.setProperty('--primary-foreground', foreground);
        root.setProperty('--ring', resolvedPrimary);
      }
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabaseAnon.rpc('get_lead_capture_form' as any, {
          p_short_code: shortCode,
        });
        if (!alive) return;
        if (error || !data) {
          setNotFound(true);
          return;
        }
        const parsed = data as unknown as RpcResult;
        setResult(parsed);
        applyCompanyBrand(parsed.company_settings ?? null);
      } catch {
        if (alive) setNotFound(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
      // Cleanup: restaura a marca DO VIEWER LOGADO a partir do cache, se houver;
      // nunca escreve o cache (não vaza a marca do dono do link pra outro tenant).
      const root = document.documentElement.style;
      try {
        const cached = localStorage.getItem('__wl_primary');
        const cachedForeground = localStorage.getItem('__wl_primary_foreground');
        if (cached) {
          root.setProperty('--primary', cached);
          root.setProperty('--ring', cached);
        } else {
          root.removeProperty('--primary');
          root.removeProperty('--ring');
        }
        if (cachedForeground) {
          root.setProperty('--primary-foreground', cachedForeground);
        } else {
          root.removeProperty('--primary-foreground');
        }
      } catch {
        root.removeProperty('--primary');
        root.removeProperty('--ring');
        root.removeProperty('--primary-foreground');
      }
    };
  }, [shortCode, applyCompanyBrand]);

  const form = result?.form ?? null;
  const cs = result?.company_settings ?? null;
  const config = form?.field_config ?? {};
  const isGeneric = form?.purpose === 'generic';
  const questions = useMemo(() => parsePublicFormQuestions(form?.questions), [form?.questions]);

  const enabledFields = FIELD_ORDER.filter((k) => config[k]?.enabled);
  // Formulário genérico não cadastra cliente: os campos de cadastro, se algum
  // estiver ligado, são só complemento e nunca bloqueiam o envio (o servidor
  // também não exige).
  const isRequired = (k: FieldKey) => !isGeneric && !!config[k]?.required;

  const setAnswer = (questionId: string, value: PublicFormAnswerValue) => {
    setErrorMsg(null);
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    setAnswerError((prev) => (prev?.questionId === questionId ? null : prev));
  };
  const setUploadBusy = (questionId: string, busy: boolean) => {
    setBusyUploads((prev) => {
      if (prev.has(questionId) === busy) return prev;
      const next = new Set(prev);
      if (busy) next.add(questionId); else next.delete(questionId);
      return next;
    });
  };
  const handleUploadFile = useCallback(
    (dataUrl: string) => uploadPublicFormFile(shortCode, dataUrl),
    [shortCode],
  );

  const setValue = (k: FieldKey, v: string) => { setErrorMsg(null); setValues((prev) => ({ ...prev, [k]: v })); };

  const maskFor = (k: FieldKey, raw: string): string => {
    if (k === 'document') return cpfCnpjMask(raw);
    if (k === 'phone' || k === 'celular') return phoneMask(raw);
    if (k === 'zip_code') return cepMask(raw);
    if (k === 'state') return raw.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase();
    return raw;
  };

  // Sobe a foto ANTES do envio (edge lead-capture-upload-photo) e guarda a URL
  // pronta pra ir em fields.photo_url no submit. Se falhar e o campo for
  // OPCIONAL, o cadastro ainda pode ser enviado sem foto — perder a foto é
  // melhor do que perder o lead inteiro. Se o campo for OBRIGATÓRIO, o submit
  // é bloqueado até o upload dar certo (mesma régua de required dos outros campos).
  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite selecionar o mesmo arquivo de novo depois
    if (!file) return;

    const myGen = ++photoGenRef.current;
    setPhotoError(null);
    setPhotoUrl(null);
    setPhotoUploading(true);

    // Reencoda pro menor arquivo sem perda perceptível (também resolve HEIC de
    // iPhone, que os magic bytes da edge não reconheceriam). Nunca lança.
    const processed = await compressSelfie(file);
    if (myGen !== photoGenRef.current) return; // usuário trocou/removeu no meio do caminho

    let dataUrl: string;
    try {
      dataUrl = await fileToDataUrl(processed);
    } catch {
      setPhotoError('Não foi possível ler a foto. Tente novamente.');
      setPhotoUploading(false);
      return;
    }
    if (myGen !== photoGenRef.current) return;
    setPhotoPreview(dataUrl);

    try {
      const { data, error } = await supabaseAnon.functions.invoke('lead-capture-upload-photo', {
        body: { short_code: shortCode, photo_base64: dataUrl },
      });
      if (myGen !== photoGenRef.current) return;
      if (error) {
        let msg = 'Não foi possível enviar a foto. Tente novamente.';
        try {
          const ctx = (error as any).context;
          if (ctx && typeof ctx.json === 'function') {
            const body = await ctx.json();
            if (body?.error) msg = body.error;
          }
        } catch { /* mantém msg padrão */ }
        setPhotoError(msg);
        return;
      }
      const url = (data as any)?.photo_url;
      if (typeof url !== 'string' || !url) {
        setPhotoError('Não foi possível enviar a foto. Tente novamente.');
        return;
      }
      setPhotoUrl(url);
    } catch {
      if (myGen !== photoGenRef.current) return;
      setPhotoError('Não foi possível enviar a foto. Tente novamente.');
    } finally {
      if (myGen === photoGenRef.current) setPhotoUploading(false);
    }
  };

  const handleRemovePhoto = () => {
    photoGenRef.current++; // invalida qualquer upload em andamento
    setPhotoPreview(null);
    setPhotoUrl(null);
    setPhotoError(null);
    setPhotoUploading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || inFlight.current) return;
    setErrorMsg(null);

    setAnswerError(null);

    if (photoUploading) {
      setErrorMsg(ui.photoWaitMsg);
      return;
    }
    if (busyUploads.size > 0) {
      setErrorMsg(ui.uploadWaitMsg);
      return;
    }

    // Validação de obrigatórios no client (UX; edge revalida).
    for (const k of enabledFields) {
      if (k === 'customer_type') continue;
      if (k === 'photo_url') {
        if (isRequired(k) && !photoUrl) {
          setReviewing(false);
          setErrorMsg(ui.requiredMsg);
          requestAnimationFrame(() => document.getElementById(`lcf-${k}`)?.focus());
          return;
        }
        continue;
      }
      if (isRequired(k) && !(values[k]?.trim())) {
        setReviewing(false);
        setErrorMsg(ui.requiredMsg);
        requestAnimationFrame(() => document.getElementById(`lcf-${k}`)?.focus());
        return;
      }
    }
    // Perguntas personalizadas: mesma régua do servidor, destaca o 1º campo ruim.
    const validation = validatePublicFormAnswers(questions, answers);
    if (!validation.ok) {
      setReviewing(false);
      setAnswerError({ questionId: validation.questionId, message: validation.message });
      setErrorMsg(validation.message);
      if (validation.questionId) {
        requestAnimationFrame(() => {
          const input = document.getElementById(publicFormQuestionDomId(validation.questionId!));
          input?.scrollIntoView({ block: 'center' });
          input?.focus();
        });
      }
      return;
    }
    if (!reviewing) {
      if ((e.currentTarget as HTMLFormElement).reportValidity()) setReviewing(true);
      return;
    }
    if (form.require_consent && !consent) {
      document.getElementById("public-form-consent")?.focus();
      setErrorMsg(ui.consentMsg);
      return;
    }

    // Só envia campos habilitados. photo_url só entra se o upload teve sucesso
    // (campo opcional sem foto, ou cuja foto falhou, simplesmente não é enviado).
    const fields: Record<string, string> = {};
    for (const k of enabledFields) {
      if (k === 'customer_type') { fields.customer_type = customerType; continue; }
      if (k === 'photo_url') { if (photoUrl) fields.photo_url = photoUrl; continue; }
      const v = values[k]?.trim();
      if (v) fields[k] = v;
    }

    inFlight.current = true;
    setSubmitting(true);
    try {
      const { data, error } = await supabaseAnon.functions.invoke('lead-capture-submit', {
        body: {
          short_code: shortCode,
          request_id:requestId.current,
          fields,
          consent: form.require_consent ? consent : true,
          answers: buildAnswersPayload(questions, answers),
          honeypot: honeypotRef.current,
        },
      });
      // functions.invoke lança em status !=2xx; a msg PT-BR vem no corpo do erro.
      if (error) {
        let msg = 'Não foi possível enviar. Tente novamente.';
        try {
          const ctx = (error as any).context;
          if (ctx && typeof ctx.json === 'function') {
            const body = await ctx.json();
            if (body?.error) msg = body.error;
          }
        } catch { /* mantém msg padrão */ }
        setErrorMsg(msg);
        return;
      }
      if ((data as any)?.success) {
        setSubmitted(true);
      } else {
        setErrorMsg((data as any)?.error ?? 'Não foi possível enviar. Tente novamente.');
      }
    } catch {
      setErrorMsg('Não foi possível enviar. Tente novamente.');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Estados de tela
  // ---------------------------------------------------------------------------
  if (loading) {
    return (
      <div className="partner-forms-surface flex min-h-screen items-center justify-center bg-muted/30">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !form) {
    return (
      <CenterCard>
        <AlertCircle className="mb-3 h-12 w-12 text-muted-foreground" />
        <h1 className="text-lg font-semibold">{UI['pt-br'].notFoundTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{UI['pt-br'].notFoundBody}</p>
      </CenterCard>
    );
  }

  if (!form.is_active || form.expired) {
    return (
      <CenterCard>
        <AlertCircle className="mb-3 h-12 w-12 text-muted-foreground" />
        <h1 className="text-lg font-semibold">{ui.unavailableTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{ui.unavailableBody}</p>
      </CenterCard>
    );
  }

  if (submitted) {
    return (
      <CenterCard>
        <CheckCircle2 className="mb-3 h-14 w-14 text-emerald-600" />
        <h1 className="text-lg font-semibold">
          {isGeneric ? ui.successTitleGeneric : ui.successTitle}
        </h1>
        <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
          {form.success_message?.trim() || (isGeneric ? ui.successBodyGeneric : ui.successBody)}
        </p>
      </CenterCard>
    );
  }

  const brandName = cs?.name ?? '';
  const brandLogo = (cs?.white_label_enabled && cs?.white_label_logo_url) || cs?.logo_url || null;

  const fillingText = publicFormFillingText(lang);
  const reviewItems = [
    ...enabledFields.map(k => ({
      id: k, label: FIELD_LABELS[k], value: k === 'customer_type' ? (customerType === 'pf' ? ui.pf : ui.pj)
        : k === 'photo_url' ? (photoUrl ? fillingText.attachment : '') : values[k]?.trim() || '',
    })),
    ...questions.map(q => {
      const value = answers[q.id];
      return { id: q.id, label: q.question, value: isAnswerEmpty(value) ? ''
        : ['photo', 'file', 'signature'].includes(q.question_type) ? fillingText.attachment
        : typeof value === 'boolean' ? (value ? fillingText.yes : fillingText.no)
        : q.question_type === 'date' ? formatPublicFormDate(String(value), lang)
        : Array.isArray(value) ? value.join(', ') : String(value) };
    }),
  ];
  return <PublicFormFillingLayout title={form.title} description={form.description} brandName={brandName} brandLogo={brandLogo} language={lang}
    total={reviewItems.length} answered={reviewItems.filter(item => item.value !== '').length}
    reviewing={reviewing} onBack={() => { setReviewing(false); setErrorMsg(null); }} onSubmit={handleSubmit}
    busy={submitting} uploading={photoUploading || busyUploads.size > 0} submitLabel={isGeneric ? ui.submitGeneric : ui.submit}
    message={errorMsg} reviewItems={reviewItems}
    confirmation={form.require_consent && <label className="flex items-start gap-3"><Checkbox id="public-form-consent" checked={consent} disabled={submitting} onCheckedChange={v => setConsent(v === true)} className="mt-1" /><span className="text-sm leading-relaxed">{form.consent_text?.trim() || ui.consentFallback}</span></label>}>
    <div className="space-y-7">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue="" onChange={e => { honeypotRef.current = e.target.value; }} className="hidden" />
            {enabledFields.map((k) => {
              const req = isRequired(k);
              const labelNode = (
                <Label htmlFor={`lcf-${k}`}>
                  {FIELD_LABELS[k]}
                  {req ? <span className="ml-0.5 text-destructive">*</span> : (
                    <span className="ml-1 text-xs font-normal text-muted-foreground">{ui.optional}</span>
                  )}
                </Label>
              );

              if (k === 'customer_type') {
                return (
                  <div key={k} className="space-y-1.5">
                    <Label>{FIELD_LABELS[k]}</Label>
                    <div>
                      <LabeledSwitch
                        value={customerType}
                        onChange={(v) => setCustomerType(v)}
                        off={{ value: 'pf', label: ui.pf }}
                        on={{ value: 'pj', label: ui.pj }}
                        aria-label={FIELD_LABELS[k]}
                      />
                    </div>
                  </div>
                );
              }

              if (k === 'zip_code') {
                return (
                  <div key={k} className="space-y-1.5">
                    {labelNode}
                    <CepLookup
                      value={values.zip_code ?? ''}
                      onChange={(v) => setValue('zip_code', v)}
                      onAddressFound={(addr) => {
                        setValues((prev) => ({
                          ...prev,
                          address: addr.logradouro || prev.address,
                          neighborhood: addr.bairro || prev.neighborhood,
                          city: addr.cidade || prev.city,
                          state: addr.estado || prev.state,
                        }));
                      }}
                    />
                  </div>
                );
              }

              if (k === 'notes') {
                return (
                  <div key={k} className="space-y-1.5">
                    {labelNode}
                    <Textarea
                      id={`lcf-${k}`}
                      value={values.notes ?? ''}
                      onChange={(e) => setValue('notes', e.target.value)}
                      rows={3}
                    />
                  </div>
                );
              }

              if (k === 'photo_url') {
                return (
                  <div key={k} className="space-y-1.5">
                    {labelNode}
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handlePhotoChange}
                    />
                    {photoPreview ? (
                      <div className="relative overflow-hidden rounded-xl border">
                        <img src={photoPreview} alt="" className="h-48 w-full object-cover" />
                        {photoUploading ? (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-white">
                            <Loader2 className="h-6 w-6 animate-spin" />
                            <span className="text-xs">{ui.photoUploading}</span>
                          </div>
                        ) : (
                          <div className="absolute right-2 top-2 flex gap-1.5">
                            <Button
                              type="button"
                              size="icon"
                              variant="secondary"
                              className="h-8 w-8"
                              onClick={() => photoInputRef.current?.click()}
                              aria-label={ui.photoChange}
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="h-8 w-8"
                              onClick={handleRemovePhoto}
                              aria-label={ui.photoRemove}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full gap-2"
                        onClick={() => photoInputRef.current?.click()}
                      >
                        <Camera className="h-4 w-4" />
                        {ui.photoPick}
                      </Button>
                    )}
                    {photoError ? <p className="text-xs text-destructive">{photoError}</p> : null}
                  </div>
                );
              }

              const inputMode =
                k === 'document' || k === 'phone' || k === 'celular' ? 'numeric' : undefined;
              const type = k === 'email' ? 'email' : 'text';

              return (
                <div key={k} className="space-y-1.5">
                  {labelNode}
                  <Input
                    id={`lcf-${k}`}
                    type={type}
                    inputMode={inputMode}
                    value={values[k] ?? ''}
                    onChange={(e) => setValue(k, maskFor(k, e.target.value))}
                    required={req}
                  />
                </div>
              );
            })}

            {questions.length > 0 ? (
              <div className="space-y-4">
                {questions.map((question) => (
                  <PublicFormQuestionField
                    key={question.id}
                    uploadToken={shortCode}
                    question={question}
                    value={answers[question.id]}
                    onChange={(v) => setAnswer(question.id, v)}
                    error={answerError?.questionId === question.id ? answerError.message : null}
                    disabled={submitting}
                    lang={lang}
                    onUploadFile={handleUploadFile}
                    onBusyChange={(busy) => setUploadBusy(question.id, busy)}
                  />
                ))}
              </div>
            ) : null}

    </div>
  </PublicFormFillingLayout>;
}

function CenterCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="partner-forms-surface flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="flex w-full max-w-md flex-col items-center rounded-2xl border bg-card p-8 text-center shadow-sm">
        {children}
      </div>
    </div>
  );
}
