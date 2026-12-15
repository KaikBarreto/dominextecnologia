import { LeadCaptureNativePreview } from "@/components/forms/LeadCaptureNativeFields";
import { PUBLIC_LEAD_CAPTURE_TEXT as PUBLIC_FORM_UI } from "@/components/forms/publicLeadCaptureText";
import { useAuth } from "@/contexts/AuthContext";
import { useUserCompany } from "@/hooks/useUserCompany";
import { useFormEditorDraft } from "@/hooks/useFormEditorDraft";
import { FormDraftBar } from "@/components/forms/FormDraftBar";
import { FormExperienceConfig } from "@/components/forms/FormExperienceConfig";
import { FormFillingPreview } from "@/components/forms/FormFillingPreview";
import { PublicFormQuestionField } from "@/components/forms/PublicFormQuestionField";
import { ResponsiveModal } from "@/components/ui/ResponsiveModal";
import { normalizePresentation, presentationForQuestions, maskFormValue, type FormPresentation, type FormFormat } from "@/lib/formPresentation";
import { formExperienceText } from "@/lib/formExperienceText";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";
import { REGISTRATION_MODES } from "@/lib/formRegistration";
import { prepareRegistrationTemplate, type RegistrationTemplateState } from "@/lib/formRegistrationTemplate";
import { useFormWorkflowText } from "@/hooks/useFormWorkflowText";
import '@/components/forms/partner-forms.css';
import {FormRegistrationConfig} from '@/components/forms/FormRegistrationConfig';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Check, ChevronLeft, ChevronRight, ClipboardList, Link2, Loader2, UserPlus } from 'lucide-react';
import { FullscreenWizard, FullscreenWizardAction } from '@/components/ui/FullscreenWizard';
import { MobilePillTabs } from '@/components/mobile/MobilePillTabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { FormWizardStepper } from '@/components/ui/FormWizardStepper';
import { WizardMobileSummary } from '@/components/ui/WizardReviewChecklist';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/ui/numeric-input';
import { DateTimePicker } from '@/components/ui/DateTimePicker';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { buildPublicFormPath } from '@/utils/prettyLinks';
import {
  LEAD_CAPTURE_FIELDS,
  type LeadCaptureFieldConfig,
  type LeadCaptureFieldKey,
  type LeadCaptureForm,
  type LeadCaptureFormInput,
  type FormTarget,
} from '@/hooks/useLeadCaptureForms';
import {
  toQuestionDraft,
  usePublicFormQuestions,
  type PublicFormQuestionDraft,
} from '@/hooks/usePublicFormQuestions';
import { PublicFormQuestionsEditor } from '@/components/forms/PublicFormQuestionsEditor';
import { PUBLIC_FORM_QUESTION_TYPES } from '@/lib/publicFormQuestions';
import { fillMessage } from '@/lib/leadFormBuilderText';

const STEP_KEYS = ['form', 'customer', 'questions', 'publish'] as const;
const LAST_STEP = STEP_KEYS.length - 1;
type FormPurpose = 'lead' | 'generic';

interface LeadCaptureFormDialogProps {
  target?: FormTarget;
  initialMode?: "customer" | "supplier";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: LeadCaptureForm | null;
  /**
   * Grava o formulário e devolve o registro salvo. `formId` é o id já gravado
   * (edição, ou criação que o próprio diálogo já concluiu numa tentativa
   * anterior), `null` quando ainda precisa criar. Assim um "Salvar" que falha
   * nas perguntas e é repetido não cria o formulário em duplicata.
   */
  onSubmit: (data: LeadCaptureFormInput, formId: string | null, questions: PublicFormQuestionDraft[]) => Promise<LeadCaptureForm>;
  isLoading?: boolean;
}

function buildInitialConfig(form: LeadCaptureForm | null): LeadCaptureFieldConfig {
  const cfg = (form?.field_config as LeadCaptureFieldConfig | null) ?? null;
  const result: LeadCaptureFieldConfig = {};
  for (const key of LEAD_CAPTURE_FIELDS) {
    const existing = cfg?.[key];
    if (existing) {
      result[key] = { enabled: !!existing.enabled, required: !!existing.required };
    } else if (!form) {
      // Novo cadastro já oferece os campos padrão; só o nome é obrigatório.
      result[key] = { enabled: true, required: key === 'name' };
    } else {
      result[key] = { enabled: false, required: false };
    }
  }
  return result;
}

/** Converte ISO (com timezone) para o valor de <input type="datetime-local">. */
function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function LeadCaptureFormDialog({
  open,
  onOpenChange,
  form,
  onSubmit,
  isLoading,
  target,
  initialMode,
}: LeadCaptureFormDialogProps) {
  const { toast } = useToast();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.customers.leadFormBuilder;

  const { user } = useAuth(); const { companyId } = useUserCompany();
  const x = formExperienceText(locale);
  const [presentation,setPresentation]=useState<FormPresentation>(normalizePresentation());
  const [showPreview,setShowPreview]=useState(false); const [previewAnswers,setPreviewAnswers]=useState<Record<string,any>>({});
  const workflowText = useFormWorkflowText();
  const targeted = !!target || !!form?.customer_id || !!form?.supplier_id;
  const [discard, setDiscard] = useState(false);
  const dirty = useRef(false);
  const close = (next: boolean) => { if (next) return onOpenChange(true); if (saving) return; if (dirty.current) setDiscard(true); else onOpenChange(false); };
  const [step, setStep] = useState(0);
  const [maxStepReached, setMaxStepReached] = useState(0);
  // A mensagem de validação só aparece depois de uma tentativa de avançar.
  const [showStepError, setShowStepError] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [registrationMode,setRegistrationMode]=useState('none');
  const generated = useRef<RegistrationTemplateState>({});
  const generatedTitle = useRef<string | null>(null);
  const [registrationMapping,setRegistrationMapping]=useState<Record<string,string>>({});
  const [purpose, setPurpose] = useState<FormPurpose>('lead');
  const [showInPortal, setShowInPortal] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [expiresAt, setExpiresAt] = useState('');
  const [maxSubmissions, setMaxSubmissions] = useState('');
  const [requireConsent, setRequireConsent] = useState(true);
  const [consentText, setConsentText] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [fieldConfig, setFieldConfig] = useState<LeadCaptureFieldConfig>(buildInitialConfig(null));
  const [drafts, setDrafts] = useState<PublicFormQuestionDraft[]>([]);
  // Só vira true depois que as perguntas gravadas foram carregadas pro editor.
  // Sem isso, salvar um formulário cujas perguntas ainda não chegaram apagaria todas.
  const [draftsReady, setDraftsReady] = useState(false);
  const [saving, setSaving] = useState(false);
  // Id gravado por uma tentativa de "Salvar" que criou o formulário mas falhou depois.
  const createdFormIdRef = useRef<string | null>(null);

  const savedFormId = form?.id ?? null;
  const {
    questions: savedQuestions,
    isSuccess: questionsLoaded,
    isFetching: questionsFetching,
    isError: questionsError,
    refetch: refetchQuestions,
  } = usePublicFormQuestions(open ? savedFormId : null);

  useEffect(() => {
    if (!open) return;
    setPresentation(normalizePresentation(form?.presentation));
    setStep(0);
    setMaxStepReached(form ? LAST_STEP : 0);
    setShowStepError(false);
    setRegistrationMode(form?.registration_mode??'none');setRegistrationMapping(form?.registration_mapping??{});
    setTitle(form?.title ?? '');
    setDescription(form?.description ?? '');
    setPurpose(targeted || form?.purpose === 'generic' ? 'generic' : 'lead');
    setShowInPortal(!targeted && (form?.show_in_customer_portal ?? false));
    setIsActive(form?.is_active ?? true);
    setExpiresAt(isoToLocalInput(form?.expires_at));
    setMaxSubmissions(form?.max_submissions ? String(form.max_submissions) : '');
    setRequireConsent(form?.require_consent ?? true);
    setConsentText(form?.consent_text ?? '');
    setSuccessMessage(form?.success_message ?? '');
    setFieldConfig(targeted && !form ? {} : buildInitialConfig(form));
    setDrafts([]);
    setDraftsReady(!form);
    createdFormIdRef.current = form?.id ?? crypto.randomUUID();
    dirty.current = false;
    generated.current = {};
    generatedTitle.current = null;
    if (!form && initialMode) {
      const label = workflowText(initialMode === 'customer' ? 'Cadastrar cliente' : 'Cadastrar fornecedor');
      setTitle(label);
      if (initialMode === 'supplier') {
        const template = prepareRegistrationTemplate({ mode: 'supplier', questions: [], mapping: {}, translate: workflowText });
        setPurpose('generic'); setRegistrationMode('supplier'); setFieldConfig({});
        setRegistrationMapping(template.mapping); generated.current = template.generated;
        setDrafts(template.questions.map(q => ({ id: q.id, question: q.label, question_type: q.type as PublicFormQuestionDraft['question_type'], is_required: q.required, options: q.options, description: q.description || null })));
      }
      generatedTitle.current = label;
    }
  }, [open, form, targeted, initialMode, workflowText]);

  // Edição: carrega as perguntas gravadas UMA vez por abertura (esperando o
  // refetch terminar pra não partir de cache velho).
  useEffect(() => {
    if (!open || !form || draftsReady) return;
    if (questionsLoaded && !questionsFetching) {
      setDrafts(savedQuestions.map(toQuestionDraft));
      setDraftsReady(true);
    }
  }, [open, form, draftsReady, questionsLoaded, questionsFetching, savedQuestions]);

  const editorValue={title,description,registrationMode,registrationMapping,purpose,showInPortal,isActive,expiresAt,maxSubmissions,requireConsent,consentText,successMessage,fieldConfig,drafts,presentation};
  const restoreEditor=(v:typeof editorValue)=>{setTitle(v.title);setDescription(v.description);setRegistrationMode(v.registrationMode);setRegistrationMapping(v.registrationMapping);setPurpose(v.purpose);setShowInPortal(v.showInPortal);setIsActive(v.isActive);setExpiresAt(v.expiresAt);setMaxSubmissions(v.maxSubmissions);setRequireConsent(v.requireConsent);setConsentText(v.consentText);setSuccessMessage(v.successMessage);setFieldConfig(v.fieldConfig);setDrafts(v.drafts);setPresentation(normalizePresentation(v.presentation));dirty.current=true;};
  const draftBackup=useFormEditorDraft(editorValue,restoreEditor,user&&companyId?`form-editor:${companyId}:${user.id}:${form?.id??target?.id??initialMode??"new"}`:null,form?.updated_at??"new",open&&draftsReady);
  const journeyItems=[...LEAD_CAPTURE_FIELDS.filter(k=>fieldConfig[k]?.enabled).map(id=>({id,label:t.fieldLabels[id],required:purpose!=="generic"&&!!fieldConfig[id]?.required})),...drafts.map(q=>({id:q.id,label:q.question,required:q.is_required}))];
  const prepare = (mode: string, label: string) => {
    const next = prepareRegistrationTemplate({ mode, questions: drafts.map(q => ({ id: q.id, label: q.question, type: q.question_type, required: q.is_required, options: q.options, description: q.description || "" })), mapping: registrationMapping, generated: generated.current, translate: workflowText });
    if (next.questions.length > 100) { toast({ variant: "destructive", title: workflowText("Use até 100 perguntas. Remova perguntas antes de completar o cadastro.") }); return; }
    if (!title.trim() || title === generatedTitle.current) { const nextTitle = mode === "none" ? "" : label; setTitle(nextTitle); generatedTitle.current = nextTitle; }
    generated.current = next.generated;
    if (mode !== "none" && !form && JSON.stringify(fieldConfig) === JSON.stringify(buildInitialConfig(null))) setFieldConfig({});
    setDrafts(next.questions.map(q => ({ id: q.id, question: q.label, question_type: q.type as PublicFormQuestionDraft["question_type"], is_required: q.required, options: q.options, description: q.description || null })));
    setRegistrationMode(mode); setRegistrationMapping(next.mapping); dirty.current = true; setShowStepError(false);
  };

  const setField = (key: LeadCaptureFieldKey, patch: Partial<{ enabled: boolean; required: boolean }>) => {
    setFieldConfig((prev) => {
      const current = prev[key] ?? { enabled: false, required: false };
      const next = { ...current, ...patch };
      // required só faz sentido quando o campo está habilitado.
      if (!next.enabled) next.required = false;
      return { ...prev, [key]: next };
    });
  };

  const handleCopyLink = () => {
    if (!form?.short_code) {
      toast({
        variant: 'destructive',
        title: t.saveFirstTitle,
        description: t.saveFirstDesc,
      });
      return;
    }
    const url = `${window.location.origin}${buildPublicFormPath(form.title, form.short_code)}`;
    navigator.clipboard?.writeText(url).then(
      () => toast({ title: t.linkCopied }),
      () => toast({ title: t.linkGenerated, description: url }),
    );
  };

  const anyFieldEnabled = Object.values(fieldConfig).some((f) => f?.enabled);

  /** Mensagem de bloqueio da etapa (ou null quando pode seguir). */
  const stepError = (index: number): string | null => {
    if (index === 3 && presentation.sections.some(s=>!s.title.trim())) return x.sectionTitleError;
    if (index === 0 && !title.trim()) return t.errTitleRequired;
    if (index === 1 && purpose === 'lead' && !anyFieldEnabled) return t.errNoField;
    if (index === 2) {
      if (!draftsReady) return t.errQuestionsNotLoaded;
      if (purpose === 'generic' && !anyFieldEnabled && drafts.length === 0) return t.errNothingToAsk;
    }
    return null;
  };

  const currentError = stepError(step);
  const canNext = currentError === null;

  /** Tenta ir até `target`; para na primeira etapa com problema e mostra a mensagem dela. */
  const goToStep = (target: number) => {
    if (target <= step) {
      setStep(target);
      setShowStepError(false);
      return;
    }
    for (let i = step; i < target; i += 1) {
      if (stepError(i) !== null) {
        setStep(i);
        setShowStepError(true);
        return;
      }
    }
    setStep(target);
    setMaxStepReached((prev) => Math.max(prev, target));
    setShowStepError(false);
  };

  const handleSave = async () => {
    if (saving) return;
    for (let i = 0; i <= LAST_STEP; i += 1) {
      if (stepError(i) !== null) {
        setStep(i);
        setShowStepError(true);
        return;
      }
    }

    const cleanConfig: LeadCaptureFieldConfig = {};
    for (const key of LEAD_CAPTURE_FIELDS) {
      const f = fieldConfig[key];
      if (f?.enabled) cleanConfig[key] = { enabled: true, required: !!f.required };
    }

    const parsedMax = Number.parseInt(maxSubmissions, 10);

    setSaving(true);
    try {
      const saved = await onSubmit(
        {
          registration_mode:purpose==='generic'?registrationMode:'none',registration_mapping:purpose==='generic'?registrationMapping:{},
          title: title.trim(),
          description: description.trim() || null,
          field_config: cleanConfig,
          presentation:presentationForQuestions({...presentation,formats:Object.fromEntries(Object.entries(presentation.formats).filter(([id])=>drafts.some(q=>q.id===id&&q.question_type==="text")))},journeyItems.map(q=>q.id)),
          is_active: isActive,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          require_consent: requireConsent,
          consent_text: requireConsent ? consentText.trim() || null : null,
          max_submissions: Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : null,
          purpose: targeted ? 'generic' : purpose,
          show_in_customer_portal: !targeted && showInPortal,
          success_message: successMessage.trim() || null,
        },
        savedFormId ?? createdFormIdRef.current,
        drafts,
      );
      if (!savedFormId) createdFormIdRef.current = saved.id;

      draftBackup.clear();
      onOpenChange(false);
    } catch {
      // Os toasts de erro já saem nos hooks; o diálogo fica aberto pra tentar de novo.
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || !!isLoading;

  const steps = [
    { key: 'form', label: t.stepForm },
    { key: 'customer', label: t.tabCustomer },
    { key: 'questions', label: t.tabQuestions },
    { key: 'publish', label: t.tabPublish },
  ];

  const purposeOptions: { value: FormPurpose; icon: ReactNode; title: string; description: string }[] = [
    { value: 'lead', icon: <UserPlus className="h-5 w-5" />, title: t.purposeLeadTitle, description: t.purposeLeadCard },
    { value: 'generic', icon: <ClipboardList className="h-5 w-5" />, title: workflowText('Formulário personalizado'), description: workflowText('Crie perguntas e escolha se o envio apenas recebe respostas, cria ou atualiza um cadastro.') },
  ];

  // ── Resumo (rascunho atual): mesma peça na lateral (xl) e no rodapé (abaixo de xl) ──
  const fieldsOnCount = LEAD_CAPTURE_FIELDS.filter((key) => fieldConfig[key]?.enabled).length;
  const fieldsRequiredCount = LEAD_CAPTURE_FIELDS.filter((key) => fieldConfig[key]?.enabled && fieldConfig[key]?.required).length;
  const typeCounts = PUBLIC_FORM_QUESTION_TYPES
    .map((meta) => ({ meta, count: drafts.filter((question) => question.question_type === meta.value).length }))
    .filter((entry) => entry.count > 0);
  const expiresDate = expiresAt ? new Date(expiresAt) : null;
  const expiresText = expiresDate && !Number.isNaN(expiresDate.getTime()) ? format(expiresDate, 'dd/MM/yyyy HH:mm') : null;
  const limitValue = Number.parseInt(maxSubmissions, 10);
  const whereLabels = [t.sumWhereLink, ...(showInPortal ? [t.sumWherePortal] : [])].join(', ');

  const summaryHeading = (label: string) => (
    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
  );

  const summaryBlock = (
    <div className="space-y-6 text-base">
      <div className="space-y-2">
        <p className={cn('break-words text-lg font-semibold leading-snug', !title.trim() && 'font-normal text-muted-foreground')}>
          {title.trim() || t.sumUntitled}
        </p>
        {purpose === 'generic' ? (
          <Badge variant={registrationMode === 'none' ? 'info' : 'default'} className="gap-1">
            <ClipboardList className="h-3 w-3" />
            {registrationMode === 'none' ? t.purposeGenericTitle : workflowText(REGISTRATION_MODES[registrationMode]?.label ?? t.purposeGenericTitle)}
          </Badge>
        ) : (
          <Badge variant="default" className="gap-1">
            <UserPlus className="h-3 w-3" />
            {t.purposeLeadTitle}
          </Badge>
        )}
      </div>

      <div className="space-y-1">
        {summaryHeading(t.sumCustomerHeading)}
        <p className="font-medium">{fillMessage(t.sumFieldsOn, { n: fieldsOnCount, total: LEAD_CAPTURE_FIELDS.length })}</p>
        <p className="text-muted-foreground">
          {fillMessage(fieldsRequiredCount === 1 ? t.sumRequiredOne : t.sumRequiredMany, { n: fieldsRequiredCount })}
        </p>
      </div>

      <div className="space-y-1.5">
        {summaryHeading(t.sumQuestionsHeading)}
        {drafts.length === 0 ? (
          <p className="text-muted-foreground">{t.sumQuestionsNone}</p>
        ) : (
          <>
            <p className="font-medium">{fillMessage(drafts.length === 1 ? t.questionsOne : t.questionsMany, { n: drafts.length })}</p>
            <div className="flex flex-wrap gap-1">
              {typeCounts.map(({ meta, count }) => {
                const TypeIcon = meta.icon;
                return (
                  <Badge key={meta.value} variant="outline" className="gap-1 px-1.5 py-0 text-[11px] font-normal text-muted-foreground">
                    <TypeIcon className="h-3 w-3" />
                    {t.typeLabels[meta.value]} {count}
                  </Badge>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="space-y-1.5">
        {summaryHeading(t.sumPublishHeading)}
        <dl className="space-y-1.5">
          <div>
            <dt className="text-sm text-muted-foreground">{t.sumWhere}</dt>
            <dd className="font-medium">{whereLabels}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">{t.sumStatus}</dt>
            <dd className="font-medium">{isActive ? t.statusActive : t.statusInactive}</dd>
          </div>
          {expiresText && (
            <div>
              <dt className="text-sm text-muted-foreground">{t.sumExpires}</dt>
              <dd className="font-medium">{expiresText}</dd>
            </div>
          )}
          {Number.isFinite(limitValue) && limitValue > 0 && (
            <div>
              <dt className="text-sm text-muted-foreground">{t.sumLimit}</dt>
              <dd className="font-medium">{limitValue}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );

  const mobileSummaryLine = [
    fillMessage(drafts.length === 1 ? t.questionsOne : t.questionsMany, { n: drafts.length }),
    fillMessage(fieldsOnCount === 1 ? t.sumFieldsShortOne : t.sumFieldsShortMany, { n: fieldsOnCount }),
    showInPortal ? `${t.sumWhereLink}, ${t.sumWherePortal}` : t.sumWhereLink,
  ].join(' · ');

  const wizardFooter = (
    <div className="flex flex-col gap-2">
      {step > 0 && (
        <WizardMobileSummary title={t.sumTitle} summary={mobileSummaryLine}>
          {summaryBlock}
        </WizardMobileSummary>
      )}
      {showStepError && currentError && (
        <p className="text-right text-xs text-destructive" role="alert">
          {currentError}
        </p>
      )}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:flex-wrap sm:justify-end sm:gap-3">
        <FullscreenWizardAction
          variant="cancel"
          className="h-[3.25rem] px-3 text-base font-bold sm:h-14 sm:min-w-36 sm:px-7"
          onClick={() => (step === 0 || form ? close(false) : goToStep(step - 1))}
          disabled={busy}
        >
          {step === 0 ? t.wizardCancel : <><ChevronLeft className="mr-1 h-4 w-4" /> {t.wizardBack}</>}
        </FullscreenWizardAction>

        {step < LAST_STEP && !form ? (
          <FullscreenWizardAction
            onClick={() => goToStep(step + 1)}
            aria-disabled={!canNext}
            className="h-[3.25rem] bg-primary px-3 text-base font-bold text-primary-foreground hover:bg-primary/90 aria-disabled:opacity-50 sm:h-14 sm:min-w-48 sm:px-8"
            disabled={busy}
          >
            {t.wizardNext} <ChevronRight className="ml-1 h-4 w-4" />
          </FullscreenWizardAction>
        ) : (
          <FullscreenWizardAction
            onClick={handleSave}
            disabled={busy}
            className="h-[3.25rem] bg-primary px-3 text-base font-bold text-primary-foreground hover:bg-primary/90 sm:h-14 sm:min-w-56 sm:px-8"
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            {t.saveBtn}
          </FullscreenWizardAction>
        )}
      </div>
    </div>
  );

  const stepHeading = (label: string, intro?: string) => (
    <div className="space-y-2">
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{label}</h2>
      {intro && <p className="max-w-3xl text-base text-muted-foreground">{intro}</p>}
    </div>
  );

  const blockTitle = 'text-xl font-semibold sm:text-2xl';

  /** Linha de opção ligar/desligar: rótulo forte + explicação, interruptor à direita. */
  const optionRow = (titleText: string, descText: string, checked: boolean, onChange: (value: boolean) => void) => (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
      <div className="min-w-0">
        <p className="text-lg font-semibold leading-snug">{titleText}</p>
        <p className="mt-1 text-sm text-muted-foreground">{descText}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={titleText} />
    </div>
  );

  return (
    <>
    <FullscreenWizard
      open={open}
      onOpenChange={close}
      title={form ? t.dialogTitleEdit : t.dialogTitleNew}
      description={t.dialogDesc}
      exitLabel={t.exitLabel}
      footer={wizardFooter}
      lockBackdrop
      className="partner-forms-surface" drawerClassName="partner-forms-surface"
      overlayId="lead-capture-form-modal"
    >
      <div className="flex min-h-full flex-col" onChangeCapture={() => { dirty.current = true; }} onClickCapture={e => { if ((e.target as HTMLElement).closest('[role="switch"],[role="radio"]')) dirty.current = true; }}>
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2"><div className="min-w-0 flex-1"><FormDraftBar draft={draftBackup} language={locale}/></div><div className="flex justify-end"><Button type="button" variant="outline" size="sm" onClick={()=>setShowPreview(true)}>{x.preview}</Button></div></div>
        {targeted && <p className="mx-auto max-w-3xl pt-4 text-sm text-muted-foreground">{t.targetNote}</p>}
        {form ? <MobilePillTabs tabs={steps.map(s => ({ value: s.key, label: s.label }))} activeTab={STEP_KEYS[step]} onTabChange={key => { setStep(STEP_KEYS.indexOf(key as typeof STEP_KEYS[number])); setShowStepError(false); }} /> : <FormWizardStepper
          steps={steps}
          currentIndex={step}
          maxReachedIndex={Math.min(LAST_STEP, Math.max(maxStepReached, canNext ? step + 1 : step))}
          onStepChange={goToStep}
          ariaLabel={t.stepperAria}
          tone="contrast"
          className="sticky top-0 z-20 -mx-4 border-b bg-background px-4 pb-4 pt-4 sm:-mx-10 sm:px-10 sm:pt-6"
        />}

        <div
          className={cn(
            'mx-auto mt-8 w-full max-w-[92rem] flex-1',
            step > 0 && 'xl:grid xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start xl:gap-10',
          )}
        >
        <div
          className={cn(
            'min-w-0 space-y-7 text-[15px] sm:space-y-9 [&_input]:min-h-11 [&_input]:text-base [&_textarea]:text-base [&_[role=combobox]]:min-h-11',
          )}
        >
          {step === 0 && (
            <section className="space-y-8">
              {stepHeading(t.stepForm)}
              <div className="max-w-2xl space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="lcf-title" className="text-lg font-semibold">{t.pubTitleLabel}</Label>
                  <Input
                    id="lcf-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.pubTitlePlaceholder}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lcf-desc" className="text-lg font-semibold">{t.pubDescLabel}</Label>
                  <Textarea
                    id="lcf-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t.pubDescPlaceholder}
                    rows={3}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <p id="lcf-purpose-label" className={blockTitle}>{t.purposeLabel}</p>
                <div
                  role="radiogroup"
                  aria-labelledby="lcf-purpose-label"
                  className="grid gap-4 sm:grid-cols-2 sm:gap-6"
                >
                  {purposeOptions.filter(option => !targeted || option.value === 'generic').map((option) => {
                    const selected = purpose === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setPurpose(option.value)}
                        className={cn(
                          'flex min-w-0 items-start gap-4 rounded-2xl border bg-card p-5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:p-6',
                          selected && 'bg-primary text-primary-foreground hover:bg-primary/90 ring-1 ring-inset ring-primary',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl [&_svg]:h-6 [&_svg]:w-6',
                            selected ? 'text-primary-foreground' : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {option.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-lg font-semibold leading-snug sm:text-xl">{option.title}</span>
                          <span className={cn("mt-1.5 block text-base leading-snug", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>{option.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {purpose === 'generic' && <FormRegistrationConfig targetType={target?.type ?? (form?.customer_id ? "customer" : form?.supplier_id ? "supplier" : undefined)} mode={registrationMode} mapping={registrationMapping} questions={drafts.map(q => ({ id: q.id, label: q.question, type: q.question_type, required: q.is_required, options: q.options }))} disabled={busy || !draftsReady} onPrepare={prepare} onChange={(mode, mapping) => { setRegistrationMode(mode); setRegistrationMapping(mapping); dirty.current = true; }} />}
            </section>
          )}

          {step === 1 && (
            <section className="space-y-6">
              {stepHeading(t.tabCustomer, purpose === 'lead' ? t.customerIntro : t.customerIntroGeneric)}
              <div className="overflow-hidden rounded-xl border bg-card xl:grid xl:grid-cols-2">
                {LEAD_CAPTURE_FIELDS.map((key, idx) => {
                  const f = fieldConfig[key] ?? { enabled: false, required: false };
                  const label = t.fieldLabels[key];
                  return (
                    <div
                      key={key}
                      className={cn(
                        'flex min-w-0 items-center justify-between gap-3 px-4 py-3.5',
                        idx > 0 && 'border-t',
                        idx === 1 && 'xl:border-t-0',
                        idx % 2 === 1 && 'xl:border-l',
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate text-base font-medium">{label}</span>
                      <div className="flex shrink-0 items-center gap-4">
                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>{t.fieldShow}</span>
                          <Switch
                            checked={f.enabled}
                            onCheckedChange={(v) => setField(key, { enabled: v })}
                            aria-label={`${t.fieldShow} ${label}`}
                          />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>{t.fieldRequired}</span>
                          <Switch
                            checked={f.required}
                            disabled={!f.enabled}
                            onCheckedChange={(v) => setField(key, { required: v })}
                            aria-label={`${label}: ${t.fieldRequired}`}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-6">
              {stepHeading(t.tabQuestions)}
              {!draftsReady && questionsError ? (
                <div className="space-y-3 py-6 text-center">
                  <p className="text-sm text-muted-foreground">{t.questionsLoadError}</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => refetchQuestions()}>
                    {t.retry}
                  </Button>
                </div>
              ) : !draftsReady ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <PublicFormQuestionsEditor linkedIds={Object.values(registrationMapping)} questions={drafts} onChange={next => { dirty.current = true; setDrafts(next); setRegistrationMapping(v=>Object.fromEntries(Object.entries(v).filter(([,id])=>next.some(q=>q.id===id)))); }} />
              )}
            </section>
          )}

          {step === 3 && (
            <section className="space-y-8">
              {stepHeading(t.tabPublish)}
              <FormExperienceConfig language={locale} value={presentation} onChange={v=>{setPresentation(v);dirty.current=true;}} questions={journeyItems}/>
              {drafts.filter(q=>q.question_type==="text").length>0&&<div className="space-y-3"><h3 className="font-semibold">{x.format}</h3>{drafts.filter(q=>q.question_type==="text").map(q=><div key={q.id} className="grid gap-2 sm:grid-cols-[1fr_200px]"><Label className="self-center break-words">{q.question||x.untitled}</Label><Select value={presentation.formats[q.id]||"none"} onValueChange={format=>{setPresentation(v=>({...v,formats:{...v.formats,[q.id]:format as FormFormat}}));dirty.current=true;}}><SelectTrigger aria-label={`${x.format}: ${q.question}`}><SelectValue/></SelectTrigger><SelectContent className="partner-forms-surface">{(["none","phone","cpf","cnpj","cep"] as const).map(f=><SelectItem key={f} value={f}>{x[f]}</SelectItem>)}</SelectContent></Select></div>)}</div>}


              <div className="space-y-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:space-y-0 xl:gap-10">
                <div className="space-y-4">
                  <h3 className={blockTitle}>{t.groupWhereTitle}</h3>
                  {optionRow(t.activeTitle, t.activeDesc, isActive, setIsActive)}
                  {!targeted && optionRow(t.portalTitle, t.portalDesc, showInPortal, setShowInPortal)}
                  {form?.short_code && (
                    <Button type="button" variant="outline" onClick={handleCopyLink} className="h-12 gap-2 text-base">
                      <Link2 className="h-4 w-4" />
                      {t.copyLinkBtn}
                    </Button>
                  )}
                </div>

                <div className="space-y-4">
                  <h3 className={blockTitle}>{t.groupRulesTitle}</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="lcf-expires" className="text-base font-semibold">{t.expiresLabel}</Label>
                      {/* Opcional (expires_at vira null se vazio), por isso clearable */}
                      <DateTimePicker
                        id="lcf-expires"
                        value={expiresAt}
                        onValueChange={setExpiresAt}
                        placeholder="dd/mm/aaaa --:--"
                        clearable
                      />
                      <p className="text-sm text-muted-foreground">{t.expiresHint}</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lcf-max" className="text-base font-semibold">{t.maxLabel}</Label>
                      <NumericInput
                        id="lcf-max"
                        value={maxSubmissions}
                        onValueChange={setMaxSubmissions}
                        placeholder={t.maxPlaceholder}
                      />
                      <p className="text-sm text-muted-foreground">{t.maxHint}</p>
                    </div>
                  </div>

                  {optionRow(t.consentTitle, t.consentDesc, requireConsent, setRequireConsent)}
                  <div className="space-y-2">
                    <Label htmlFor="lcf-consent" className="text-base font-semibold">{t.consentTextLabel}</Label>
                    <Textarea
                      id="lcf-consent"
                      value={consentText}
                      onChange={(e) => setConsentText(e.target.value)}
                      placeholder={t.consentDefault}
                      rows={3}
                      disabled={!requireConsent}
                    />
                    <p className="text-sm text-muted-foreground">{t.consentHint}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <Label htmlFor="lcf-success" className={blockTitle}>{t.successLabel}</Label>
                <Textarea
                  id="lcf-success"
                  value={successMessage}
                  onChange={(e) => setSuccessMessage(e.target.value)}
                  placeholder={t.successPlaceholder}
                  maxLength={2000}
                  rows={3}
                />
                <p className="text-sm text-muted-foreground">{t.successHint}</p>
              </div>
            </section>
          )}
        </div>
        {step > 0 && (
          <aside className="sticky top-28 hidden border-l pl-8 xl:block" aria-label={t.sumTitle}>
            {summaryBlock}
          </aside>
        )}
        </div>
      </div>
    </FullscreenWizard>
    <ResponsiveModal open={showPreview} onOpenChange={setShowPreview} title={x.preview} className="partner-forms-surface sm:max-w-5xl" drawerClassName="partner-forms-surface"><FormFillingPreview title={title} description={description} presentation={presentation} questions={journeyItems} answers={previewAnswers} language={locale}>{ids=><div className="space-y-5"><LeadCaptureNativePreview config={fieldConfig} labels={t.fieldLabels} ui={PUBLIC_FORM_UI[locale] || PUBLIC_FORM_UI["pt-br"]} answers={previewAnswers} onChange={setPreviewAnswers} visibleIds={ids} generic={purpose==="generic"}/>{drafts.map((q,i)=><div key={q.id} hidden={!!ids&&!ids.includes(q.id)}><PublicFormQuestionField question={{...q,position:i}} value={previewAnswers[q.id]} onChange={value=>setPreviewAnswers(v=>({...v,[q.id]:typeof value==="string"?maskFormValue(value,presentation.formats[q.id]):value}))} format={presentation.formats[q.id]} lang={locale}/></div>)}</div>}</FormFillingPreview></ResponsiveModal>
    <AlertDialog open={discard} onOpenChange={setDiscard}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t.discardTitle}</AlertDialogTitle><AlertDialogDescription>{t.discardDescription}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t.keepEditing}</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => { draftBackup.clear(); setDiscard(false); onOpenChange(false); }}>{t.discardConfirm}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}
