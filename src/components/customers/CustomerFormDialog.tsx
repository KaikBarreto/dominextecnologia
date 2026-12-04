import { RegistrationFormLinkButton } from "@/components/forms/RegistrationFormLinkButton";
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/DatePicker';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { OriginSelectField } from '@/components/customers/OriginSelectField';
import { Loader2, Upload, Users, User, FileText, MonitorSmartphone } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyModules } from '@/hooks/useCompanyModules';
import { processImageFile } from '@/utils/imageConvert';
import { useToast } from '@/hooks/use-toast';
import { CepLookup } from '@/components/CepLookup';
import { StateCitySelector } from '@/components/StateCitySelector';
import { AddressAutocomplete } from '@/components/AddressAutocomplete';
import { phoneMask, mobileMask, cpfCnpjMask, cepMask } from '@/utils/masks';
import { CnpjDocumentInput } from '@/components/customers/CnpjDocumentInput';
import { ieDaUf, mesmaIe, cnpjBaixado, resultadoDeCampos } from '@/utils/consultaIe';
import { getErrorMessage } from '@/utils/errorMessages';
import { geocodeAddress, buildCustomerAddress } from '@/utils/geolocation';
import { useFormDraft } from '@/hooks/useFormDraft';
import { DraftResumeDialog } from '@/components/ui/DraftResumeDialog';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import type { Customer, CustomerType } from '@/types/database';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { tenantFileOptions } from '@/utils/tenantStorage';
import { CustomerPortalSettingsTab } from '@/components/customers/CustomerPortalSettingsTab';
import {
  DEFAULT_CUSTOMER_PORTAL_SETTINGS,
  useCustomerPortalSettings,
  type CustomerPortalSettings,
} from '@/hooks/useCustomerPortalSettings';
import { usePartyLabels } from '@/hooks/usePartyLabels';
import { missingRequiredPartyFields, usePartyFieldConfig } from '@/hooks/usePartyFieldConfig';
import { PartyFieldsForm } from '@/components/customers/PartyFieldsForm';
import { PartyLabelMultiSelect } from '@/components/customers/PartyLabelMultiSelect';
import { resolveCustomerMunicipalityCode } from '@/utils/customerMunicipalityCode';


const customerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter no mínimo 2 caracteres'),
  customer_type: z.enum(['pf', 'pj']),
  company_name: z.string().optional(),
  nome_fantasia: z.string().optional(),
  document: z.string().optional(),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  phone: z.string().optional(),
  celular: z.string().optional(),
  // Opt-out, não opt-in: aviso de OS é mensagem transacional que o cliente
  // final espera receber, e o "PARAR" pelo WhatsApp continua disponível.
  // O default do banco virou true; aqui precisa acompanhar, senão a tela
  // manda `false` explícito e anula o default.
  whatsapp_notifications_enabled: z.boolean().default(true),
  birth_date: z.string().optional(),
  address: z.string().optional(),
  address_number: z.string().optional(),
  complement: z.string().optional(),
  neighborhood: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip_code: z.string().optional(),
  notes: z.string().optional(),
  origin: z.string().optional(),
  label_id: z.string().optional(),
  // Dados fiscais (tomador NFS-e) — todos opcionais
  inscricao_municipal: z.string().optional(),
  inscricao_estadual: z.string().optional(),
  ibge_municipality_code: z.string().optional(),
  // Tipo de atendimento (módulo PDV e Loja). Multi-seleção de verdade: pode
  // marcar os dois, ou nenhum — não é erro de validação, ver handleSubmit.
  // Opcionais aqui de propósito: sem o módulo, o campo nem entra no reset do
  // form, e omitimos do payload final pra não sobrescrever o que já existe.
  is_service_customer: z.boolean().optional(),
  is_store_customer: z.boolean().optional(),
  credit_limit: z.preprocess(
    (value) => value === '' || value === undefined || value === null ? null : Number(String(value).replace(',', '.')),
    z.number({ invalid_type_error: 'Informe um limite válido' })
      .min(0, 'O limite não pode ser negativo')
      .max(99999999.99, 'O limite informado é muito alto')
      .refine((value) => Math.round(value * 100) === value * 100, 'Use no máximo duas casas decimais')
      .nullable(),
  ).optional(),
});

type CustomerFormData = z.infer<typeof customerSchema>;

const EMPTY_FORM: CustomerFormData = {
  name: '', customer_type: 'pj', company_name: '', nome_fantasia: '', document: '',
  email: '', phone: '', celular: '', birth_date: '', address: '', address_number: '',
  whatsapp_notifications_enabled: true,
  complement: '', neighborhood: '', city: '', state: '', zip_code: '',
  notes: '', origin: '', label_id: '', inscricao_municipal: '', inscricao_estadual: '', ibge_municipality_code: '',
  is_service_customer: true, is_store_customer: false,
  credit_limit: null,
};

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  onSubmit: (data: CustomerFormData & { street_number?: string; latitude?: number; longitude?: number }) => Promise<{ id: string }>;
  isLoading?: boolean;
  /**
   * Default do "Atende como" ao CRIAR (ignorado ao editar, que sempre lê o
   * valor real do cliente). `'servico'` é o default de hoje (OS, orçamento,
   * contrato, cadastro direto em Clientes); `'loja'` é só pro quick-create
   * de dentro do PDV. Sem efeito nenhum se a empresa não tiver o módulo
   * `pdv` — o campo nem aparece e o valor nasce do DEFAULT do banco.
   */
  defaultCustomerKind?: 'servico' | 'loja';
  canManageCreditLimit?: boolean;
}

/** Título de seção do formulário: separa blocos de campos sem virar card. */
function SecaoForm({ children }: { children: React.ReactNode }) {
  return (
    <p className="sm:col-span-2 mt-2 text-xs font-bold uppercase tracking-widest text-foreground/70 first:mt-0">
      {children}
    </p>
  );
}

export function CustomerFormDialog({
  open, onOpenChange, customer, onSubmit, isLoading, defaultCustomerKind = 'servico',
  canManageCreditLimit = false,
}: CustomerFormDialogProps) {
  const { hasModule } = useCompanyModules();
  const hasPdvModule = hasModule('pdv');
  const [activeTab, setActiveTab] = useState<'contato' | 'fiscal' | 'portal'>('contato');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [portalSettings, setPortalSettings] = useState<CustomerPortalSettings>(DEFAULT_CUSTOMER_PORTAL_SETTINGS);
  const [portalPassword, setPortalPassword] = useState('');
  const [portalPasswordConfirmation, setPortalPasswordConfirmation] = useState('');
  const [persistedCustomerId, setPersistedCustomerId] = useState<string | null>(null);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, unknown>>({});
  const [customFieldErrors, setCustomFieldErrors] = useState<string[]>([]);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [labelsInitialized, setLabelsInitialized] = useState(false);
  // Coordenadas capturadas ao escolher uma sugestão do autocomplete de endereço.
  // Se ficar null no save, tentamos geocodificar o endereço digitado (best-effort).
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const { toast } = useToast();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.customers.form;
  const tOrigins = MESSAGES[locale].app.equipment.origins;
  const { labels, labelIdsFor, setEntityLabels, isLoading: labelsLoading } = usePartyLabels();
  const selectableLabels = labels.filter((label) => label.is_active || selectedLabelIds.includes(label.id));
  const { fields: partyFields } = usePartyFieldConfig('customer');

  const isEditing = !!customer;
  const portal = useCustomerPortalSettings(
    customer?.id ?? persistedCustomerId,
    open && !!(customer?.id ?? persistedCustomerId),
  );
  const draft = useFormDraft<CustomerFormData>({ key: 'customer-form', isOpen: open, isEditing });

  const form = useForm<CustomerFormData>({
    // errorMap traduz as mensagens de validação do schema (definido em pt-br como
    // "chave" estável) para o locale ativo, sem duplicar o schema.
    resolver: zodResolver(customerSchema, {
      errorMap: (issue, ctx) => {
        if (ctx.defaultError === 'Nome deve ter no mínimo 2 caracteres') return { message: t.nameMin };
        if (ctx.defaultError === 'Email inválido') return { message: t.emailInvalid };
        return { message: ctx.defaultError };
      },
    }),
    defaultValues: EMPTY_FORM,
  });

  /**
   * Resultado da consulta de inscrição estadual (Sintegra) do último CNPJ
   * consultado. Só informativo: NUNCA sobrescreve IE já digitada.
   * `divergente` traz a IE da base e a que está na ficha; `ausente` é a
   * afirmação de que não existe IE ativa; `indisponivel` é falha de consulta
   * (inclusive limite de requisições) e não afirma nada.
   */
  const [ieAviso, setIeAviso] = useState<
    | { kind: 'divergente'; sugerida: string; uf: string; atual: string }
    | { kind: 'ausente' }
    | { kind: 'indisponivel' }
    | null
  >(null);
  /** Situação cadastral diferente de "Ativa" (Baixada/Suspensa/Inapta). */
  const [situacaoAlerta, setSituacaoAlerta] = useState<string | null>(null);

  // Save draft on form changes
  const watchedValues = form.watch();
  useEffect(() => {
    if (open && !isEditing && !draft.showResumePrompt) {
      draft.saveDraft(watchedValues);
    }
  }, [watchedValues, open, isEditing, draft.showResumePrompt]);

  useEffect(() => {
    if (open) {
      setActiveTab('contato');
      setPhotoFile(null);
      setPhotoPreview((customer as any)?.photo_url || null);
      setPersistedCustomerId(null);
      // Avisos da consulta de CNPJ são do CNPJ consultado nesta abertura.
      setIeAviso(null);
      setSituacaoAlerta(null);
      setPortalSettings(DEFAULT_CUSTOMER_PORTAL_SETTINGS);
      setPortalPassword('');
      setPortalPasswordConfirmation('');
      setCustomFieldValues((customer?.custom_fields ?? {}) as Record<string, unknown>);
      setCustomFieldErrors([]);
      setSelectedLabelIds(customer ? (labelIdsFor('customer', customer.id).length ? labelIdsFor('customer', customer.id) : customer.label_id ? [customer.label_id] : []) : []);
      setLabelsInitialized(!customer || !labelsLoading);
      // Pré-carrega coords já salvas no cliente (edição); novo cliente começa sem coords.
      const lat = (customer as any)?.latitude;
      const lng = (customer as any)?.longitude;
      setPickedCoords(
        typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null,
      );
      if (!isEditing && draft.hasDraft && draft.draftData) {
        // Draft will be applied when user accepts via DraftResumeDialog
      } else {
        // "Atende como" — ao editar, lê o valor real do cliente (sempre
        // presente desde o backfill da migration do PDV: todo cliente
        // pré-existente nasceu is_service_customer=true/is_store_customer=
        // false). Ao criar, aplica o default contextual pedido pelo caller
        // (OS/orçamento/contrato = 'servico'; PDV = 'loja'; cadastro direto
        // em Clientes não passa a prop e cai em 'servico', igual hoje).
        const kindDefaults = isEditing
          ? {
              is_service_customer: customer?.is_service_customer ?? true,
              is_store_customer: customer?.is_store_customer ?? false,
            }
          : defaultCustomerKind === 'loja'
            ? { is_service_customer: false, is_store_customer: true }
            : { is_service_customer: true, is_store_customer: false };
        form.reset({
          name: customer?.name ?? '',
          customer_type: (customer?.customer_type as CustomerType) ?? 'pj',
          company_name: (customer as any)?.company_name ?? '',
          nome_fantasia: (customer as any)?.nome_fantasia ?? '',
          document: cpfCnpjMask(customer?.document ?? ''),
          email: customer?.email ?? '',
          phone: customer?.phone ?? '',
          celular: (customer as any)?.celular ?? '',
          whatsapp_notifications_enabled: customer?.whatsapp_notifications_enabled ?? true,
          birth_date: (customer as any)?.birth_date ?? '',
          address: customer?.address ?? '',
          address_number: (customer as any)?.address_number ?? (customer as any)?.street_number ?? '',
          complement: (customer as any)?.complement ?? '',
          neighborhood: (customer as any)?.neighborhood ?? '',
          city: customer?.city ?? '',
          state: customer?.state ?? '',
          zip_code: cepMask(customer?.zip_code ?? ''),
          notes: customer?.notes ?? '',
          origin: (customer as any)?.origin ?? '',
          label_id: customer?.label_id ?? '',
          inscricao_municipal: (customer as any)?.inscricao_municipal ?? '',
          inscricao_estadual: (customer as any)?.inscricao_estadual ?? '',
          ibge_municipality_code: (customer as any)?.ibge_municipality_code ?? '',
          credit_limit: canManageCreditLimit ? customer?.credit_limit ?? null : null,
          ...kindDefaults,
        });
      }
    }
  }, [open, customer?.id]);

  useEffect(() => {
    if (!open || !customer || labelsLoading || labelsInitialized) return;
    const ids = labelIdsFor('customer', customer.id);
    setSelectedLabelIds(ids.length ? ids : customer.label_id ? [customer.label_id] : []);
    setLabelsInitialized(true);
  }, [open, customer, labelsLoading, labelsInitialized, labelIdsFor]);

  useEffect(() => {
    if (open && portal.settings) {
      setPortalSettings(portal.settings);
    }
  }, [open, portal.settings]);

  const uploadPhoto = async (): Promise<string | undefined> => {
    if (!photoFile) return undefined;
    const ext = photoFile.name.split('.').pop();
    const path = `${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('customer-photos').upload(path, photoFile, await tenantFileOptions());
    if (error) throw error;
    const { data: { publicUrl } } = supabase.storage.from('customer-photos').getPublicUrl(path);
    return publicUrl;
  };

  const handleSubmit = async (data: CustomerFormData) => {
    const missingFields = missingRequiredPartyFields(partyFields, customFieldValues);
    if (missingFields.length > 0) {
      setActiveTab('contato');
      setCustomFieldErrors(missingFields.map((field) => field.field_key));
      toast({ variant: 'destructive', title: 'Campos obrigatórios', description: 'Preencha os campos personalizados obrigatórios.' });
      return;
    }
    setCustomFieldErrors([]);
    setUploadingPhoto(true);
    try {
      if (portalSettings.passwordEnabled) {
        const needsPassword = !portalSettings.passwordConfigured || portalPassword.length > 0;
        const passwordBytes = new TextEncoder().encode(portalPassword).length;
        if (needsPassword && (portalPassword.length < 8 || passwordBytes > 72)) {
          setActiveTab('portal');
          throw new Error('A senha do portal precisa ter ao menos 8 caracteres e no máximo 72 bytes.');
        }
        if (needsPassword && portalPassword !== portalPasswordConfirmation) {
          setActiveTab('portal');
          throw new Error('A confirmação da senha do portal não confere.');
        }
      }

      const ibgeMunicipalityCode = await resolveCustomerMunicipalityCode({
        zipCode: data.zip_code,
        city: data.city,
        state: data.state,
        municipalityCode: data.ibge_municipality_code,
      }, async (cep) => {
        const { data: cepData, error } = await supabase.functions.invoke('cep-lookup', {
          body: { cep },
        });
        if (error) throw error;
        return cepData;
      }).catch((error) => {
        setActiveTab('fiscal');
        throw error;
      });

      const dataWithMunicipalityCode: CustomerFormData = {
        ...data,
        ibge_municipality_code: ibgeMunicipalityCode,
      };
      // Mantém o código resolvido no formulário caso uma etapa posterior
      // (ex.: configuração do portal) falhe e o usuário precise tentar salvar
      // novamente, sem repetir uma consulta externa desnecessária.
      if (data.ibge_municipality_code !== ibgeMunicipalityCode) {
        form.setValue('ibge_municipality_code', ibgeMunicipalityCode);
      }

      let targetCustomerId = persistedCustomerId;
      if (!targetCustomerId) {
        let photo_url: string | undefined;
        if (photoFile) {
          photo_url = await uploadPhoto();
        }

        // Coordenadas do cliente: usa o que foi escolhido no autocomplete; senão,
        // tenta geocodificar o endereço digitado (best-effort, nunca trava o cadastro).
        let coords = pickedCoords;
        if (!coords) {
          const addressStr = buildCustomerAddress({
            address: dataWithMunicipalityCode.address,
            city: dataWithMunicipalityCode.city,
            state: dataWithMunicipalityCode.state,
            zip_code: dataWithMunicipalityCode.zip_code,
          });
          if (addressStr) {
            coords = await geocodeAddress(addressStr); // retorna null em falha/timeout
          }
        }

        const cleanedData = {
          ...dataWithMunicipalityCode,
          label_id: selectedLabelIds[0] ?? null,
          custom_fields: customFieldValues,
          // Este é o gate geral do cliente. O destinatário pode ser um contato
          // adicional configurado na ficha, mesmo sem celular principal.
          whatsapp_notifications_enabled: dataWithMunicipalityCode.whatsapp_notifications_enabled,
          birth_date: dataWithMunicipalityCode.birth_date || undefined,
          // Espelha o número do endereço na coluna fiscal usada pela emissão de NFS-e.
          street_number: dataWithMunicipalityCode.address_number || undefined,
          ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
          ...(photo_url ? { photo_url } : {}),
        };
        // Sem o módulo PDV, o payload não leva estas duas chaves — nem pra
        // criar (cai no DEFAULT do banco) nem pra editar (preserva o valor
        // atual na linha, nunca sobrescreve). Isto é a prova de "formulário
        // idêntico ao de hoje" no nível do contrato de dados, não só da UI.
        const payload: Record<string, unknown> = { ...cleanedData };
        if (!hasPdvModule) {
          delete payload.is_service_customer;
          delete payload.is_store_customer;
        }
        if (!hasPdvModule || !canManageCreditLimit) delete payload.credit_limit;
        const savedCustomer = await onSubmit(payload as unknown as Parameters<typeof onSubmit>[0]);
        const savedCustomerId = savedCustomer && typeof savedCustomer === 'object'
          ? savedCustomer.id
          : undefined;
        targetCustomerId = customer?.id ?? savedCustomerId ?? null;
        if (!targetCustomerId) {
          throw new Error('O cliente foi salvo, mas o identificador não retornou para configurar o portal.');
        }
        setPersistedCustomerId(targetCustomerId);
      }

      await setEntityLabels.mutateAsync({ entityType: 'customer', entityId: targetCustomerId, labelIds: selectedLabelIds });

      const savedPortal = await portal.saveSettings({
        targetCustomerId,
        settings: portalSettings,
        password: portalSettings.passwordEnabled && portalPassword ? portalPassword : null,
      });
      setPortalSettings(savedPortal);
      setPortalPassword('');
      setPortalPasswordConfirmation('');
      draft.clearDraft();
      form.reset();
      setActiveTab('contato');
      onOpenChange(false);
    } catch (error) {
      toast({ variant: 'destructive', title: t.errorTitle, description: getErrorMessage(error) });
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Erro de validação cai sempre num campo da aba Contato (nome) — garante que
  // o usuário veja a mensagem mesmo se estiver na aba Fiscal ao salvar.
  const onInvalid = () => setActiveTab('contato');

  const portalUnavailable = !!customer && (!!portal.error || portal.isLoading);
  const footer = (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
        {t.cancel}
      </Button>
      <Button
        type="submit"
        form="customer-form"
        disabled={isLoading || uploadingPhoto || portal.isSaving || portalUnavailable || labelsLoading}
      >
        {(isLoading || uploadingPhoto || portal.isSaving) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {customer ? t.save : t.create}
      </Button>
    </div>
  );

  return (
    <ResponsiveModal
      headerActions={!customer ? <RegistrationFormLinkButton mode="customer" /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
      title={customer ? t.titleEdit : t.titleNew}
      footer={footer}
      className="sm:max-w-3xl [--primary:0_0%_10%] [--primary-foreground:0_0%_100%] [--ring:0_0%_10%] dark:[--primary:0_0%_88%] dark:[--primary-foreground:0_0%_8%] dark:[--ring:0_0%_70%]"
      bodyClassName="outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0"
    >
      <DraftResumeDialog
        open={draft.showResumePrompt}
        onResume={() => {
          if (draft.draftData) form.reset(draft.draftData);
          draft.acceptDraft();
        }}
        onDiscard={() => {
          draft.discardDraft();
          form.reset(EMPTY_FORM);
        }}
      />

      <Form {...form}>
        <form id="customer-form" onSubmit={form.handleSubmit(handleSubmit, onInvalid)} className="space-y-4">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'contato' | 'fiscal' | 'portal')}>
            <TabsList variant="underline" className="grid w-full grid-cols-3">
              <TabsTrigger variant="underline" value="contato" className="flex items-center gap-2 text-xs sm:text-sm">
                <User className="h-4 w-4" />
                {t.tabContact}
              </TabsTrigger>
              <TabsTrigger variant="underline" value="fiscal" className="flex items-center gap-2 text-xs sm:text-sm">
                <FileText className="h-4 w-4" />
                {t.tabFiscal}
              </TabsTrigger>
              <TabsTrigger variant="underline" value="portal" className="flex items-center gap-2 text-xs sm:text-sm">
                <MonitorSmartphone className="h-4 w-4" />
                Portal
              </TabsTrigger>
            </TabsList>

            {/* ===== Aba Contato — dados do dia a dia ===== */}
            <TabsContent value="contato" className="mt-4 focus-visible:ring-0 focus-visible:ring-offset-0">
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Photo upload — coluna centralizada, círculo grande acima do botão */}
                <div className="sm:col-span-2 flex flex-col items-center gap-3">
                  {photoPreview ? (
                    <img src={photoPreview} alt="" className="h-28 w-28 rounded-full object-cover border" />
                  ) : (
                    <div className="h-28 w-28 rounded-full bg-muted flex items-center justify-center border">
                      <Users className="h-10 w-10 text-muted-foreground" />
                    </div>
                  )}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const processed = await processImageFile(file);
                          setPhotoFile(processed);
                          setPhotoPreview(URL.createObjectURL(processed));
                        }
                      }}
                    />
                    <Button type="button" variant="outline" size="sm" asChild>
                      <span><Upload className="h-3 w-3 mr-1" /> {t.photo}</span>
                    </Button>
                  </label>
                </div>
                <SecaoForm>{t.formSectionIdentification}</SecaoForm>
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t.name}</FormLabel>
                    <FormControl><Input placeholder={t.namePlaceholder} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="customer_type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.type}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="pj">{t.typePj}</SelectItem>
                        <SelectItem value="pf">{t.typePf}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                {/* "Atende como" — multi-seleção de verdade (Serviço e Loja não são
                    exclusivos: a mesma refrigeração que atende o condomínio vende
                    peça no balcão pra ele). Por isso dois Checkbox, não LabeledSwitch
                    (que é pra escolha binária A-ou-B). Só existe com o módulo PDV —
                    sem ele, nem estas duas chaves entram no payload (ver handleSubmit). */}
                {hasPdvModule && (
                  <div className="sm:col-span-2 rounded-lg border bg-muted/20 px-4 py-3">
                    <p className="text-sm font-medium mb-2">{t.kindLabel}</p>
                    <div className="flex flex-wrap gap-4">
                      <FormField control={form.control} name="is_service_customer" render={({ field }) => (
                        <FormItem className="flex items-center gap-2 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value ?? false}
                              onCheckedChange={field.onChange}
                              id="customer-kind-service"
                            />
                          </FormControl>
                          <FormLabel htmlFor="customer-kind-service" className="font-normal cursor-pointer">
                            {t.kindService}
                          </FormLabel>
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="is_store_customer" render={({ field }) => (
                        <FormItem className="flex items-center gap-2 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value ?? false}
                              onCheckedChange={field.onChange}
                              id="customer-kind-store"
                            />
                          </FormControl>
                          <FormLabel htmlFor="customer-kind-store" className="font-normal cursor-pointer">
                            {t.kindStore}
                          </FormLabel>
                        </FormItem>
                      )} />
                    </div>
                  </div>
                )}
                {hasPdvModule && canManageCreditLimit && (
                  <FormField control={form.control} name="credit_limit" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Limite de fiado</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          placeholder="Sem limite liberado"
                          value={field.value ?? ''}
                          onChange={(event) => field.onChange(event.target.value)}
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">Deixe vazio para não liberar compras no fiado.</p>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                <SecaoForm>{t.formSectionContact}</SecaoForm>
                <FormField control={form.control} name="phone" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.phone}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="(00) 0000-0000"
                        value={field.value || ''}
                        onChange={(e) => field.onChange(phoneMask(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="celular" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.celular}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="(00) 00000-0000"
                        value={field.value || ''}
                        onChange={(e) => {
                          const masked = mobileMask(e.target.value);
                          field.onChange(masked);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="whatsapp_notifications_enabled" render={({ field }) => {
                  return (
                    <FormItem className="sm:col-span-2 rounded-lg border bg-muted/20 px-4 py-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 gap-3">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <WhatsAppIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <FormLabel className="text-sm font-medium">{t.whatsappOptInTitle}</FormLabel>
                            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                              {t.whatsappOptInDescription}
                            </p>
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            aria-label={t.whatsappOptInTitle}
                          />
                        </FormControl>
                      </div>
                    </FormItem>
                  );
                }} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.email}</FormLabel>
                    <FormControl><Input type="email" placeholder={t.emailPlaceholder} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <SecaoForm>{t.formSectionOther}</SecaoForm>
                <FormField control={form.control} name="birth_date" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.birthDate}</FormLabel>
                    {/* Campo opcional (z.string().optional()), por isso clearable */}
                    <FormControl>
                      <DatePicker
                        value={field.value ?? ''}
                        onValueChange={field.onChange}
                        placeholder={MESSAGES[locale].app.common.datePicker.placeholder}
                        clearable
                        clearLabel={MESSAGES[locale].app.common.clear}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="origin" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.origin}</FormLabel>
                    <FormControl>
                      <OriginSelectField
                        value={field.value || '__none__'}
                        onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                        placeholder={t.originPlaceholder}
                        searchPlaceholder={t.originSearch}
                        allowNone
                        noneValue="__none__"
                        noneLabel={t.originNone}
                        createDialogTitle={tOrigins.quickCreateTitle}
                        createNameLabel={tOrigins.quickCreateNameLabel}
                        createNamePlaceholder={tOrigins.quickCreateNamePlaceholder}
                        createColorLabel={tOrigins.quickCreateColorLabel}
                        createIconLabel={tOrigins.quickCreateIconLabel}
                        createSubmitLabel={tOrigins.quickCreateSubmit}
                        createCancelLabel={tOrigins.quickCreateCancel}
                        createAriaLabel={tOrigins.createAriaLabel}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormItem>
                  <FormLabel>Etiquetas</FormLabel>
                  <PartyLabelMultiSelect labels={selectableLabels} value={selectedLabelIds} onValueChange={(ids) => { setSelectedLabelIds(ids); setLabelsInitialized(true); }} disabled={labelsLoading} />
                </FormItem>
                <PartyFieldsForm entityType="customer" values={customFieldValues} onChange={setCustomFieldValues} errors={customFieldErrors} />
                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t.notes}</FormLabel>
                    <FormControl><Textarea placeholder={t.notesPlaceholder} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </TabsContent>

            {/* ===== Aba Fiscal — dados do tomador para NFS-e ===== */}
            <TabsContent value="fiscal" className="mt-4 focus-visible:ring-0 focus-visible:ring-offset-0">
              <p className="text-xs text-muted-foreground mb-4">
                {t.fiscalHint}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField control={form.control} name="company_name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.razaoSocial}</FormLabel>
                    <FormControl><Input placeholder={t.razaoSocialPlaceholder} {...field} value={field.value || ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="nome_fantasia" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.nomeFantasia}</FormLabel>
                    <FormControl><Input placeholder={t.nomeFantasiaPlaceholder} {...field} value={field.value || ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="document" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.document}</FormLabel>
                    <FormControl>
                      <CnpjDocumentInput
                        value={field.value || ''}
                        // Tela com campo de Inscrição Estadual: aqui o
                        // resultado é exibido e gravado, então vale gastar a
                        // cota da consulta (3/min por IP).
                        buscarIe
                        onChange={(v) => {
                          field.onChange(v);
                          // Documento mudou: os avisos do CNPJ anterior não valem mais.
                          setIeAviso(null);
                          setSituacaoAlerta(null);
                        }}
                        placeholder="000.000.000-00"
                        onDataFound={(d) => {
                          // Sobrescreve campos fiscais/endereço com o oficial, mas só quando o dado veio preenchido
                          if (d.razaoSocial) form.setValue('company_name', d.razaoSocial);
                          if (d.nomeFantasia) form.setValue('nome_fantasia', d.nomeFantasia);
                          if (d.email) form.setValue('email', d.email);
                          if (d.phone) form.setValue('phone', phoneMask(d.phone));
                          if (d.zipCode) {
                            const c = d.zipCode.replace(/\D/g, '');
                            form.setValue('zip_code', c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);
                          }
                          if (d.address) form.setValue('address', d.address);
                          if (d.addressNumber) form.setValue('address_number', d.addressNumber);
                          if (d.complement) form.setValue('complement', d.complement);
                          if (d.neighborhood) form.setValue('neighborhood', d.neighborhood);
                          if (d.city) form.setValue('city', d.city);
                          if (d.state) form.setValue('state', d.state);
                          // Nome: só preenche se estiver vazio (não apaga o apelido que o usuário digitou)
                          const currentName = (form.getValues('name') || '').trim();
                          if (!currentName) form.setValue('name', d.nomeFantasia || d.razaoSocial || '');

                          // ── Inscrição estadual (Sintegra) ──────────────────
                          // Regras em src/utils/consultaIe.ts. Resumo:
                          // só preenche IE VAZIA, só com inscrição ATIVA da UF
                          // do cadastro (IE de outra UF é rejeição 234), e
                          // divergência nunca sobrescreve o que foi digitado.
                          const ieRes = resultadoDeCampos({
                            inscricoes: d.inscricoesEstaduais,
                            situacaoCadastral: d.situacaoCadastral,
                            indisponivel: d.ieIndisponivel,
                          });
                          // UF do form; se ainda estiver vazia, a que a própria
                          // consulta devolveu (o setValue acima já aplicou).
                          const ufAlvo = ((form.getValues('state') || '') || d.state || '').trim();
                          const achada = ieDaUf(ieRes, ufAlvo);
                          const ieAtual = (form.getValues('inscricao_estadual') || '').trim();

                          if (!ieAtual) {
                            if (achada) {
                              form.setValue('inscricao_estadual', achada.inscricao_estadual);
                              setIeAviso(null);
                            } else if (ieRes.success && (ieRes.inscricoes?.length ?? 0) === 0) {
                              // Afirmação de ausência (≠ falha de consulta).
                              setIeAviso({ kind: 'ausente' });
                            } else if (!ieRes.success) {
                              setIeAviso({ kind: 'indisponivel' });
                            } else {
                              setIeAviso(null);
                            }
                          } else if (achada && !mesmaIe(ieAtual, achada.inscricao_estadual)) {
                            setIeAviso({
                              kind: 'divergente',
                              sugerida: achada.inscricao_estadual,
                              uf: achada.uf,
                              atual: ieAtual,
                            });
                          } else {
                            setIeAviso(null);
                          }

                          // CNPJ não-ativo: emitir nota contra ele é recusa certa.
                          setSituacaoAlerta(
                            cnpjBaixado(ieRes) ? (d.situacaoCadastral ?? '').trim() : null,
                          );
                        }}
                      />
                    </FormControl>
                    {/* Situação cadastral diferente de "Ativa": aviso em
                        vermelho, porque nota contra CNPJ assim é recusada. */}
                    {situacaoAlerta && (
                      <p className="text-xs font-medium text-destructive">
                        {t.documentLookup.situacaoAlerta.replace('{situacao}', situacaoAlerta)}
                      </p>
                    )}
                    {/* IE do Sintegra diverge da digitada: informa e oferece a
                        troca, sem sobrescrever nada por conta própria. */}
                    {ieAviso?.kind === 'divergente' && (
                      <div className="space-y-0.5">
                        <p className="text-xs text-muted-foreground">
                          {t.documentLookup.ieDivergente
                            .replace('{ie}', ieAviso.sugerida)
                            .replace('{uf}', ieAviso.uf)
                            .replace('{atual}', ieAviso.atual)}
                        </p>
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto p-0 text-xs"
                          onClick={() => {
                            form.setValue('inscricao_estadual', ieAviso.sugerida);
                            setIeAviso(null);
                          }}
                        >
                          {t.documentLookup.ieUsarSintegra}
                        </Button>
                      </div>
                    )}
                    {ieAviso?.kind === 'ausente' && (
                      <p className="text-xs text-muted-foreground">{t.documentLookup.ieAusente}</p>
                    )}
                    {ieAviso?.kind === 'indisponivel' && (
                      <p className="text-xs text-muted-foreground">
                        {t.documentLookup.ieIndisponivel}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="inscricao_municipal" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.inscricaoMunicipal}</FormLabel>
                    <FormControl><Input placeholder={t.inscricaoMunicipalPlaceholder} {...field} value={field.value || ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="inscricao_estadual" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.inscricaoEstadual}</FormLabel>
                    <FormControl><Input placeholder={t.inscricaoEstadualPlaceholder} {...field} value={field.value || ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t.fiscalEmail}</FormLabel>
                    <FormControl><Input type="email" placeholder={t.emailPlaceholder} {...field} value={field.value || ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="sm:col-span-2 pt-2 text-sm font-medium text-muted-foreground">
                  {t.fiscalAddress}
                </div>
                <FormField control={form.control} name="zip_code" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.zipCode}</FormLabel>
                    <FormControl>
                      <CepLookup
                        value={field.value || ''}
                        onChange={(value) => {
                          const previousCep = (field.value || '').replace(/\D/g, '');
                          const nextCep = value.replace(/\D/g, '');
                          field.onChange(value);
                          if (previousCep !== nextCep) {
                            form.setValue('ibge_municipality_code', '');
                          }
                        }}
                        onAddressFound={(addr) => {
                          if (addr.logradouro) form.setValue('address', addr.logradouro);
                          if (addr.bairro) form.setValue('neighborhood', addr.bairro);
                          if (addr.cidade) form.setValue('city', addr.cidade);
                          if (addr.estado) form.setValue('state', addr.estado);
                          // Código IBGE resolvido automaticamente pelo CEP — nunca exposto ao usuário
                          if (addr.ibge) form.setValue('ibge_municipality_code', addr.ibge);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="address" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.street}</FormLabel>
                    <FormControl>
                      <AddressAutocomplete
                        value={field.value || ''}
                        onChange={(v) => {
                          // Digitação manual invalida a coord da sugestão anterior;
                          // o save re-geocodifica o endereço final.
                          setPickedCoords(null);
                          field.onChange(v);
                        }}
                        onAddressSelected={(addr) => {
                          if (typeof addr.lat === 'number' && typeof addr.lng === 'number') {
                            setPickedCoords({ lat: addr.lat, lng: addr.lng });
                          }
                          if (addr.logradouro) form.setValue('address', addr.logradouro);
                          if (addr.numero) form.setValue('address_number', addr.numero);
                          if (addr.bairro) form.setValue('neighborhood', addr.bairro);
                          if (addr.cidade) form.setValue('city', addr.cidade);
                          if (addr.estado) form.setValue('state', addr.estado);
                          if (addr.cep) {
                            const c = addr.cep.replace(/\D/g, '');
                            form.setValue('zip_code', c.length > 5 ? `${c.slice(0,5)}-${c.slice(5)}` : c);
                            form.setValue('ibge_municipality_code', '');
                          }
                        }}
                        placeholder={t.streetPlaceholder}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="address_number" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.number}</FormLabel>
                    <FormControl><Input placeholder={t.numberPlaceholder} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="complement" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.complement}</FormLabel>
                    <FormControl><Input placeholder={t.complementPlaceholder} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="neighborhood" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t.neighborhood}</FormLabel>
                    <FormControl><Input placeholder={t.neighborhoodPlaceholder} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div>
                  <FormLabel>{t.stateCity}</FormLabel>
                  <StateCitySelector
                    selectedState={form.watch('state') || ''}
                    selectedCity={form.watch('city') || ''}
                    onStateChange={(v) => {
                      form.setValue('state', v);
                      form.setValue('city', '');
                      form.setValue('ibge_municipality_code', '');
                    }}
                    onCityChange={(v, ibgeCode) => {
                      form.setValue('city', v);
                      if (ibgeCode) form.setValue('ibge_municipality_code', ibgeCode);
                    }}
                  />
                </div>
                {/* ibge_municipality_code é preenchido automaticamente pelo CEP ou pelo
                    StateCitySelector — não é exposto ao usuário como campo editável */}
              </div>
            </TabsContent>

            <TabsContent value="portal" className="mt-4 focus-visible:ring-0 focus-visible:ring-offset-0">
              <CustomerPortalSettingsTab
                settings={portalSettings}
                onSettingsChange={setPortalSettings}
                password={portalPassword}
                onPasswordChange={setPortalPassword}
                passwordConfirmation={portalPasswordConfirmation}
                onPasswordConfirmationChange={setPortalPasswordConfirmation}
                isEditing={isEditing}
                isLoading={isEditing && portal.isLoading}
                error={isEditing ? portal.error : null}
                onRetry={() => { void portal.refetch(); }}
              />
            </TabsContent>
          </Tabs>
        </form>
      </Form>
    </ResponsiveModal>
  );
}
