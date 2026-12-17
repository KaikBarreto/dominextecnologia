import { CompanyOriginDetails } from "@/components/admin/CompanyOriginDetails";
import { CompanyBillingStatus } from "@/components/admin/CompanyBillingStatus";
import { CompanyReferralInfo } from "@/components/admin/CompanyReferralInfo";
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { deleteCompanyAsAdmin } from '@/lib/adminDeleteCompany';
import { ArrowLeft, Edit, Trash2, AlertTriangle, Loader2, Pencil, X, Check, XCircle, Package, Users, RefreshCw, Handshake, Settings2 } from 'lucide-react';
import { SelfServiceBadge } from '@/components/admin/company-lead/SelfServiceBadge';
import { LeadWhatsAppButton } from '@/components/admin/company-lead/LeadWhatsAppButton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MobilePillTabs } from '@/components/mobile/MobilePillTabs';
import { useIsMobile } from '@/hooks/use-mobile';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useState } from 'react';
import CompanyFormModal from '@/components/admin/CompanyFormModal';
import { useCancelSubscription } from '@/hooks/useCancelSubscription';
import { CompanyActivityTab } from '@/components/admin/CompanyActivityTab';
import { SubscriptionHistoryTab } from '@/components/admin/SubscriptionHistoryTab';
import { CompanyPaymentsTab } from '@/components/admin/CompanyPaymentsTab';
import { cn } from '@/lib/utils';
import { cpfCnpjMask, phoneMask } from '@/utils/masks';
import { AdminNfseTierControl } from '@/components/admin/AdminNfseTierControl';
import { AdminWhatsappTierControl } from '@/components/admin/AdminWhatsappTierControl';
import { normalizeCompanySegments } from '@/utils/companySegments';
import { SegmentBadges } from '@/components/SegmentBadge';
import { useSubscriptionModules } from '@/components/admin/ModuleGrid';
import { useCompanyOrigins } from '@/hooks/useCompanyOrigins';
import { OriginBadge } from '@/components/admin/OriginBadge';
import { useAffiliate } from '@/hooks/useAffiliateData';
import { getEffectiveSubscriptionValue } from '@/utils/subscriptionPricing';
import { CompanyTutorialSuccessTab } from '@/components/admin/CompanyTutorialSuccessTab';
import { useAdminCompanySubscriptionPromotions } from '@/hooks/useAdminCompanySubscriptionPromotions';
import {
  calculatePromotionalMonthlyValue,
  remainingPromotionCycles,
} from '@/lib/subscriptionPromotions';

export default function AdminCompanyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  // Aba 'pagamentos' foi absorvida pela 'info' (histórico inline) — link antigo cai em 'info'.
  const rawTab = searchParams.get('tab') || 'info';
  const activeTab = ['info', 'plano', 'atividade', 'sucesso'].includes(rawTab) ? rawTab : 'info';
  const [showEdit, setShowEdit] = useState(false);
  const [editInitialTab, setEditInitialTab] = useState<'basic' | 'commercial'>('basic');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [showCancelSubscriptionDialog, setShowCancelSubscriptionDialog] = useState(false);
  const cancelSubscription = useCancelSubscription();
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notesValue, setNotesValue] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  const { data: company, isLoading, refetch } = useQuery({
    queryKey: ['admin-company', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('companies').select('*').eq('id', id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Master user (first user with admin role or first created)
  const { data: masterUser } = useQuery({
    queryKey: ['admin-company-master-user', id],
    queryFn: async () => {
      // Try admin role first
      const { data } = await supabase
        .from('profiles')
        .select('full_name, user_id')
        .eq('company_id', id!)
        .order('created_at', { ascending: true })
        .limit(1)
        .single();
      return data;
    },
    enabled: !!id,
  });

  // Origem: catálogo pelo hook compartilhado (a query antiga casava por nome
  // EXATO e, quando não casava, cuspia o texto cru na tela). Resolução única em
  // `resolveOrigin` — ver src/utils/companyOriginCatalog.ts.
  const { origins: originCatalog } = useCompanyOrigins();

  // Vendedor (salesperson_id) — nome via view enxuta.
  const { data: salesTeam } = useQuery({
    queryKey: ['company-sales-team', company?.salesperson_id],
    queryFn: async () => {
      const ids = [company?.salesperson_id].filter(Boolean) as string[];
      if (ids.length === 0) return {} as Record<string, string>;
      const { data } = await supabase.from('salespeople_basic').select('id, name').in('id', ids);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { if (s?.id) map[s.id] = s.name; });
      return map;
    },
    enabled: !!company && !!company.salesperson_id,
  });

  const salespersonName = company?.salesperson_id ? (salesTeam?.[company.salesperson_id] || null) : null;

  // Afiliado vinculado (Programa de Afiliados) — só busca quando a empresa tem
  // affiliate_id. useAffiliate aceita uuid ou slug; aqui é sempre uuid (coluna
  // companies.affiliate_id).
  const { data: companyAffiliate } = useAffiliate(company?.affiliate_id ?? undefined);
  const companySegments = normalizeCompanySegments(company?.segments, company?.segment);

  // ===== Recorrência automática (Asaas) =====
  // Presença de companies.asaas_subscription_id => há renovação automática ativa.
  // Tipo pelo id: só a ASSINATURA tem prefixo estável (`sub_`). A autorização de
  // Pix Automático vem como UUID, NÃO como `aut_*` (provado em 2026-09-19 na
  // autorização real 01cf93fd-...). Por isso identificamos `sub_` positivamente e
  // tratamos o resto como Pix Automático — o contrário rotulava errado.
  const asaasSubscriptionId = company?.asaas_subscription_id ?? null;
  const hasRecurrence = !!asaasSubscriptionId;
  const recurrenceLabel = (() => {
    if (!asaasSubscriptionId) return 'Sem recorrência vinculada';
    if (asaasSubscriptionId.startsWith('sub_')) return 'Recorrência cadastrada';
    return 'Autorização Pix cadastrada';
  })();

  // ===== Módulos do Plano (empresa arbitrária vista no admin) =====
  // Catálogo de módulos ativos (name/description/price/sort_order).
  const { data: catalogModules, isLoading: modulesCatalogLoading } = useSubscriptionModules();

  // Planos ativos — pra resolver o nome amigável e os included_modules do plano da empresa.
  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ['admin-subscription-plans'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select('code, name, included_modules, max_users')
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  // Addons avulsos da empresa (company_modules — sem coluna removed_at neste schema).
  const { data: companyAddons, isLoading: addonsLoading } = useQuery({
    queryKey: ['admin-company-modules', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('company_modules')
        .select('module_code')
        .eq('company_id', id!);
      if (error) throw error;
      return (data || []).map((r) => r.module_code);
    },
    enabled: !!id,
  });

  const {
    data: activePromotions = [],
    isLoading: promotionsLoading,
    isError: promotionsError,
  } = useAdminCompanySubscriptionPromotions(id, !!id);

  const modulesLoading = modulesCatalogLoading || plansLoading || addonsLoading;

  // Plano da empresa + rótulo amigável.
  const companyPlan = plans?.find((p) => p.code === company?.subscription_plan) || null;
  const planLabel = companyPlan?.name
    || (company?.subscription_plan === 'personalizado' ? 'Personalizado' : company?.subscription_plan || 'Não definido');

  // Codes inclusos no plano — só contam se assinatura ativa/testando (igual ao gating real).
  const planIncluded = (() => {
    const raw = companyPlan?.included_modules;
    if (!Array.isArray(raw)) return [] as string[];
    return raw.filter((c): c is string => typeof c === 'string');
  })();
  const planCountsAsActive = company?.subscription_status === 'active' || company?.subscription_status === 'testing';
  const planCodes = planCountsAsActive ? planIncluded : [];
  const addonCodes = companyAddons || [];
  const allCodes = new Set([...planCodes, ...addonCodes]);

  // Cruza com o catálogo pra ter name/description/price; ordena por sort_order.
  const contractedModules = (catalogModules || [])
    .filter((m) => allCodes.has(m.code))
    .map((m) => ({ ...m, fromPlan: planCodes.includes(m.code) }))
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const extraUsersPromotion = activePromotions.find(promotion => promotion.scope_type === 'extra_users');
  const normalMonthlyValue = Number(company?.subscription_value) || 0;
  const promotionalMonthlyValue = calculatePromotionalMonthlyValue(normalMonthlyValue, activePromotions);

  // Mesma RPC da lista (admin_delete_company): confere permissão no servidor e
  // apaga todo o tenant em transação. Nunca DELETE direto em `companies`.
  const deleteMutation = useMutation({
    mutationFn: async () => {
      await deleteCompanyAsAdmin(id!);
    },
    onSuccess: () => {
      toast({ title: 'Empresa excluída' });
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      navigate('/admin/empresas');
    },
    onError: () => toast({ variant: 'destructive', title: 'Erro ao excluir' }),
  });

  const handleSaveNotes = async () => {
    if (!id) return;
    setIsSavingNotes(true);
    try {
      assertRowsAffected(
        await supabase.from('companies').update({ notes: notesValue || null }, { count: 'exact' }).eq('id', id),
        'update',
      );
      toast({ title: 'Observações salvas!' });
      setIsEditingNotes(false);
      refetch();
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao salvar' });
    } finally {
      setIsSavingNotes(false);
    }
  };

  if (isLoading || !company) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Header — back + actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button variant="ghost" size={isMobile ? 'sm' : 'default'} onClick={() => navigate('/admin/empresas')} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> {isMobile ? 'Voltar' : 'Voltar para Empresas'}
        </Button>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            variant="edit-ghost"
            size={isMobile ? 'sm' : 'default'}
            className="gap-1.5"
            onClick={() => {
              setEditInitialTab('basic');
              setShowEdit(true);
            }}
          >
            <Edit className="h-4 w-4" /> {!isMobile && 'Editar'}
          </Button>
          {hasRecurrence && (
            <Button
              variant="destructive-ghost"
              size={isMobile ? 'sm' : 'default'}
              className="gap-1.5"
              onClick={() => setShowCancelSubscriptionDialog(true)}
            >
              <XCircle className="h-4 w-4" /> {!isMobile && 'Cancelar recorrência'}
            </Button>
          )}
          <Button variant="destructive-ghost" size={isMobile ? 'sm' : 'default'} className="gap-1.5" onClick={() => setShowDeleteDialog(true)}>
            <Trash2 className="h-4 w-4" /> {!isMobile && 'Excluir'}
          </Button>
        </div>
      </div>

      {/* Title */}
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-3xl font-bold truncate">{company.name}</h1>
          <SelfServiceBadge company={company} />
        </div>
        <p className="text-sm text-muted-foreground break-all">{company.email}</p>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(tab) => setSearchParams({ tab })}>
        {isMobile ? (
          <MobilePillTabs
            variant="underline"
            tabs={[
              { value: 'info', label: 'Informações' },
              { value: 'plano', label: 'Plano e cobrança' },
              { value: 'atividade', label: 'Atividade' },
              { value: 'sucesso', label: 'Sucesso' },
            ]}
            activeTab={activeTab}
            onTabChange={(tab) => setSearchParams({ tab })}
          />
        ) : (
          <TabsList variant="underline">
            <TabsTrigger variant="underline" value="info">Informações</TabsTrigger>
            <TabsTrigger variant="underline" value="plano">Plano e cobrança</TabsTrigger>
            <TabsTrigger variant="underline" value="atividade">Atividade</TabsTrigger>
            <TabsTrigger variant="underline" value="sucesso">Sucesso</TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="info" className="mt-4">
      {/* Info cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Informações Gerais</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">CNPJ/CPF</span>
                <p className="font-medium">{company.cnpj ? cpfCnpjMask(company.cnpj) : 'N/A'}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Telefone</span>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="font-medium">{company.phone ? phoneMask(company.phone) : 'N/A'}</p>
                  {company.phone && (
                    <LeadWhatsAppButton
                      company={company}
                      variant="full"
                      className="h-7 px-2 text-xs"
                      invalidateKeys={[['admin-company', id]]}
                    />
                  )}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Email</span>
                <p className="font-medium break-all">{company.email || 'N/A'}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Responsável</span>
                <p className="font-medium">{company.contact_name || masterUser?.full_name || 'N/A'}</p>
              </div>
            </div>
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Endereço</span>
              <p className="font-medium">{company.address || 'N/A'}</p>
            </div>
            <div className="border-t pt-3 mt-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Data de Cadastro</span>
                  <p className="font-medium">
                    {company.created_at ? format(new Date(company.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : 'N/A'}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground uppercase tracking-wider">Origem</span><CompanyOriginDetails companyId={company.id} origin={company.origin} /></div>
                  <div className="mt-0.5 flex items-center gap-2 min-w-0">
                    <OriginBadge
                      name={company.origin}
                      origins={originCatalog}
                      className="text-xs"
                      iconClassName="h-3 w-3"
                      emptyFallback={<p className="font-medium">N/A</p>}
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Segmentos</span>
                  {companySegments.length > 0 ? (
                    <SegmentBadges segments={companySegments} className="mt-1" />
                  ) : (
                    <p className="font-medium">N/A</p>
                  )}
                </div>
              </div>
            </div>
            <div className="border-t pt-3 mt-3">
              <div className={cn('grid gap-4', company.affiliate_id ? 'grid-cols-2' : 'grid-cols-1')}>
                <div className="min-w-0">
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Vendedor</span>
                  <p className="font-medium truncate">{salespersonName || 'N/A'}</p>
                </div>
                {/* Afiliado só aparece quando a venda tem um vinculado — "N/A"
                    aqui poluiria um conceito que não se aplica à maioria das
                    vendas (diretas/por vendedor). */}
                {company.affiliate_id && (
                  <div className="min-w-0">
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">Afiliado</span>
                    <p className="font-medium min-w-0">
                      {companyAffiliate ? (
                        <Link
                          to={`/admin/afiliados/${company.affiliate_id}`}
                          className="inline-flex items-center gap-1.5 min-w-0 text-primary hover:underline"
                        >
                          <Handshake className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{companyAffiliate.name}</span>
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Carregando...</span>
                      )}
                    </p>
                  </div>
                )}
              </div>
            </div>
            {/* Notes */}
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Observações</span>
              {isEditingNotes ? (
                <div className="space-y-2 mt-1">
                  <Textarea value={notesValue} onChange={(e) => setNotesValue(e.target.value)} placeholder="Adicione observações..." className="resize-none text-sm" rows={3} autoFocus />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleSaveNotes} disabled={isSavingNotes} className="h-7 px-2 gap-1">
                      {isSavingNotes ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />} Salvar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setIsEditingNotes(false)} className="h-7 px-2 gap-1">
                      <X className="h-3 w-3" /> Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-1">
                  <p className="font-medium text-sm">{company.notes || 'Nenhuma'}</p>
                  <button onClick={() => { setNotesValue(company.notes || ''); setIsEditingNotes(true); }} className="p-1 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground" title="Editar">
                    <Pencil className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Informações Financeiras</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Status</span>
                <div className="mt-0.5">
                  <Badge className={cn('text-xs text-white border-0',
                    company.subscription_status === 'active' ? 'bg-emerald-500 hover:bg-emerald-500'
                      : company.subscription_status === 'testing' ? 'bg-amber-500 hover:bg-amber-500'
                      : company.subscription_status === 'pending_payment' ? 'bg-amber-500 hover:bg-amber-500'
                      : 'bg-rose-500 hover:bg-rose-500'
                  )}>
                    {company.subscription_status === 'active' ? 'Ativo'
                      : company.subscription_status === 'testing' ? 'Testando'
                      : company.subscription_status === 'pending_payment' ? 'Pagamento Pendente'
                      : 'Desativado'}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Plano</span>
                <p className="font-medium capitalize">{company.subscription_plan || 'N/A'}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Valor Mensal</span>
                <p className="font-semibold text-lg text-primary">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(getEffectiveSubscriptionValue(company))}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Ciclo</span>
                <p className="font-medium">{company.billing_cycle === 'yearly' ? 'Anual' : 'Mensal'}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">LTV (Lifetime Value)</span>
                <p className="font-semibold text-lg">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(company.ltv || 0)}
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Nível NFS-e</span>
                <AdminNfseTierControl companyId={id!} currentTier={company.nfse_tier ?? 1} />
              </div>
              <div>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Nível WhatsApp</span>
                <AdminWhatsappTierControl companyId={id!} currentTier={company.whatsapp_tier ?? 1} />
              </div>
            </div>
            <div className="border-t pt-3 mt-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Vencimento</span>
                  <p className="font-medium">
                    {company.subscription_expires_at ? format(new Date(company.subscription_expires_at), 'dd/MM/yyyy', { locale: ptBR }) : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Usuários</span>
                  <p className="font-medium">{company.max_users || 5}</p>
                </div>
              </div>
            </div>
            {/* Recorrência automática (Asaas) */}
            <div className="border-t pt-3 mt-3">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Recorrência</span>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {hasRecurrence ? (
                  <Badge className="text-xs text-white border-0 bg-slate-600 hover:bg-slate-600 gap-1">
                    <RefreshCw className="h-3 w-3" />
                    {recurrenceLabel}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs gap-1">
                    <RefreshCw className="h-3 w-3" />
                    {recurrenceLabel}
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground">
                  {company.billing_cycle === 'yearly' ? 'Anual' : 'Mensal'}
                  {company.subscription_expires_at
                    ? ` · vence ${format(new Date(company.subscription_expires_at), 'dd/MM/yyyy', { locale: ptBR })}`
                    : ''}
                </span>
              </div>
              {hasRecurrence && (
                <Button
                  variant="destructive-ghost"
                  size="sm"
                  className="gap-1.5 mt-2 h-7 px-2"
                  onClick={() => setShowCancelSubscriptionDialog(true)}
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancelar recorrência
                </Button>
              )}
            </div>
            <CompanyReferralInfo companyId={company.id} />
          </CardContent>
        </Card>
      </div>

      {/* Módulos do Plano */}
      <Card className="mt-6">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Módulos do Plano
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => {
              setEditInitialTab('commercial');
              setShowEdit(true);
            }}
          >
            <Settings2 className="h-4 w-4" />
            Gerenciar módulos
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Resumo: Plano + Usuários */}
          <div className="flex flex-wrap gap-3 items-center p-3 rounded-lg bg-muted/30 border">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Plano:</span>
              <Badge className="bg-primary text-primary-foreground capitalize">{planLabel}</Badge>
            </div>
            <div className="h-4 w-px bg-border hidden sm:block" />
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Usuários:</span>
              <span className="font-semibold">{company.max_users || 5}</span>
              {extraUsersPromotion && (
                <Badge className="border-0 bg-amber-500 text-xs text-white hover:bg-amber-500">
                  {extraUsersPromotion.promotional_unit_price === 0
                    ? `Usuários grátis por ${remainingPromotionCycles(extraUsersPromotion)} cobranças`
                    : `${extraUsersPromotion.promotional_unit_price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/usuário por ${remainingPromotionCycles(extraUsersPromotion)} cobranças`}
                </Badge>
              )}
            </div>
          </div>

          {promotionsError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border p-3">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Condições promocionais indisponíveis</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  Recarregue a ficha antes de alterar módulos ou usuários desta empresa.
                </p>
              </div>
            </div>
          )}

          {promotionsLoading ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : activePromotions.length > 0 ? (
            <div className="grid gap-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Próxima mensalidade</p>
                <p className="text-lg font-semibold tabular-nums">
                  {promotionalMonthlyValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-muted-foreground">Após todas as promoções</p>
                <p className="text-lg font-semibold tabular-nums">
                  {normalMonthlyValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </p>
              </div>
            </div>
          ) : null}

          {/* Lista de módulos */}
          {modulesLoading ? (
            <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg border">
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <div className="space-y-1 flex-1">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          ) : contractedModules.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nenhum módulo incluído.</p>
          ) : (
            <div className="grid gap-3 grid-cols-1 md:grid-cols-2">
              {contractedModules.map((mod) => (
                <div key={mod.code} className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center shrink-0">
                    <Check className="h-4 w-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground">{mod.name}</p>
                    {mod.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{mod.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <Badge className="text-xs bg-emerald-500 text-white hover:bg-emerald-500 border-0">
                        {`R$ ${Number(mod.price || 0).toFixed(2).replace('.', ',')}/mês`}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {mod.fromPlan ? 'Incluso no plano' : 'Adicional'}
                      </Badge>
                      {(() => {
                        const promotion = activePromotions.find(item => (
                          item.scope_type === 'module' && item.module_code === mod.code
                        ));
                        if (!promotion) return null;
                        const remaining = remainingPromotionCycles(promotion);
                        return (
                          <Badge className="border-0 bg-amber-500 text-xs text-white hover:bg-amber-500">
                            {promotion.promotional_unit_price === 0
                              ? `Grátis por ${remaining} ${remaining === 1 ? 'cobrança' : 'cobranças'}`
                              : `${promotion.promotional_unit_price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} por ${remaining} ${remaining === 1 ? 'cobrança' : 'cobranças'}`}
                          </Badge>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Histórico de pagamentos (manuais + Asaas) inline */}
      <Card className="mt-6">
        <CardHeader><CardTitle>Histórico de Pagamentos</CardTitle></CardHeader>
        <CardContent>
          <CompanyPaymentsTab companyId={id!} company={company} />
        </CardContent>
      </Card>

        </TabsContent>

        <TabsContent value="plano" className="mt-4">
          <CompanyBillingStatus companyId={id!} />
          <SubscriptionHistoryTab companyId={id!} />
        </TabsContent>

        <TabsContent value="atividade" className="mt-4">
          <CompanyActivityTab companyId={id!} />
        </TabsContent>

        <TabsContent value="sucesso" className="mt-4">
          <CompanyTutorialSuccessTab companyId={id!} />
        </TabsContent>
      </Tabs>

      {/* Delete confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={(open) => { setShowDeleteDialog(open); if (!open) setDeleteConfirmText(''); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" /> Confirmar Exclusão
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-4 text-left">
              <p className="text-sm">Excluir <strong className="text-foreground">{company.name}</strong>. Esta ação é irreversível.</p>
              <div className="space-y-2 pt-2">
                <Label>Digite o nome da empresa:</Label>
                <div className="rounded-md bg-muted p-3 mb-2">
                  <p className="text-sm font-semibold text-foreground">{company.name}</p>
                </div>
                <Input value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="Digite o nome" className="font-mono" />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteConfirmText('')}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate()}
              disabled={deleteConfirmText.trim() !== company.name?.trim() || deleteMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Excluindo...</> : 'Excluir Empresa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel subscription confirmation (admin) */}
      <AlertDialog open={showCancelSubscriptionDialog} onOpenChange={(open) => { if (!cancelSubscription.isPending) setShowCancelSubscriptionDialog(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-destructive" /> Cancelar Recorrência
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 text-left">
              <p className="text-sm">
                Cancelar a recorrência de <strong className="text-foreground">{company.name}</strong> ({recurrenceLabel})?
              </p>
              <NoticeBanner variant="destructive" title="Isto interrompe a cobrança automática.">
                <ul className="list-disc list-inside space-y-1">
                  <li>O cliente mantém o acesso até o vencimento já pago</li>
                  <li>Nenhum dado é perdido</li>
                  <li>Cobranças futuras em aberto também são canceladas</li>
                </ul>
              </NoticeBanner>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelSubscription.isPending}>Voltar</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={cancelSubscription.isPending}
              onClick={() => {
                if (!id) return;
                cancelSubscription.mutate(
                  { companyId: id, reason: 'Cancelamento pelo painel administrativo' },
                  {
                    onSuccess: () => {
                      toast({ title: 'Recorrência cancelada', description: 'A cobrança automática foi interrompida. O acesso segue até o vencimento.' });
                      setShowCancelSubscriptionDialog(false);
                      queryClient.invalidateQueries({ queryKey: ['admin-company', id] });
                      refetch();
                    },
                    onError: async (error: unknown) => {
                      console.error('Erro ao cancelar recorrência:', error);
                      // functions.invoke em resposta não-2xx põe o corpo {error} em error.context (Response).
                      let description: string | undefined;
                      const ctx = (error as { context?: unknown })?.context;
                      if (ctx instanceof Response) {
                        try {
                          const body = await ctx.clone().json();
                          if (body?.error && typeof body.error === 'string') description = body.error;
                        } catch { /* corpo não-JSON — usa msg genérica */ }
                      }
                      toast({ variant: 'destructive', title: 'Erro ao cancelar recorrência', description });
                    },
                  },
                );
              }}
            >
              {cancelSubscription.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cancelando...</>
              ) : (
                'Confirmar Cancelamento'
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CompanyFormModal
        open={showEdit}
        onOpenChange={setShowEdit}
        company={company}
        initialTab={editInitialTab}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['admin-company', id] });
          queryClient.invalidateQueries({ queryKey: ['admin-company-modules', id] });
          queryClient.invalidateQueries({ queryKey: ['company-modules-info', id] });
          setShowEdit(false);
        }}
      />
    </div>
  );
}
