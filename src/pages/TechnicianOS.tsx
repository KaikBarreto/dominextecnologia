import { useOsFieldBudget } from '@/hooks/useOsCommercial';
import { OsFieldBudgetEditor } from '@/components/service-orders/OsFieldBudgetEditor';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { 
  ClipboardList, 
  MapPin, 
  Clock, 
  User, 
  Phone,
  Play,
  ClipboardCheck,
  PenTool,
  BadgeCheck,
  ArrowLeft,
  Calendar,
  Building2,
  Eye,
  Loader2,
  Navigation,
  Camera,
  Link2,
  Check,
  MapPinned,
  Wrench,
  ShieldCheck,
  Pause,
  Lock,
  Map as MapIcon,
  Maximize2,
  X,
  Menu,
  LogOut,
  ChevronDown,
  Pencil,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { Skeleton } from '@/components/ui/skeleton';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { SignedImg } from '@/components/ui/SignedImg';
import { OsVideoPlayer } from '@/components/technician/OsVideoPlayer';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { EditOsScopeDrawer, type EditOsScopeSeedItem, type AnsweredKey } from '@/components/service-orders/EditOsScopeDrawer';
import { supabase } from '@/integrations/supabase/client';
import { supabaseAnon } from '@/integrations/supabase/anonClient';
import { resolvePrimaryContrast } from '@/hooks/useWhiteLabel';
import { trackUsage } from '@/lib/trackUsage';
import { DynamicFormQuestions, type FormValidationResult, type ContractVisibilityContext } from '@/components/technician/DynamicFormQuestions';
import { SignaturePad } from '@/components/SignaturePad';
import { formatSignatureStamp } from '@/lib/signatureStamp';
import { reverseGeocodeShort } from '@/utils/reverseGeocode';

/**
 * Geolocalização persistida no jsonb da OS (check-in/out + assinatura). Estende
 * `{lat,lng}` com um endereço conciso opcional (reverse geocode). Sem migration:
 * as colunas são jsonb.
 */
type GeoLocation = { lat: number; lng: number; address?: string };
import { useGeoTracking, recordLocationEvent } from '@/hooks/useTechnicianLocations';
import { OSReport } from '@/components/technician/OSReport';
import { REPORT_HEADER_DARK_GRADIENT } from '@/components/technician/ReportHeader';
import { ContractInfoCard } from '@/components/technician/ContractInfoCard';
import { OSRatingSurvey } from '@/components/technician/OSRatingSurvey';
import { RateServiceAffordance } from '@/components/technician/RateServiceAffordance';
import type { PublicOsRating, PublicNpsConfig, PublicNpsCriterion } from '@/hooks/useServiceRatings';
import { useIsPmocOrder } from '@/hooks/useIsPmocOrder';
import { useOsActivityChecklist, isTemplateActivityComplete } from '@/hooks/useOsActivityChecklist';
import { VisitChecklistPanel, visibleQuestionsForActivity } from '@/components/technician/VisitChecklistPanel';
import {
  EquipmentChecklistHeader,
  equipmentChecklistHeaderClasses,
  useStickyHeaderHeight,
  useFollowStickyTop,
  StickyFullBleedBg,
} from '@/components/technician/EquipmentChecklistHeader';
import { type ReportChecklistItem } from '@/components/technician/ReportChecklist';
import { PmocComplianceBadge } from '@/components/pmoc/PmocComplianceBadge';
import type { ServiceOrder, OsStatus, FormQuestion } from '@/types/database';
import { PublicTrackingMap } from '@/components/schedule/PublicTrackingMap';
import { RouteToCustomerMap } from '@/components/schedule/RouteToCustomerMap';
import { buildWazeUrl, buildGoogleMapsDirectionsUrl, buildCustomerAddress, haversineDistance, resolveOsDestination } from '@/utils/geolocation';
import { osTypeLabels, getOsTypeLabel, getOsStatusLabel } from '@/types/database';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { PublicAppLocaleProvider, useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatDate, formatDateTime } from '@/lib/format';
import { buildServiceOrderShareLink } from '@/utils/shareLinks';
import { canShareServiceOrder } from '@/lib/serviceOrderAccess';
import { CustomerWhatsAppLink } from '@/components/CustomerWhatsAppLink';
import { isUuid, extractShortCode, buildSlugSegment } from '@/utils/prettyLinks';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { getErrorMessage } from '@/utils/errorMessages';
import { assertRowsAffected } from '@/lib/supabaseMutation';
import { cn } from '@/lib/utils';
import { selectActiveFormValidations } from '@/lib/activeFormValidations';
import { SpeedDialFAB, type SpeedDialAction } from '@/components/mobile/SpeedDialFAB';
import { OsEquipmentSidebar, OsActionFooter, type OsSidebarItem, type OsSidebarStatus } from '@/components/technician/OsDesktopShell';
import { SystemFooter } from '@/components/layout/SystemFooter';
import TechnicianArea from '@/pages/TechnicianArea';
import { AreaTecnicoIcon } from '@/components/icons/MenuIcons';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { getSegment, normalizeCompanySegments } from '@/utils/companySegments';
import { segmentHasTechTools, segmentsHaveTechTools } from '@/config/technicianArea';
import DarkVeilBackground from '@/components/ui/DarkVeilBackground';
import { useStickyStuck } from '@/hooks/useStickyStuck';
import { useSubscriptionBlock } from '@/hooks/useSubscriptionBlock';
import { formatOSNumber } from '@/lib/osNumber';
import { useOsRemoteSignatures } from '@/hooks/useOsRemoteSignatures';
import {
  findRemoteSignatureRequest,
  isRemoteSignaturePending,
  isSignedRemotely,
} from '@/lib/remoteSignature';
import { RemoteSignatureLinkControl, SignatureOrigin, type RemoteSignatureShareContext } from '@/components/technician/RemoteSignatureLinkControl';
import { RemoteSignatureShareCtx } from '@/components/technician/remoteSignatureContext';
import { OsConsumeStockDialog } from '@/components/service-orders/OsConsumeStockDialog';
import { OsConsumptionSummaryDialog } from '@/components/service-orders/OsConsumptionSummaryDialog';
import { useOsMaterials, useOsStockConsumptionEnabled, type CommitLineInput } from '@/hooks/useOsMaterials';
import { useOsFinishRevenuePrompt } from '@/hooks/useOsFinishRevenuePrompt';
import { OsFinishRevenueDialog } from '@/components/financial/OsFinishRevenueDialog';
import {
  useServiceOrderEquipmentServiceTypes,
  useServiceOrderServiceTypeDetails,
  type ServiceOrderServiceTypeSummary,
} from '@/hooks/useServiceOrderBudget';

interface OSPhoto {
  id: string;
  photo_url: string;
  photo_type: string;
  description: string | null;
  created_at: string;
}

const OS_ACTION_CHIP_CLASS =
  'group flex h-12 items-center gap-2 rounded-full border border-border bg-card pl-3.5 pr-4 text-foreground shadow-lg shadow-black/20 transition-all hover:border-foreground hover:bg-foreground hover:text-background active:scale-95 active:bg-foreground active:text-background';
const OS_ACTION_CHIP_ICON_CLASS =
  'flex h-8 w-8 items-center justify-center rounded-full text-foreground group-hover:text-background group-active:text-background';
const OS_ACTION_CHIP_LABEL_CLASS =
  'whitespace-nowrap text-sm font-medium text-foreground group-hover:text-background group-active:text-background';
const OS_NEUTRAL_PRIMARY_BUTTON_CLASS =
  'bg-foreground text-background hover:bg-foreground/90';

interface EquipmentItem {
  id?: string;
  equipment_position?: number;
  checklist_position?: number;
  equipment_id: string | null;
  form_template_id: string | null;
  /**
   * Nome do AMBIENTE do equipamento neste contrato (contract_environments.
   * identificacao). null = sem ambiente. Anônimo: vem pronto no payload de
   * get_public_os; autenticado: resolvido por query auxiliar em contract_items
   * (mesclado em fetchEquipmentItems).
   */
  environment_name?: string | null;
  equipment: { id: string; name: string; brand: string | null; model: string | null; location: string | null; photo_url: string | null; category: { id: string; name: string; color: string } | null } | null;
  form_template: {
    id: string;
    name: string;
    service_type_links?: Array<{
      service_type_id: string;
      service_type: { id: string; name: string; color: string | null } | null;
    }>;
  } | null;
}

/**
 * Um CHECKLIST (par equipamento×template) já com sua chave estável por par.
 * Validação/respostas/visibilidade continuam keyed por `itemKey` — o agrupamento
 * por equipamento é só VISUAL (vários destes dentro de um cabeçalho).
 */
interface EquipmentChecklist {
  item: EquipmentItem;
  /** Chave estável por par (`equipment_id::form_template_id` ou standalone). */
  itemKey: string;
}

/**
 * Um EQUIPAMENTO do accordion de checklists da OS NORMAL (não-PMOC) — agora pode
 * carregar VÁRIOS checklists aninhados (1 cabeçalho por equipamento, igual à
 * visita PMOC). Componente próprio pra hospedar o `useStickyStuck` de cada
 * cabeçalho (hooks não rodam dentro de `.map`). Espelha o VisitChecklistItem do
 * PMOC: cabeçalho gruda no topo (logo abaixo do header laranja) enquanto o
 * equipamento ABERTO é rolado, com sombra quando "stuck". Só o equipamento aberto
 * fica sticky (single-open). As perguntas vêm de `DynamicFormQuestions` POR
 * checklist; quando há mais de um, cada um ganha um bloco com o nome do checklist.
 */
function OsEquipmentAccordionItem({
  groupKey,
  equipment,
  checklists,
  serviceOrderId,
  stickyTopPx,
  isOpen,
  readOnly,
  /** Resumo agregado dos checklists deste equipamento (somatório dos pares). */
  isComplete,
  pendingCount,
  visibleTotal,
  answeredTotal,
  environmentName,
  onPreviewPhoto,
  onValidationChange,
  onSavingChange,
  registerAutoFill,
  visibility,
  validations,
  activeServiceTypeIds,
  equipmentServices,
  tFlow,
}: {
  /** Chave do accordion = por EQUIPAMENTO (equipment_id ou standalone). */
  groupKey: string;
  equipment: EquipmentItem['equipment'];
  checklists: EquipmentChecklist[];
  serviceOrderId: string;
  stickyTopPx?: number;
  isOpen: boolean;
  readOnly: boolean;
  isComplete: boolean;
  pendingCount: number;
  /** Soma das perguntas VISÍVEIS de todos os checklists do equipamento ("Y" do X de Y). */
  visibleTotal: number;
  /** Soma das visíveis já respondidas, de qualquer tipo ("X" do X de Y). */
  answeredTotal: number;
  /** Ambiente do equipamento (contrato) ou, na ausência, o local cadastrado. */
  environmentName: string | null;
  onPreviewPhoto: (url: string) => void;
  /** Callback de validação POR par (itemKey + resultado). */
  onValidationChange: (itemKey: string, result: FormValidationResult) => void;
  /** Propaga gravações pendentes para bloquear a finalização da OS. */
  onSavingChange: (itemKey: string, saving: boolean) => void;
  /** Registra/limpa a função de auto-preenchimento POR par (itemKey + fn|null). */
  registerAutoFill: (itemKey: string, fn: (() => Promise<void>) | null) => void;
  /** Resolve o contexto de visibilidade POR equipamento. Undefined = OS avulsa. */
  visibility?: ContractVisibilityContext;
  /**
   * Mapa de validação POR par (itemKey → resultado), espelho do estado do pai.
   * Usado só pra montar o selo de pendência/concluído de CADA checklist aninhado.
   */
  validations: Record<string, FormValidationResult>;
  /** Serviços que realmente pertencem à OS; evita mostrar vínculos extras do template. */
  activeServiceTypeIds: string[];
  /** Serviços executados especificamente neste equipamento. */
  equipmentServices: ServiceOrderServiceTypeSummary[];
  tFlow: typeof MESSAGES['pt-br']['app']['os']['technicianFlow'];
}) {
  // SÓ o equipamento ABERTO fica sticky (mesmo critério do PMOC) — evita
  // empilhamento de cabeçalhos sobrepostos e briga de z-index.
  const stickyOn = isOpen && stickyTopPx !== undefined;
  // Mede a altura do cabeçalho ANTES do useStickyStuck — o hook precisa dela pra
  // saber onde fica a linha de BAIXO (sticky + altura) que detecta quando o item
  // passou do fim e o cabeçalho desgruda.
  const { triggerRef, height: headerHeight } = useStickyHeaderHeight();
  const { sentinelRef, bottomSentinelRef, isStuck } = useStickyStuck(stickyOn ? stickyTopPx : undefined, headerHeight);
  // Mesmo MECANISMO do relatório (foto NÃO cortada, fundo 100vw colado no header
  // laranja, conteúdo alinhado à coluna): cabeçalho compartilhado + fundo `fixed`
  // medido. Único delta vs. relatório: a cor do fundo é `bg-card` (segue o tema).
  const headerCls = equipmentChecklistHeaderClasses(stickyOn, isStuck);
  // Monta o fundo enquanto sticky/aberto e com altura medida (evita flash 0px). A
  // visibilidade/posição (fundo SEGUE o topo real do cabeçalho) vêm de
  // `useFollowStickyTop` — sem a janela transparente da soltura.
  const mountStuckBg = stickyOn && stickyTopPx !== undefined && headerHeight > 0;
  const { followTop, visible: bgVisible } = useFollowStickyTop(
    triggerRef,
    (stickyTopPx ?? 0) - 1,
    headerHeight,
    mountStuckBg,
  );
  const brandModel = [equipment?.brand, equipment?.model].filter(Boolean).join(' ');
  // Vários checklists no MESMO equipamento → cada um aninhado num bloco com o nome
  // do checklist (igual ao TemplateActivityBlock do PMOC). Um só → render direto
  // (visual limpo, sem sub-título redundante).
  const hasMultiple = checklists.length > 1;
  // Título do cabeçalho: o nome do equipamento; sem equipamento real e com um só
  // checklist, o título vira o nome do próprio checklist (geral da OS).
  const headerName =
    equipment?.name ||
    (checklists.length === 1 ? checklists[0].item.form_template?.name : null) ||
    'Checklist';

  // Estado de colapso dos checklists ANINHADOS num ÚNICO useState (Set de itemKeys
  // ABERTOS). Espelha o single-open-do-primeiro do PMOC, mas permite abrir vários
  // (toggle independente). Nada de hook dentro do .map — só este Set no pai do
  // bloco. Default: só o 1º checklist aberto. `checklists` é estável por render.
  const [openChecklistKeys, setOpenChecklistKeys] = useState<Set<string>>(
    () => new Set(checklists.length > 0 ? [checklists[0].itemKey] : []),
  );
  const toggleChecklist = (itemKey: string) =>
    setOpenChecklistKeys((prev) => {
      const next = new Set(prev);
      if (next.has(itemKey)) next.delete(itemKey);
      else next.add(itemKey);
      return next;
    });

  return (
    <AccordionItem value={groupKey} id={`os-eq-${groupKey}`} className="border-0 scroll-mt-28">
      {/* Sentinel do sticky: 0px logo acima do cabeçalho (detecta stuck). */}
      <div ref={sentinelRef} aria-hidden className="h-0" />
      {/* Fundo do cabeçalho grudado (full-bleed da viewport interna) — cor `bg-card`
          (tema). Mecanismo IDÊNTICO ao relatório; foto não é cortada (sem overflow). */}
      {mountStuckBg && (
        <StickyFullBleedBg top={followTop} height={headerHeight} bgClass="bg-card" visible={bgVisible} roundedBottom />
      )}
      <AccordionTrigger
        ref={triggerRef}
        className={headerCls.trigger}
        headerClassName={headerCls.header}
        // `-1px` no top: gruda 1px ATRÁS do header laranja (z-20 cobre o equipamento
        // z-10) pra fechar qualquer costura sub-pixel entre as duas barras.
        headerStyle={stickyOn ? { top: stickyTopPx - 1 } : undefined}
      >
        <EquipmentChecklistHeader
          // Checklist sem equipamento real (geral da OS): em vez do quadrado de foto,
          // um ícone discreto de checklist; o TÍTULO já é o NOME do checklist.
          // Equipamento real mantém foto (ou fallback Wrench).
          leadingIcon={!equipment ? <ClipboardCheck className="h-5 w-5 text-foreground" /> : undefined}
          photo={equipment?.photo_url ?? null}
          name={headerName}
          category={equipment?.category ?? null}
          subtitle={equipment && equipmentServices.length > 0 ? (
            <span className="flex flex-wrap gap-1 pt-0.5">
              {equipmentServices.map(service => (
                <Badge key={service.id} variant="secondary" className="gap-1 px-1.5 py-0 text-[10px] font-medium">
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: service.color || '#64748b' }}
                  />
                  {service.name}
                </Badge>
              ))}
            </span>
          ) : undefined}
          // Contagem de checklists só quando há mais de um (evita ruído no caso
          // comum de 1 checklist por equipamento).
          itemsLabel={hasMultiple ? (checklists.length === 1 ? tFlow.checklistsCountSingular : tFlow.checklistsCountPlural.replace('{n}', String(checklists.length))) : undefined}
          brandModel={brandModel}
          environmentName={environmentName}
          onPreviewPhoto={onPreviewPhoto}
          statusBadge={
            isComplete ? (
              <Badge variant="success" className="gap-1 shrink-0">
                <Check className="h-3 w-3" /> {tFlow.checklistBadgeDone}
              </Badge>
            ) : visibleTotal > 0 ? (
              // Contador "X de Y" — respondidas/total de perguntas do equipamento
              // (todas, não só obrigatórias). "Concluído"/Finalizar seguem nas obrigatórias.
              <Badge variant="outline" className="text-xs shrink-0">
                {answeredTotal} de {visibleTotal}
              </Badge>
            ) : pendingCount > 0 ? (
              <Badge variant="destructive" className="text-xs shrink-0">
                {pendingCount} pendente{pendingCount > 1 ? 's' : ''}
              </Badge>
            ) : null
          }
        />
      </AccordionTrigger>
      <AccordionContent>
        {/* Um checklist → render direto. Vários → cada um num bloco com o nome do
            checklist (mesmo padrão do TemplateActivityBlock da visita PMOC), mas
            cada par mantém sua própria validação/respostas/visibilidade. */}
        {equipment || hasMultiple ? (
          <div className="space-y-4 pt-1">
            {checklists.map(({ item, itemKey }) => {
              // Cabeçalho clicável que expande/colapsa AS PERGUNTAS deste checklist
              // (igual à abertura/fechamento de cada bloco da visita PMOC). O
              // DynamicFormQuestions fica SEMPRE montado (mesmo colapsado) pra não
              // perder validação/respostas/foco — só escondemos visualmente. Assim a
              // contagem "N pendentes" agregada do equipamento continua intacta.
              const open = openChecklistKeys.has(itemKey);
              const v = validations[itemKey];
              // Selo do checklist (item 6, paridade com o PMOC): completo →
              // "Concluído"; com obrigatórias → contador "X de Y" (respondidas/
              // obrigatórias); sem obrigatórias e sem validação → "Pendente".
              const checklistComplete = v ? v.isValid : false;
              const equipmentServiceIds = new Set(equipmentServices.map(service => service.id));
              const linkedServices = (item.form_template?.service_type_links ?? [])
                .map(link => link.service_type)
                .filter((service): service is NonNullable<typeof service> => (
                  !!service
                  && (activeServiceTypeIds.length === 0 || activeServiceTypeIds.includes(service.id))
                  && (!equipment || equipmentServiceIds.size === 0 || equipmentServiceIds.has(service.id))
                ));
              return (
                <div key={itemKey}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => toggleChecklist(itemKey)}
                    className="flex w-full items-center gap-2 p-2.5 text-left transition-colors hover:bg-muted/40"
                  >
                    <ClipboardCheck className="h-4 w-4 text-foreground shrink-0" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-foreground break-words">
                        {item.form_template?.name || 'Checklist'}
                      </p>
                      {linkedServices.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {linkedServices.map(service => (
                            <Badge key={service.id} variant="secondary" className="gap-1 px-1.5 py-0 text-[10px] font-medium">
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: service.color || '#64748b' }}
                              />
                              {service.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    {checklistComplete ? (
                      <Badge variant="success" className="gap-1 shrink-0 text-[10px]">
                        <Check className="h-3 w-3" /> {tFlow.checklistBadgeDone}
                      </Badge>
                    ) : v && v.visibleCount > 0 ? (
                      // Contador EXIBIDO = respondidas/total de perguntas da visita
                      // (todas, não só obrigatórias). "Concluído" e o gate de
                      // Finalizar seguem nas obrigatórias.
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {v.answeredCount} de {v.visibleCount}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {tFlow.checklistBadgePending}
                      </Badge>
                    )}
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-muted-foreground shrink-0 transition-transform',
                        open && 'rotate-180',
                      )}
                    />
                  </button>
                  {/* SEMPRE montado: colapsado só esconde (hidden) — preserva
                      validação/respostas/foco do DynamicFormQuestions. */}
                  <div className={cn('px-2.5 pb-2.5 pt-0.5', !open && 'hidden')}>
                    <DynamicFormQuestions
                      serviceOrderId={serviceOrderId}
                      templateId={item.form_template_id!}
                      equipmentId={item.equipment_id || undefined}
                      plainQuestionSurface
                      readOnly={readOnly}
                      onValidationChange={(result) => onValidationChange(itemKey, result)}
                      onSavingChange={(saving) => onSavingChange(itemKey, saving)}
                      registerAutoFill={(fn) => registerAutoFill(itemKey, fn)}
                      visibility={visibility}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <DynamicFormQuestions
            serviceOrderId={serviceOrderId}
            templateId={checklists[0].item.form_template_id!}
            equipmentId={checklists[0].item.equipment_id || undefined}
            plainQuestionSurface
            readOnly={readOnly}
            onValidationChange={(result) => onValidationChange(checklists[0].itemKey, result)}
            onSavingChange={(saving) => onSavingChange(checklists[0].itemKey, saving)}
            registerAutoFill={(fn) => registerAutoFill(checklists[0].itemKey, fn)}
            visibility={visibility}
          />
        )}
      </AccordionContent>
      {/* Sentinel da BASE: 0px logo após o conteúdo. Marca o fim do item — quando
          ele cruza a linha (sticky + altura do cabeçalho), o cabeçalho desgruda e
          o fundo/sombra some (não fica mais preso no topo passando do fim). */}
      <div ref={bottomSentinelRef} aria-hidden className="h-0" />
    </AccordionItem>
  );
}

function TechnicianOSInner() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const forceReadOnly = searchParams.get('modo') === 'cliente';
  // No modo cliente usamos cliente anônimo para que a RLS avalie como `anon`,
  // mesmo que haja sessão de outro usuário/empresa persistida no navegador.
  const db = forceReadOnly ? supabaseAnon : supabase;
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  // Usuário LOGADO agora — carimbo legal da assinatura usa o nome de quem
  // assina de fato (no modo autenticado), não o técnico atribuído à OS.
  const {
    user: currentUser,
    profile: currentUserProfile,
    isAdminOrGestor,
    hasPermission,
  } = useAuth();
  const { settings } = useCompanySettings();
  // Bloqueio por assinatura do TENANT DO USUÁRIO LOGADO (profile.company_id),
  // reusando a mesma decisão do SubscriptionGate. Só é APLICADO no modo técnico
  // autenticado (ver abaixo) — o hook em si não bloqueia anônimo (sem profile)
  // nem admin Auctus, então é seguro chamá-lo sempre (regras de hooks).
  const { blocked: subscriptionBlocked, screen: subscriptionScreen } = useSubscriptionBlock();
  // "Houve alguma receita nesta OS?" no fechamento. O hook decide sozinho se
  // abre (toggle da empresa + permissão + OS ainda sem receita) e nunca lança —
  // não replicar essas checagens aqui.
  const { maybeOpen: maybeOpenRevenuePrompt, dialogProps: revenueDialogProps } = useOsFinishRevenuePrompt();
  // Strings do fluxo autenticado do técnico. No modo público (anon) o hook
  // aponta pro locale da sessão corrente — não interfere, pois as strings deste
  // namespace só são usadas no caminho isAuthenticated===true.
  const { locale: appLocale, timezone: appTimezone } = useAppLocaleContext();
  const tFlow = MESSAGES[appLocale as keyof typeof MESSAGES]?.app?.os?.technicianFlow
    ?? MESSAGES['pt-br'].app.os.technicianFlow;
  // Copy do consumo de estoque dentro da OS (v1.22.0) — mesmo padrão do tFlow.
  const tStock = MESSAGES[appLocale as keyof typeof MESSAGES]?.app?.os?.stockConsumption
    ?? MESSAGES['pt-br'].app.os.stockConsumption;
  const [loading, setLoading] = useState(true);
  const [serviceOrder, setServiceOrder] = useState<(ServiceOrder & { customer: any; equipment: any; form_template?: any; contract?: any }) | null>(null);
  // UUID REAL da OS — fonte ÚNICA e estável pra TODA escrita/consulta keyed por
  // id da OS (`.eq('id', ...)`, `service_order_id`, RPCs por uuid). A URL pode vir
  // como slug amigável (`slug-do-nome-<codigo>`) — só o CARREGAMENTO resolve o slug
  // (via get_public_os_by_code / public_short_code). As mutações NÃO podem usar o
  // `id` cru (slug) ou o Postgres rejeita com 22P02. Após o load, a OS traz o uuid
  // real no payload; quando a URL já é UUID, vale de imediato. Null = OS ainda não
  // carregada → ações de escrita ficam gated (já dependem da OS carregada).
  const resolvedOsId = serviceOrder?.id ?? (isUuid(id ?? '') ? id ?? null : null);
  const [rating, setRating] = useState<PublicOsRating | null>(null);
  // Config de NPS + flag de habilitação vindas de get_public_os (modo cliente).
  const [surveyEnabled, setSurveyEnabled] = useState(false);
  const [npsConfig, setNpsConfig] = useState<PublicNpsConfig | null>(null);
  // Critérios de estrela dinâmicos (ativos da empresa) vindos de get_public_os.
  const [npsCriteria, setNpsCriteria] = useState<PublicNpsCriterion[]>([]);
  // Contrato da OS no modo público (vem de get_public_os). No modo autenticado
  // o `useIsPmocOrder` resolve isso; no anônimo a RLS bloqueia o hook, então
  // derivamos o selo PMOC daqui: { id, name, is_pmoc, pmoc_legal_compliance_text }.
  const [publicContract, setPublicContract] = useState<
    { id: string; name: string; is_pmoc?: boolean | null; pmoc_legal_compliance_text?: string | null } | null
  >(null);
  // Estado CONTROLADO do drawer de avaliação (a página detém o open pra poder
  // reabrir via affordance). `ratingSurveyOpen` começa null = "ainda não
  // decidido"; resolvido na 1ª render do bloco concluída pra abrir sozinho
  // quando aplicável sem reabrir após o cliente fechar.
  const [ratingSurveyOpen, setRatingSurveyOpen] = useState<boolean | null>(null);
  // Vira true quando o cliente envia (ou já tinha avaliado): esconde affordance.
  const [ratingDone, setRatingDone] = useState(false);
  const [photos, setPhotos] = useState<OSPhoto[]>([]);
  const [company, setCompany] = useState<any>(null);
  const [equipmentItems, setEquipmentItems] = useState<EquipmentItem[]>([]);
  // Datas REAIS de todas as visitas do contrato (FIX 2 — fatia B3.1). Só
  // populado quando a OS tem contract_id; alimenta o calendário do helper de
  // visibilidade por pergunta. Vazio = helper mostra tudo (fallback seguro).
  const [contractVisitDates, setContractVisitDates] = useState<string[]>([]);
  // Perguntas EXCLUÍDAS da 1ª OS por equipamento (flag
  // `contract_items.first_os_excluded_questions`, fatia F3). Chave = equipment_id,
  // valor = Set de question_ids excluídos. Vazio/ausente = sem flag (âncora pelo
  // template). Só populado quando a OS tem contract_id. Display-only: é a âncora
  // que o helper de visibilidade usa por equipamento.
  const [excludedQuestionsByEquipment, setExcludedQuestionsByEquipment] = useState<Map<string, Set<string>>>(new Map());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const serviceTypesQuery = useServiceOrderServiceTypeDetails(
    isAuthenticated === true ? resolvedOsId : null,
  );
  const activeServiceTypes = serviceTypesQuery.data ?? [];
  const equipmentServicesQuery = useServiceOrderEquipmentServiceTypes(
    isAuthenticated === true ? resolvedOsId : null,
  );
  const explicitEquipmentServices = useMemo(() => {
    const map = new Map<string, ServiceOrderServiceTypeSummary[]>();
    for (const row of equipmentServicesQuery.data ?? []) {
      const list = map.get(row.equipment_id) ?? [];
      list.push(row.service_type);
      map.set(row.equipment_id, list);
    }
    return map;
  }, [equipmentServicesQuery.data]);
  const [publicFormResponses, setPublicFormResponses] = useState<any[]>([]);
  // Checklist da visita no MODO ANÔNIMO: a RLS bloqueia service_order_activities
  // pro anon, então as atividades já vêm no payload da RPC get_public_os (chave
  // `activities`) no shape firme de ReportChecklistItem.
  const [publicActivities, setPublicActivities] = useState<ReportChecklistItem[]>([]);
  const [technicianProfile, setTechnicianProfile] = useState<{ full_name: string; avatar_url: string | null } | null>(null);
  // Configurações de locale da EMPRESA QUE GEROU O LINK (só no modo público).
  // language/currency/timezone vêm de company_settings via get_public_os (COALESCE
  // pra pt-br/BRL/America/Sao_Paulo no servidor). Alimenta o PublicAppLocaleProvider.
  const [publicLocale, setPublicLocale] = useState<{ language: string; currency: string; timezone: string }>({
    language: 'pt-br',
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
  });

  const [checkInTime, setCheckInTime] = useState<string | null>(null);
  const [checkOutTime, setCheckOutTime] = useState<string | null>(null);
  const [checkInLocation, setCheckInLocation] = useState<GeoLocation | null>(null);
  const [checkOutLocation, setCheckOutLocation] = useState<GeoLocation | null>(null);
  const [trackingLinkCopied, setTrackingLinkCopied] = useState(false);
  
  const [formValidations, setFormValidations] = useState<Record<string, FormValidationResult>>({});
  const [formSavingState, setFormSavingState] = useState<Record<string, boolean>>({});
  const updateFormSaving = useCallback((itemKey: string, saving: boolean) => {
    setFormSavingState((current) => {
      if (current[itemKey] === saving) return current;
      if (!saving) {
        const next = { ...current };
        delete next[itemKey];
        return next;
      }
      return { ...current, [itemKey]: true };
    });
  }, []);
  // Registro das funções de auto-preenchimento POR checklist (itemKey → fn). Cada
  // DynamicFormQuestions se registra ao montar e se remove ao desmontar. O atalho
  // "marcar restantes como Conforme e finalizar" (item 7) dispara todas. Ref (não
  // state) pra não re-renderizar a cada registro.
  const formAutoFillRegistry = useRef<Map<string, () => Promise<void>>>(new Map());
  const registerFormAutoFill = useCallback((itemKey: string, fn: (() => Promise<void>) | null) => {
    if (fn) formAutoFillRegistry.current.set(itemKey, fn);
    else formAutoFillRegistry.current.delete(itemKey);
  }, []);

  const [techSignature, setTechSignature] = useState<string | null>(null);
  const [clientSignature, setClientSignature] = useState<string | null>(null);
  // Carimbo legal: momento (ISO) em que cada assinatura foi capturada. Set ao
  // confirmar a assinatura, zerado ao limpar. Persistido em
  // service_orders.tech_signature_at / client_signature_at na conclusão.
  const [techSignatureAt, setTechSignatureAt] = useState<string | null>(null);
  const [clientSignatureAt, setClientSignatureAt] = useState<string | null>(null);
  // Carimbo legal (segurança): SÓ a LOCALIZAÇÃO capturada NO MOMENTO do
  // "Confirmar". Decisão CEO: o NOME de quem assinou NÃO é capturado nem
  // gravado — a assinatura pode ser do cliente (técnico passa o celular), então
  // registrar o usuário logado seria enganoso. A geo é fresca (getCurrentLocation
  // no instante da confirmação); se o GPS falhar, cai pra check-out/check-in.
  // Tudo zera quando a assinatura é limpa.
  const [techSignedLocation, setTechSignedLocation] = useState<GeoLocation | null>(null);
  const [clientSignedLocation, setClientSignedLocation] = useState<GeoLocation | null>(null);
  // Handlers que sincronizam assinatura + timestamp + geo: valor presente
  // carimba "agora" e dispara a captura de geo fresca; limpar (null) apaga todo
  // o carimbo.
  const handleTechSignatureChange = (value: string | null) => {
    setTechSignature(value);
    if (!value) {
      setTechSignatureAt(null);
      setTechSignedLocation(null);
      return;
    }
    setTechSignatureAt(new Date().toISOString());
    captureSignatureLocation(setTechSignedLocation);
  };
  const handleClientSignatureChange = (value: string | null) => {
    setClientSignature(value);
    if (!value) {
      setClientSignatureAt(null);
      setClientSignedLocation(null);
      return;
    }
    setClientSignatureAt(new Date().toISOString());
    captureSignatureLocation(setClientSignedLocation);
  };
  // Captura a geo fresca no momento do Confirmar e guarda no setter dado. Em
  // falha de GPS, cai pra check-out/check-in (melhor que nada). getCurrentLocation
  // é declarado mais abaixo (hoisted via function declaration), então é seguro
  // referenciar aqui.
  const captureSignatureLocation = (
    setter: (loc: GeoLocation | null) => void,
  ) => {
    getCurrentLocation()
      .then((loc) => {
        // Mostra a coordenada NA HORA (não trava a tela); o endereço entra
        // depois que o reverse geocode resolver. A gravação final
        // (proceedFinishOS) reusa o cache do geocode, então chega com o address.
        setter(loc);
        reverseGeocodeShort(loc.lat, loc.lng)
          .then((address) => {
            if (address) setter({ ...loc, address });
          })
          .catch(() => { /* sem endereço: mantém só a coordenada */ });
      })
      .catch(() => setter(checkOutLocation ?? checkInLocation ?? null));
  };
  const [finishing, setFinishing] = useState(false);
  // Modal de finalização quando a OS PMOC tem itens do checklist sem resposta.
  // `pendingChecklistCount` guarda quantos faltam; o modal abre quando > 0 ao
  // tentar finalizar. `markingChecklist` trava os botões durante o bulk update.
  const [checklistGapOpen, setChecklistGapOpen] = useState(false);
  const [pendingChecklistCount, setPendingChecklistCount] = useState(0);
  const [markingChecklist, setMarkingChecklist] = useState(false);
  // Finalização PARCIAL: a OS vira pausada + partial_finish=true (marcada como
  // "Parcialmente Concluída", aparece nas OS pausadas até ser concluída de
  // verdade). NÃO valida obrigatórios — é intencionalmente incompleta.
  const [partialConfirmOpen, setPartialConfirmOpen] = useState(false);
  const [finishingPartial, setFinishingPartial] = useState(false);
  // Confirmação ao Finalizar OS quando TUDO está OK (sem pendência de checklist).
  // Evita miss-click no botão verde: o caminho "tudo OK direto" abre este confirm
  // antes de concluir de verdade (proceedFinishOS).
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);

  // Onda D v1.9.x — classificação de conformidade PMOC.
  // Só aparece quando a OS é PMOC (`useIsPmocOrder`). Notas são obrigatórias
  // se status é 'parcial' ou 'nao_conforme'.
  const { isPmoc: isPmocOrder } = useIsPmocOrder(resolvedOsId);
  // Checklist da visita (snapshot do plano PMOC/manutenção). Só preenche quando
  // a OS foi gerada por contrato com plano; OS avulsa volta vazia (RLS anon
  // também devolve vazio no modo cliente → painel não aparece).
  const {
    activities: checklistActivities,
    groups: checklistGroups,
    hasActivities: hasChecklist,
    saveActivity: saveChecklistActivity,
    rollup: checklistRollup,
    refetch: refetchChecklist,
    formQuestionsByTemplate: checklistFormQuestions,
    getFormResponse: getChecklistFormResponse,
    saveFormResponse: saveChecklistFormResponse,
  } = useOsActivityChecklist(isAuthenticated === true ? resolvedOsId ?? undefined : undefined);

  // Consumo de estoque dentro da OS (v1.22.0). Fronteira do Supabase é o hook —
  // aqui só lemos o toggle da empresa e as linhas já lançadas (rascunho +
  // pendentes) pra decidir se o resumo de finalização precisa aparecer. Some
  // no modo público/cliente (anon): o técnico é quem lança, não o cliente final.
  const stockConsumptionEnabled = useOsStockConsumptionEnabled();
  const { lines: osMaterialLines, commitConsumption } = useOsMaterials(
    isAuthenticated === true ? resolvedOsId ?? undefined : undefined,
  );
  const [consumeStockOpen, setConsumeStockOpen] = useState(false);
  const [consumptionSummaryOpen, setConsumptionSummaryOpen] = useState(false);
  const [confirmingConsumption, setConfirmingConsumption] = useState(false);

  type PmocConformity = 'conforme' | 'parcial' | 'nao_conforme';
  const [conformityStatus, setConformityStatus] = useState<PmocConformity | ''>('');
  const [conformityNotes, setConformityNotes] = useState<string>('');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  // Origem (posição atual do técnico) pro mapa de rota até o cliente no a_caminho.
  // null = ainda não resolvida ou GPS indisponível (mapa degrada, botões seguem).
  const [techOrigin, setTechOrigin] = useState<{ lat: number; lng: number } | null>(null);
  // Throttle do techOrigin ao vivo: guarda a última origem usada e quando ela foi
  // aplicada, pra só recomputar a rota OSRM quando o técnico se moveu de verdade.
  const lastOriginRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastOriginAtRef = useRef<number>(0);

  // Altura REAL do header laranja FIXO do topo (a barra "OS #… / status" que é
  // `sticky top-0 z-20`). É a base onde o cabeçalho de cada equipamento gruda
  // (`top: headerHeight - 1`) e o offset de topo da sidebar desktop. O VALOR TEM
  // QUE refletir a altura RENDERIZADA, atual e exata do header em QUALQUER
  // empresa/modo — senão o cabeçalho do equipamento sobra (vão, se mediu DEMAIS)
  // ou passa por baixo do laranja (invasão, se mediu de MENOS).
  //
  // Por que isso varia: o header tem dois layouts (RELATÓRIO vs PREENCHIMENTO,
  // montados em returns distintos por status), o nome/logo da empresa (carrega
  // async, pode mudar a altura), o badge de status e o `env(safe-area-inset-top)`.
  // O `headerRef` está SEMPRE no MESMO elemento exato: o container `sticky top-0
  // z-20` INCLUINDO o `paddingTop: env(safe-area-inset-top)` e todo o conteúdo —
  // `getBoundingClientRect().height` já é border-box (inclui padding).
  // Default = 0 (não 96): com 0 o equipamento NÃO renderiza sticky com offset
  // ainda (os itens só ficam sticky depois que a altura > 0 chega — useStickyStuck
  // recebe headerHeight e o item suprime o fundo enquanto 0). Assim nunca há um
  // frame pintado com offset 96 estranho. A 1ª medição (callback ref, antes do
  // paint) já chega com a altura real.
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerRoRef = useRef<ResizeObserver | null>(null);
  // CALLBACK REF (não `useRef` + `useLayoutEffect` com lista de deps): o React
  // chama esta função no commit EXATO em que o elemento entra (e com `null`
  // quando sai), então a medição nunca depende de adivinhar quais estados
  // remontam o header.
  //
  // A versão anterior media num `useLayoutEffect([status, isAuthenticated,
  // company, loading])` e tinha um furo real, reproduzido no QA de 15/10/2026
  // abrindo a OS pelo link amigável (`/os-tecnico/<slug>-<codigo>`): o efeito
  // rodava enquanto a tela ainda mostrava um dos returns antecipados (skeleton /
  // bloqueio de assinatura / "não encontrada"), achava `headerRef.current` nulo e
  // saía sem observar NADA. Quando o header de verdade montava, nenhuma daquelas
  // deps mudava — o efeito não rodava de novo e `headerHeight` ficava 0 PRA
  // SEMPRE. Com 0, o cabeçalho de cada checklist gruda em `top: -1` e some ATRÁS
  // da barra da OS (z-20), em vez de parar logo abaixo dela.
  //
  // `ceil` da altura fracionária (border-box). `offsetHeight` truncaria: header
  // de 60,5px viraria 60 e o cabeçalho do equipamento grudaria 0,5px ABAIXO da
  // base real → vão sub-pixel. `ceil` garante que o `top` nunca cai DENTRO da
  // barra (1px de overlap intencional via `top: headerHeight - 1`).
  // O ResizeObserver (box 'border-box') segue remedindo a cada mudança de altura
  // — logo/nome async, quebra de linha, troca de modo, fonte, safe-area. Lê do
  // entry quando disponível (borderBoxSize é a altura renderizada exata, mais
  // firme que rect em transições).
  const headerRef = useCallback((el: HTMLDivElement | null) => {
    headerRoRef.current?.disconnect();
    headerRoRef.current = null;
    if (!el) return;
    const apply = (entry?: ResizeObserverEntry) => {
      const bb = entry?.borderBoxSize?.[0];
      const h = Math.ceil(bb ? bb.blockSize : el.getBoundingClientRect().height);
      // Só atualiza quando muda de verdade (evita re-render redundante e loop com
      // o ResizeObserver).
      setHeaderHeight((prev) => (prev === h ? prev : h));
    };
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => apply(entries[0]));
    ro.observe(el, { box: 'border-box' });
    headerRoRef.current = ro;
  }, []);
  // Solta o observer ao desmontar a tela (o callback ref já cobre troca de
  // elemento; isto cobre o unmount da página inteira).
  useEffect(() => () => headerRoRef.current?.disconnect(), []);

  // Overlay fullscreen da Área do Técnico™ (atalho a partir do FAB).
  // A tela de OS NÃO desmonta: ao fechar, o técnico volta exatamente onde estava.
  const [toolsOpen, setToolsOpen] = useState(false);
  // Menu de mais-ações do rodapé (hambúrguer): action-sheet próprio ancorado acima
  // do botão, com backdrop. NÃO usa Radix (evita scroll-lock que quebrava o sticky
  // do cabeçalho do equipamento). Estados separados pra mobile e desktop.
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [desktopActionsOpen, setDesktopActionsOpen] = useState(false);
  // "Editar OS em campo": drawer de gestão de equipamentos/checklists da OS.
  const [editScopeOpen, setEditScopeOpen] = useState(false);
  const [budgetEditorOpen, setBudgetEditorOpen] = useState(false);
  const fieldBudget = useOsFieldBudget(isAuthenticated === true && !forceReadOnly ? resolvedOsId : null);
  // Guarda online (v1 só edita escopo com internet). Reativo ao online/offline.
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Permissão de "Editar OS em campo" (backend pronto por outros Devs). Só admin/
  // gestor ou quem tem a função explícita. PMOC bloqueia (v1 só OS avulsa) e o
  // botão nem aparece offline (a edição de escopo exige internet no v1).
  const canEditarOsCampo = isAdminOrGestor() || hasPermission('fn:editar_os_campo');
  const canEditScheduleInOs = isAdminOrGestor() || hasPermission('fn:edit_os');
  const allowScheduleConflicts = settings?.allow_schedule_conflicts !== false;
  const showEditScopeAction = canEditarOsCampo && !isPmocOrder;

  // "Consumir do estoque" no menu de mais-ações (v1.22.0).
  // Gate SÓ do toggle da empresa, de propósito. Não usar canEditarOsCampo aqui:
  // `fn:editar_os_campo` é permissão opt-in de "editar equipamentos e checklists"
  // que técnico de campo comum NÃO tem por padrão — gatear nela esconderia a ação
  // justamente de quem lança material. Quem restringe de verdade é o servidor: a
  // RLS de service_order_materials só aceita o técnico/criador da OS, e a ACL de
  // local (can_access_stock) limita de onde ele pode tirar. O estado da OS também
  // já está coberto: os dois menus ⋮ só renderizam com isCheckedIn.
  // Ao contrário do "editar escopo", NÃO exige estar online — o hook guarda o
  // lançamento no aparelho quando a rede cai e reenvia depois.
  const showConsumeStockAction = stockConsumptionEnabled;

  // Escopo atual da OS no shape que o drawer hidrata (equip×template + nomes).
  const editScopeSeedItems = useMemo<EditOsScopeSeedItem[]>(
    () =>
      equipmentItems.map((it) => ({
        id: it.id,
        equipment_id: it.equipment_id,
        form_template_id: it.form_template_id,
        equipment: it.equipment ? { id: it.equipment.id, name: it.equipment.name } : null,
        form_template: it.form_template
          ? { id: it.form_template.id, name: it.form_template.name }
          : null,
      })),
    [equipmentItems],
  );

  // Pares equip×template que JÁ têm ao menos 1 resposta preenchida — pra confirmar
  // perda antes de remover. Deriva de form_responses (equipment_id + template_id da
  // pergunta). Só conta respostas com valor/foto/vídeo de fato preenchido.
  const editScopeAnsweredKeys = useMemo<AnsweredKey[]>(() => {
    const seen = new Set<string>();
    const keys: AnsweredKey[] = [];
    for (const r of publicFormResponses) {
      const filled =
        (r.response_value != null && String(r.response_value).trim() !== '') ||
        !!r.response_photo_url ||
        !!r.response_video_url;
      if (!filled) continue;
      const templateId = r.question?.template_id ?? null;
      if (!templateId) continue;
      const equipmentId = r.equipment_id ?? null;
      const k = `${equipmentId ?? 'null'}::${templateId}`;
      if (seen.has(k)) continue;
      seen.add(k);
      keys.push({ equipmentId, templateId });
    }
    return keys;
  }, [publicFormResponses]);

  // "closing": dispara a animação de SAÍDA (animate-out) antes de desmontar.
  // Máquina de estados: aberto → fechando (roda animate-out) → fechado (desmonta).
  // O desmonte acontece no FIM da animação (onAnimationEnd do backdrop), NÃO por
  // timer fixo — timer que não bate exato com a duração da animação re-renderiza
  // no meio da saída e PISCA. Guard `closing` evita toggle duplo (clique repetido
  // no hambúrguer enquanto já está fechando não reinicia a animação).
  const [mobileActionsClosing, setMobileActionsClosing] = useState(false);
  const [desktopActionsClosing, setDesktopActionsClosing] = useState(false);
  // Fecha o menu hambúrguer COM animação de saída (mobile/desktop).
  const closeMobileActions = useCallback(() => {
    setMobileActionsClosing((c) => c || true);
  }, []);
  const closeDesktopActions = useCallback(() => {
    setDesktopActionsClosing((c) => c || true);
  }, []);
  // Desmonte real: chamado pelo onAnimationEnd do backdrop ao terminar o fade-out.
  const finishCloseMobileActions = useCallback(() => {
    setMobileActionsOpen(false);
    setMobileActionsClosing(false);
  }, []);
  const finishCloseDesktopActions = useCallback(() => {
    setDesktopActionsOpen(false);
    setDesktopActionsClosing(false);
  }, []);
  const [routeFullscreen, setRouteFullscreen] = useState(false);
  // Accordion da EXECUÇÃO (single-open): UMA chave aberta por vez, COMPARTILHADA
  // entre o accordion de "Checklists" (questionários) e o da "Visita PMOC". Abrir
  // um equipamento/checklist fecha todos os outros (decisão CEO 1.14.x). As chaves
  // são únicas entre os dois accordions, então um único estado coordena ambos.
  // Default: nada aberto (igual ao mobile) — depois inicializado com o 1º grupo PMOC.
  const [openExecKey, setOpenExecKey] = useState<string | null>(null);
  // Opener do accordion PMOC do RELATÓRIO (vive dentro do OSReport). A sidebar
  // desktop do relatório o chama pra abrir o equipamento ao navegar. Registrado
  // pelo OSReport via registerPmocOpener. Só desktop.
  const reportPmocOpenerRef = useRef<((groupKey: string) => void) | null>(null);
  // Espelho de headerHeight num ref pra os callbacks memoizados de scroll lerem o
  // valor atual sem precisar re-criar (e sem fechar sobre um valor velho).
  const headerHeightRef = useRef(headerHeight);
  useEffect(() => { headerHeightRef.current = headerHeight; }, [headerHeight]);

  // Esc fecha os menus de mais-ações do rodapé (hambúrguer). Mobile e desktop.
  useEffect(() => {
    if (!mobileActionsOpen && !desktopActionsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileActionsOpen) closeMobileActions();
        if (desktopActionsOpen) closeDesktopActions();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileActionsOpen, desktopActionsOpen, closeMobileActions, closeDesktopActions]);

  // Leva o cabeçalho do checklist aberto pro topo (logo abaixo do header laranja
  // fixo). Chama DEPOIS do reflow do single-open (os outros fecham e o layout
  // encolhe) via requestAnimationFrame. A chave pode pertencer a qualquer um dos
  // dois accordions (questionários `os-eq-...` ou visita PMOC `os-pmoc-...`).
  const scrollExecHeaderToTop = useCallback((key: string) => {
    const run = (behavior: ScrollBehavior) => {
      const el =
        document.getElementById(`os-eq-${key}`) ||
        document.getElementById(`os-pmoc-${key}`);
      if (!el || el.dataset.state !== 'open') return;
      // Mede DEPOIS da expansão/colapso: o single-open anima os irmãos fechando
      // (accordion-up) e o aberto crescendo (accordion-down) por ~200ms; medir
      // antes disso fixa um alvo que ainda vai se mover e a rolagem para na
      // última pergunta. Medimos só quando o layout estabilizou.
      const top =
        el.getBoundingClientRect().top + window.scrollY - headerHeightRef.current;
      window.scrollTo({ top: Math.max(0, top), behavior });
    };
    // Espera o fim da animação do Radix Accordion (0.2s). setTimeout 260ms cobre
    // a animação + reflow; dois rAFs garantem que o DOM já trocou de estado antes
    // de armar o timer.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(() => run('smooth'), 260);
        // Fotos e perguntas dinâmicas podem alterar a altura durante a abertura.
        // Uma segunda medição só corrige se o mesmo accordion continuar aberto e
        // ainda estiver fora do alinhamento esperado — evita parar no meio do
        // checklist em aparelhos mais lentos/iOS.
        window.setTimeout(() => {
          const el =
            document.getElementById(`os-eq-${key}`) ||
            document.getElementById(`os-pmoc-${key}`);
          if (!el || el.dataset.state !== 'open') return;
          const expectedTop = headerHeightRef.current;
          if (Math.abs(el.getBoundingClientRect().top - expectedTop) > 12) run('smooth');
        }, 620);
      });
    });
  }, []);
  // Abertura de checklist PELO USUÁRIO (clique no próprio cabeçalho da lista):
  // troca a chave aberta (single-open: fecha os demais) e, se abriu de fato (key
  // não-nula), rola o cabeçalho pro topo. Fechar (key null) NÃO rola. NÃO usar no
  // default inicial nem no force-open do PDF — só na ação do técnico/cliente.
  const handleExecUserOpen = useCallback((key: string | null) => {
    setOpenExecKey(key);
    if (key) scrollExecHeaderToTop(key);
  }, [scrollExecHeaderToTop]);

  // Navega (scroll suave) até uma seção estática da sidebar desktop. Usada SÓ no
  // modo público read-only (card "os-public-equipments", que não é accordion).
  // Nos modos com accordion (execução/relatório) usa-se handleExecUserOpen /
  // o opener do OSReport (abre + rola pra 1ª pergunta), não esta.
  const scrollToAnchor = useCallback((anchorId: string, accordionKey?: string) => {
    const el = document.getElementById(anchorId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Single-open: abrir esse fecha os demais (questionários + visita PMOC).
    if (accordionKey) setOpenExecKey(accordionKey);
  }, []);
  // Inicializa o accordion da visita PMOC com o 1º equipamento aberto (demais
  // fechados) — replica o defaultValue do VisitChecklistPanel. Só seta a primeira
  // vez que os grupos chegam, pra não reabrir o que o técnico já fechou.
  const visitKeysInitRef = useRef(false);
  useEffect(() => {
    if (visitKeysInitRef.current) return;
    if (checklistGroups.length === 0) return;
    visitKeysInitRef.current = true;
    setOpenExecKey(checklistGroups[0].equipmentId ?? '__local__');
  }, [checklistGroups]);
  // Copia o link público de acompanhamento e mostra toast (link gerado já copia no ato).
  const handleCopyTrackingLink = async () => {
    if (!id || !canShareServiceOrder(serviceOrder)) return;
    try {
      const link = buildServiceOrderShareLink({
        shortCode: (serviceOrder as any)?.public_short_code,
        customerName: serviceOrder?.customer?.name,
        serviceName: (serviceOrder as any)?.service_type?.name,
        osId: serviceOrder?.id ?? id,
        previewKey: Date.now().toString(36),
      });
      await navigator.clipboard.writeText(link);
      setTrackingLinkCopied(true);
      toast({ title: tFlow.toastLinkCopied });
      setTimeout(() => setTrackingLinkCopied(false), 2000);
    } catch (error: any) {
      toast({ variant: 'destructive', title: tFlow.toastLinkCopyError, description: getErrorMessage(error) });
    }
  };
  // Fecha o mapa em tela cheia com Esc.
  useEffect(() => {
    if (!routeFullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setRouteFullscreen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [routeFullscreen]);
  // A Área do Técnico aparece quando qualquer segmento contratado tem ferramentas.
  const companySegments = normalizeCompanySegments(settings?.segments, settings?.segment);
  const toolsSegment = companySegments.find(segmentHasTechTools) ?? companySegments[0];
  const showTools = segmentsHaveTechTools(companySegments);
  // Cor canônica do primeiro segmento com ferramentas.
  // Fallback para o verde Dominex se o segmento não estiver mapeado.
  const segColor = getSegment(toolsSegment)?.color ?? '#00C597';

  // FAB é EXCLUSIVO de "Área do Técnico™" (função única, ícone de ferramenta
  // — não 3 pontinhos). Copiar link público mudou pro 3-pontinhos do rodapé.
  const speedDialActions: SpeedDialAction[] = [
    {
      icon: AreaTecnicoIcon,
      label: 'Área do Técnico™',
      onClick: () => setToolsOpen(true),
      bare: true,
    },
  ];

  // Helper to safely extract joined object (Supabase may return array for some joins)
  const unwrapJoin = (val: any) => Array.isArray(val) ? val[0] || null : val;

  // Resolve o estado de auth ANTES de escolher o caminho de leitura.
  // Regras:
  // - `?modo=cliente` → sempre modo público (anon), com ou sem sessão.
  // - sem `?modo=cliente` E SEM sessão (ex: cliente final abrindo o link puro
  //   em guia anônima) → redireciona pra MESMA URL com `?modo=cliente`
  //   (preserva demais query params, REPLACE pra não criar loop nem sujar o
  //   histórico). Mantemos `isAuthenticated = null` durante o redirect pra a
  //   tela ficar no loading e NÃO disparar o fetch autenticado que falharia.
  // - sem `?modo=cliente` E COM sessão (técnico logado) → modo autenticado.
  useEffect(() => {
    if (forceReadOnly) {
      setIsAuthenticated(false);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) {
        setIsAuthenticated(true);
        return;
      }
      // Sem sessão e sem `modo=cliente`: cai no modo público preservando params.
      const params = new URLSearchParams(searchParams);
      params.set('modo', 'cliente');
      navigate({ search: `?${params.toString()}` }, { replace: true });
      // Não seta isAuthenticated: a tela segue no loading até a nova URL
      // remontar o efeito com forceReadOnly === true.
    });
    return () => { active = false; };
  }, [forceReadOnly, searchParams, navigate]);

  const fetchFormResponses = async () => {
    if (!resolvedOsId) return;
    const { data } = await db
      .from('form_responses')
      .select('id, question_id, response_value, response_photo_url, response_video_url, equipment_id, question:form_questions(id, question, question_type, options, description, position, template_id)')
      .eq('service_order_id', resolvedOsId);
    if (data) {
      // Normalize: unwrap question join (may be array in some PostgREST versions)
      const normalized = (data as any[]).map(r => ({
        ...r,
        question: unwrapJoin(r.question),
      }));
      setPublicFormResponses(normalized);
    }
  };

  const fetchTechnicianProfile = useCallback(async () => {
    if (!resolvedOsId) return;
    // Try technician_id first, then fall back to first assignee
    const { data: so } = await db.from('service_orders').select('technician_id').eq('id', resolvedOsId).maybeSingle();
    let userId = (so as any)?.technician_id;
    if (!userId) {
      const { data: assignees } = await db
        .from('service_order_assignees')
        .select('user_id')
        .eq('service_order_id', resolvedOsId)
        .limit(1);
      userId = (assignees as any)?.[0]?.user_id;
    }
    if (userId) {
      const { data: profile } = await db.from('profiles').select('full_name, avatar_url').eq('user_id', userId).maybeSingle();
      if (profile) setTechnicianProfile(profile);
    }
  }, [resolvedOsId, db]);
  const fetchEquipmentItems = async () => {
    if (!resolvedOsId) return;
    try {
      const { data, error } = await db
        .from('service_order_equipment')
        .select(`
          id,
          equipment_position,
          checklist_position,
          equipment_id,
          form_template_id,
          equipment:equipment(id, name, brand, model, location, photo_url, category:equipment_categories(id, name, color)),
          form_template:form_templates(
            id,
            name,
            service_type_links:form_template_service_types(
              service_type_id,
              service_type:service_types(id, name, color)
            )
          )
        `)
        .eq('service_order_id', resolvedOsId)
        .order('equipment_position', { ascending: true })
        .order('checklist_position', { ascending: true });

      if (error) throw error;
      const unwrap = <T,>(value: T | T[] | null): T | null => (
        Array.isArray(value) ? (value[0] ?? null) : value
      );
      const items = ((data || []) as any[]).map(row => {
        const formTemplate = unwrap(row.form_template);
        return {
          ...row,
          equipment: unwrap(row.equipment),
          form_template: formTemplate
            ? {
                ...formTemplate,
                service_type_links: (formTemplate.service_type_links ?? []).map((link: any) => ({
                  ...link,
                  service_type: unwrap(link.service_type),
                })),
              }
            : null,
        };
      }) as EquipmentItem[];

      // Ambiente por equipamento (modo autenticado): o anônimo já recebe
      // `environment_name` pronto do payload de get_public_os. Aqui resolvemos via
      // contract_items (equipment_id → contract_environments.identificacao) e
      // mesclamos — mesmo dado/shape nos dois modos. Sem contrato/ambiente: null.
      const contractId = (serviceOrder as any)?.contract_id || null;
      const equipmentIds = Array.from(
        new Set(items.map((it) => it.equipment_id).filter(Boolean) as string[])
      );
      if (contractId && equipmentIds.length > 0) {
        const { data: ciRows } = await db
          .from('contract_items')
          .select('equipment_id, sort_order, first_os_excluded_questions, environment:contract_environments(identificacao)')
          .eq('contract_id', contractId)
          .in('equipment_id', equipmentIds);
        if (ciRows) {
          const envByEqId = new Map<string, string>();
          // Âncora por equipamento (fatia F3): question_ids excluídos da 1ª OS.
          const excludedByEqId = new Map<string, Set<string>>();
          const sorted = [...(ciRows as any[])].sort(
            (a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity)
          );
          for (const row of sorted) {
            const eqId = row.equipment_id;
            const env = Array.isArray(row.environment) ? row.environment[0] : row.environment;
            const name = env?.identificacao ?? null;
            if (eqId && name && !envByEqId.has(eqId)) envByEqId.set(eqId, name);
            // Normaliza o jsonb (array de ids) num Set. 1 contract_item por
            // equipamento neste contrato → 1ª linha vista vence.
            if (eqId && !excludedByEqId.has(eqId)) {
              const raw = row.first_os_excluded_questions;
              const ids = Array.isArray(raw)
                ? raw.filter((x: unknown): x is string => typeof x === 'string')
                : [];
              excludedByEqId.set(eqId, new Set(ids));
            }
          }
          items.forEach((it) => {
            it.environment_name = it.equipment_id ? envByEqId.get(it.equipment_id) ?? null : null;
          });
          setExcludedQuestionsByEquipment(excludedByEqId);
        } else {
          setExcludedQuestionsByEquipment(new Map());
        }
      } else {
        // OS avulsa ou sem equipamentos → sem flag (âncora pelo template).
        setExcludedQuestionsByEquipment(new Map());
      }

      setEquipmentItems(items);
    } catch (error) {
      console.error('Error fetching equipment items:', error);
    }
  };

  // Aplica o branding white-label (estado + cor primária via CSS var).
  // SEMPRE reseta antes — não permite vazar nome/logo/cor entre OSes/empresas
  // (regra-lei #2 — white-label não vaza entre tenants).
  const applyCompany = useCallback((data: any | null) => {
    setCompany(null);
    if (!data) return;

    setCompany(data);

    // Apply white label primary color to CSS custom property for this page
    if (data.white_label_enabled && data.white_label_primary_color) {
      const hex = data.white_label_primary_color;
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      if (result) {
        let r = parseInt(result[1], 16) / 255;
        let g = parseInt(result[2], 16) / 255;
        let b = parseInt(result[3], 16) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0, l = (max + min) / 2;
        if (max !== min) {
          const d2 = max - min;
          s = l > 0.5 ? d2 / (2 - max - min) : d2 / (max + min);
          switch (max) {
            case r: h = ((g - b) / d2 + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d2 + 2) / 6; break;
            case b: h = ((r - g) / d2 + 4) / 6; break;
          }
        }
        const hsl = `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
        // Texto (branco ou escuro-neutro) derivado da MESMA cor da OS visitada —
        // sem isso o botão cairia no --primary-foreground herdado do :root
        // (branco fixo), ilegível pra marcas claras do tenant exibido aqui.
        const { primary: resolvedPrimary, foreground } = resolvePrimaryContrast(hsl);
        document.documentElement.style.setProperty('--primary', resolvedPrimary);
        document.documentElement.style.setProperty('--primary-foreground', foreground);
        document.documentElement.style.setProperty('--ring', resolvedPrimary);
      }
    }
  }, []);

  const fetchCompany = useCallback(async (companyId?: string | null) => {
    const resolvedCompanyId = companyId || null;
    if (!resolvedCompanyId) {
      applyCompany(null);
      return;
    }

    const { data } = await db
      .from('company_settings')
      .select('*')
      .eq('company_id', resolvedCompanyId)
      .maybeSingle();

    applyCompany(data || null);
  }, [applyCompany, db]);

  // "Embeleza" a barra de endereço: se a OS foi aberta por UUID antigo (ou slug
  // diferente), reescreve a URL para `slug-do-nome-<codigo>` preservando a query
  // (`?modo=cliente` etc.) sem recarregar a página. Só roda quando temos o
  // `public_short_code` em mãos; nunca inventa. UUID antigo continua resolvendo.
  const canonicalizeUrl = useCallback(
    (shortCode?: string | null, customerName?: string | null, serviceName?: string | null) => {
      if (!shortCode) return;
      const segment = buildSlugSegment([customerName, serviceName], shortCode, 'os');
      const target = `/os-tecnico/${segment}`;
      if (location.pathname === target) return;
      navigate(`${target}${location.search}`, { replace: true });
    },
    [navigate, location.pathname, location.search],
  );

  // MODO CLIENTE (anon): toda a leitura passa por UMA RPC SECURITY DEFINER
  // (`get_public_os`) que recebe só o id e devolve aquela OS. Substitui as
  // leituras anon diretas que enumeravam todas as OSs de todas as empresas.
  const fetchPublicOS = useCallback(async (opts?: { isPoll?: boolean }): Promise<void> => {
    if (!id) return;
    try {
      // Resolve por UUID antigo OU por código curto do slug amigável.
      // get_public_os_by_code casa pela coluna `public_short_code` e delega pro
      // mesmo payload de get_public_os; ambos retornam NULL se não encontrar.
      const { data, error } = isUuid(id)
        ? await supabaseAnon.rpc('get_public_os', { p_os_id: id })
        : await supabaseAnon.rpc('get_public_os_by_code', {
            p_code: extractShortCode(id) ?? '',
          });
      if (error) throw error;
      if (!data) {
        setServiceOrder(null);
        return;
      }
      const payload = data as any;

      // service_order + joins que a página lê direto do objeto
      const so = {
        ...payload.service_order,
        customer: payload.customer || null,
        equipment: payload.equipment || null,
        form_template: payload.form_template || null,
        service_type: payload.service_type || null,
      };
      setServiceOrder(so as any);
      // Auto-canonical: o payload (to_jsonb da OS) já traz `public_short_code`,
      // e customer/service_type vêm nos joins — então embelezamos a URL também
      // no modo anônimo. Só na carga inicial pra não brigar com o poll.
      if (!opts?.isPoll) {
        canonicalizeUrl(
          so.public_short_code,
          payload.customer?.name,
          payload.service_type?.name,
        );
      }
      // Contrato (pra selo de conformidade PMOC no modo público). Backend
      // adiciona is_pmoc + pmoc_legal_compliance_text ao objeto contract.
      // `payload` já é `any`, então o acesso não introduz novo cast.
      setPublicContract(payload.contract || null);
      setCheckInTime(so.check_in_time ?? null);
      setCheckOutTime(so.check_out_time ?? null);
      setCheckInLocation((so.check_in_location as any) ?? null);
      setCheckOutLocation((so.check_out_location as any) ?? null);
      const existingPmocStatus = so.pmoc_conformity_status as
        | 'conforme' | 'parcial' | 'nao_conforme' | null | undefined;
      if (existingPmocStatus) setConformityStatus(existingPmocStatus);
      const existingPmocNotes = so.pmoc_conformity_notes as string | null | undefined;
      if (existingPmocNotes) setConformityNotes(existingPmocNotes);

      // photos (os_photos.*) já ordenadas por created_at asc no servidor
      setPhotos((payload.photos || []) as OSPhoto[]);

      // equipment_items (service_order_equipment + joins)
      setEquipmentItems((payload.equipment_items || []) as unknown as EquipmentItem[]);

      // form_responses + question join (espelha o select da página)
      setPublicFormResponses(payload.form_responses || []);

      // activities (checklist da visita) — já no shape firme de ReportChecklistItem.
      // RLS bloqueia a tabela pro anon, então só chegam por aqui.
      setPublicActivities(
        ((payload.activities || []) as any[]).map((a) => ({
          id: a.id,
          equipment_id: a.equipment_id ?? null,
          equipment_name: a.equipment_name ?? null,
          description: a.description ?? '',
          section: a.section ?? null,
          component: a.component ?? null,
          guidance: a.guidance ?? null,
          conformity_status: a.conformity_status ?? null,
          is_measurement: a.is_measurement === true,
          measured_value: a.measured_value ?? null,
          unit: a.unit ?? null,
          expected_min: a.expected_min ?? null,
          expected_max: a.expected_max ?? null,
          sort_order: a.sort_order ?? 0,
          // Forward-compat: o payload público ainda não traz freq_code (precisa de
          // migration no get_public_os). Sem ele, o cabeçalho de tipo de visita
          // simplesmente não aparece no modo cliente — sem quebrar.
          freq_code: a.freq_code ?? null,
          photos: Array.isArray(a.photos) ? a.photos.filter(Boolean) : [],
          form_template_id: a.form_template_id ?? null,
        })) as ReportChecklistItem[]
      );

      // technician profile (full_name, avatar_url)
      setTechnicianProfile(payload.technician || null);

      // rating (NPS/estrelas) — shape SEM token; usado no bloco "carona" de
      // avaliação que aparece no modo cliente quando a OS está concluída.
      setRating((payload.rating as PublicOsRating | null) || null);

      // survey_enabled + nps_config (pergunta/estrelas) — controlam o bloco de
      // avaliação no modo cliente. get_public_os sempre devolve defaults.
      setSurveyEnabled(payload.survey_enabled === true);
      setNpsConfig((payload.nps_config as PublicNpsConfig | null) || null);
      setNpsCriteria((payload.nps_criteria as PublicNpsCriterion[] | null) || []);

      // company white-label — só na carga inicial (o reset interno causaria
      // flicker do logo a cada poll; o branding não muda durante a OS).
      if (!opts?.isPoll) {
        applyCompany(payload.company_settings || null);
        // Locale da empresa (language/currency/timezone) — vem via COALESCE no
        // servidor, sempre preenchido. Alimenta o PublicAppLocaleProvider.
        const cs = payload.company_settings;
        if (cs) {
          setPublicLocale({
            language: cs.language || 'pt-br',
            currency: cs.currency || 'BRL',
            timezone: cs.timezone || 'America/Sao_Paulo',
          });
        }
      }
    } catch (error: any) {
      const tErr = MESSAGES[publicLocale.language as keyof typeof MESSAGES]?.app?.os?.publicView
        ?? MESSAGES['pt-br'].app.os.publicView;
      toast({
        variant: 'destructive',
        title: tErr.loadError,
        description: getErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  }, [id, toast, applyCompany, canonicalizeUrl, publicLocale.language]);

  const fetchServiceOrder = useCallback(async () => {
    try {
      // Resolve por UUID antigo (`id`) OU por código curto do slug amigável
      // (`public_short_code`). `public_short_code` entra no select pra termos o
      // código em mãos no auto-canonical abaixo.
      let query = db
        .from('service_orders')
        .select(`
          *,
          public_short_code,
          customer:customers(id, name, phone, celular, address, city, state, document, photo_url, latitude, longitude),
          equipment:equipment(id, name, brand, model, serial_number, location, capacity),
          form_template:form_templates(id, name),
          service_type:service_types!service_orders_service_type_id_fkey(id, name, color),
          contract:contracts(id, name, start_date, frequency_type, frequency_value, horizon_months)
        `);
      query = isUuid(id)
        ? query.eq('id', id!)
        : query.eq('public_short_code', extractShortCode(id) ?? '');
      const { data, error } = await query.maybeSingle();

      // PGRST116 with "0 rows" leaks through some supabase-js versions despite
      // .maybeSingle() — treat it as a clean not-found, never as a UI error.
      if (error && error.code !== 'PGRST116') throw error;
      if (!data) {
        setServiceOrder(null);
        return;
      }

      setServiceOrder(data as any);
      // Auto-canonical: embeleza a barra de endereço pra slug-<codigo>,
      // preservando a query string. UUID antigo continua resolvendo a OS.
      canonicalizeUrl(
        (data as any).public_short_code,
        (data as any).customer?.name,
        (data as any).service_type?.name,
      );
      setCheckInTime(data.check_in_time);
      setCheckOutTime(data.check_out_time);
      setCheckInLocation(data.check_in_location as any);
      setCheckOutLocation(data.check_out_location as any);
      // Onda D v1.9.x — hidrata classificação PMOC se já existir (re-abertura
      // da tela após salvar offline e antes de finalizar)
      const existingPmocStatus = (data as any)?.pmoc_conformity_status as
        | 'conforme'
        | 'parcial'
        | 'nao_conforme'
        | null
        | undefined;
      if (existingPmocStatus) setConformityStatus(existingPmocStatus);
      const existingPmocNotes = (data as any)?.pmoc_conformity_notes as string | null | undefined;
      if (existingPmocNotes) setConformityNotes(existingPmocNotes);
      await fetchCompany((data as any).company_id);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: MESSAGES['pt-br'].app.os.publicView.loadError,
        description: getErrorMessage(error),
      });
    } finally {
      setLoading(false);
    }
  }, [id, toast, fetchCompany, db, canonicalizeUrl]);

  useEffect(() => {
    // Espera a resolução do estado de auth pra escolher o caminho de leitura.
    if (!id || isAuthenticated === null) return;
    if (isAuthenticated === false) {
      // Modo cliente/público (anon): UMA RPC SECURITY DEFINER carrega tudo.
      fetchPublicOS();
    } else {
      // Modo autenticado (técnico): só o carregamento da OS aqui — ele resolve o
      // slug amigável e seta o uuid real (serviceOrder.id). As leituras laterais
      // (fotos/equipamentos/respostas/perfil) são keyed por uuid e rodam no efeito
      // abaixo, disparado quando `resolvedOsId` fica disponível (UUID antigo já
      // vale de imediato; slug só após a OS carregar).
      fetchServiceOrder();
    }
    return () => {
      // Ao sair da OS, restaura a marca DO VIEWER LOGADO a partir do cache
      // (cross-tenant safe: é a cor do tenant de quem está logado, nunca a da
      // OS visitada — que pode ser de outra empresa). Sem cache (cliente anon)
      // cai no default. Antes isso fazia removeProperty → flash verde ao sair.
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
      } catch (_) {
        // localStorage pode lançar em modo privado/iOS — cai no default.
        root.removeProperty('--primary');
        root.removeProperty('--ring');
        root.removeProperty('--primary-foreground');
      }
    };
  }, [id, isAuthenticated, fetchPublicOS, fetchServiceOrder]);

  // Leituras laterais do modo autenticado, keyed pelo UUID REAL da OS. Roda assim
  // que `resolvedOsId` existe (imediato pra UUID; pós-load pra slug amigável),
  // evitando o 22P02 que ocorreria se consultassem o slug cru.
  useEffect(() => {
    if (isAuthenticated !== true || !resolvedOsId) return;
    fetchPhotos();
    fetchEquipmentItems();
    fetchFormResponses();
    fetchTechnicianProfile();
    // fetchPhotos/fetchEquipmentItems/fetchFormResponses são estáveis o bastante
    // (sem deps externas que mudem fora de resolvedOsId/db); fetchTechnicianProfile
    // já depende de resolvedOsId. contractId entra na dep pra fetchEquipmentItems
    // re-resolver o ambiente quando o contrato da OS chega DEPOIS (URL = UUID cru,
    // serviceOrder ainda null na 1ª passada) — sem isso o ambiente não viria.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, resolvedOsId, (serviceOrder as any)?.contract_id, fetchTechnicianProfile]);

  // Datas REAIS das visitas do contrato (FIX 2). Busca os scheduled_date de
  // TODAS as OSs do mesmo contract_id pra usar como calendário do filtro de
  // perguntas por visita — em vez de reconstruir e divergir. Só roda quando a OS
  // é de contrato. Falha/vazio → mantém [] → o helper mostra tudo.
  useEffect(() => {
    const contractId = (serviceOrder as any)?.contract_id;
    if (!contractId) {
      setContractVisitDates([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await db
          .from('service_orders')
          .select('scheduled_date')
          .eq('contract_id', contractId)
          .order('scheduled_date', { ascending: true });
        if (error) throw error;
        if (cancelled) return;
        const dates = (data || [])
          .map((r: any) => r.scheduled_date as string | null)
          .filter((d): d is string => !!d);
        setContractVisitDates(dates);
      } catch {
        if (!cancelled) setContractVisitDates([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [(serviceOrder as any)?.contract_id, db]);

  // Modo cliente (anon): sem realtime (as policies anon caem). Atualização "ao
  // vivo" via polling leve da RPC a cada ~20s, só enquanto a aba está visível.
  useEffect(() => {
    if (!id || isAuthenticated !== false) return;

    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') fetchPublicOS({ isPoll: true });
      }, 20000);
    };
    const stop = () => {
      if (timer) { clearInterval(timer); timer = null; }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchPublicOS({ isPoll: true }); // refresh imediato ao voltar pra aba
        start();
      } else {
        stop();
      }
    };

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [id, isAuthenticated, fetchPublicOS]);

  // Modo autenticado: realtime nativo (técnico logado lê as tabelas direto).
  // Os filtros são por coluna UUID — precisam do uuid REAL da OS (slug amigável
  // nunca casaria o filtro). Por isso o canal só sobe quando `resolvedOsId` existe.
  useEffect(() => {
    if (!resolvedOsId || isAuthenticated !== true) return;

    const channel = db
      .channel(`os-realtime-${resolvedOsId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_orders', filter: `id=eq.${resolvedOsId}` },
        () => { fetchServiceOrder(); fetchTechnicianProfile(); }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'form_responses', filter: `service_order_id=eq.${resolvedOsId}` },
        () => { fetchFormResponses(); }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'os_photos', filter: `service_order_id=eq.${resolvedOsId}` },
        () => { fetchPhotos(); }
      )
      .subscribe();

    return () => { db.removeChannel(channel); };
  }, [resolvedOsId, isAuthenticated, fetchServiceOrder, fetchTechnicianProfile]);

  // Reflete o rollup de conformidade do checklist da visita na OS em tempo real,
  // conforme o técnico marca conforme/não-conforme. Idempotente: só grava quando
  // o rollup difere do que já está em service_orders.pmoc_conformity_status.
  // Não roda se a OS já foi concluída (status final não se reabre por aqui).
  useEffect(() => {
    if (isAuthenticated !== true || !resolvedOsId || !hasChecklist || !checklistRollup) return;
    if (serviceOrder?.status === 'concluida' || serviceOrder?.status === 'cancelada') return;
    if ((serviceOrder as any)?.pmoc_conformity_status === checklistRollup) return;
    supabase
      .from('service_orders')
      .update({ pmoc_conformity_status: checklistRollup })
      .eq('id', resolvedOsId)
      .then(({ error }) => {
        if (!error) {
          setServiceOrder((prev) =>
            prev ? ({ ...prev, pmoc_conformity_status: checklistRollup } as any) : prev
          );
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedOsId, isAuthenticated, hasChecklist, checklistRollup, serviceOrder?.status, (serviceOrder as any)?.pmoc_conformity_status]);

  const fetchPhotos = async () => {
    if (!resolvedOsId) return;
    try {
      const { data, error } = await db
        .from('os_photos')
        .select('*')
        .eq('service_order_id', resolvedOsId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setPhotos(data || []);
    } catch (error: any) {
      console.error('Error fetching photos:', error);
    }
  };

  const getCurrentLocation = (): Promise<{ lat: number; lng: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error(tFlow.geoNotSupported));
        return;
      }

      const successHandler = (position: GeolocationPosition) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      };

      const buildMessage = (code: number, isFallback: boolean): string => {
        switch (code) {
          case 1 /* PERMISSION_DENIED */:
            return tFlow.geoDenied;
          case 2 /* POSITION_UNAVAILABLE */:
            return isFallback ? tFlow.geoUnavailableFallback : tFlow.geoUnavailable;
          case 3 /* TIMEOUT */:
            return isFallback ? tFlow.geoTimeoutFallback : tFlow.geoTimeout;
          default:
            return tFlow.geoUnknown;
        }
      };

      // Tentativa 1: GPS preciso, sem cache
      navigator.geolocation.getCurrentPosition(
        successHandler,
        (errorHighAccuracy: GeolocationPositionError) => {
          // Fail-fast: permissão negada nunca melhora com retry
          if (errorHighAccuracy.code === errorHighAccuracy.PERMISSION_DENIED) {
            reject(new Error(buildMessage(errorHighAccuracy.code, false)));
            return;
          }

          // Tentativa 2: low accuracy (cell tower / wifi) com cache de 60s
          navigator.geolocation.getCurrentPosition(
            successHandler,
            (errorLowAccuracy: GeolocationPositionError) => {
              // Se a 2ª tentativa também falhou, usa o código da 2ª tentativa
              // (mais informativo — TIMEOUT no fallback significa que nem GPS
              // nem rede deram conta no tempo combinado).
              reject(new Error(buildMessage(errorLowAccuracy.code, true)));
            },
            { enableHighAccuracy: false, timeout: 30000, maximumAge: 60000 }
          );
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  };

  // Periodic geo tracking while OS is em_andamento or a_caminho
  const isTracking = (serviceOrder?.status === 'em_andamento' || serviceOrder?.status === 'a_caminho' || serviceOrder?.status === 'pausada') && isAuthenticated === true;

  // Status atual em ref pra o callback de posição (estável) saber se ainda estamos
  // em "a_caminho" sem virar dependência que re-subscreve o watcher.
  const aCaminhoRef = useRef(false);
  aCaminhoRef.current = serviceOrder?.status === 'a_caminho';

  // A cada tick do GPS (reusa o MESMO watchPosition do tracking), atualiza a origem
  // da rota só quando o técnico andou ~50m OU passaram >=15s desde a última origem.
  // Esse throttle é o que evita recomputar a rota OSRM a cada leitura do GPS.
  const MIN_MOVE_KM = 0.05; // ~50 metros
  const MIN_INTERVAL_MS = 15_000; // 15 segundos
  const handleLivePosition = useCallback((lat: number, lng: number) => {
    if (!aCaminhoRef.current) return;
    const now = Date.now();
    const last = lastOriginRef.current;
    if (last) {
      const movedKm = haversineDistance(last.lat, last.lng, lat, lng);
      if (movedKm < MIN_MOVE_KM && now - lastOriginAtRef.current < MIN_INTERVAL_MS) {
        return; // não mexeu o suficiente nem passou tempo bastante
      }
    }
    lastOriginRef.current = { lat, lng };
    lastOriginAtRef.current = now;
    setTechOrigin({ lat, lng });
  }, []);

  // Reusa o watcher de tracking pra alimentar a origem ao vivo (sem 2º GPS watch).
  useGeoTracking(resolvedOsId ?? undefined, isTracking, handleLivePosition);

  // Seed inicial da origem ao entrar em "a_caminho" (o watchPosition do tracking
  // pode levar alguns segundos pro 1º tick). Falha de GPS/permissão não bloqueia:
  // o mapa degrada e os botões de navegação seguem funcionando por endereço.
  // Ao SAIR do a_caminho, zera a origem e o estado de throttle.
  useEffect(() => {
    if (serviceOrder?.status !== 'a_caminho' || isAuthenticated !== true) {
      lastOriginRef.current = null;
      lastOriginAtRef.current = 0;
      setTechOrigin(null);
      return;
    }
    let cancelled = false;
    getCurrentLocation()
      .then((loc) => {
        if (cancelled) return;
        // Só semeia se o watcher ao vivo ainda não tiver dado o 1º tick.
        if (!lastOriginRef.current) {
          lastOriginRef.current = loc;
          lastOriginAtRef.current = Date.now();
          setTechOrigin(loc);
        }
      })
      .catch(() => { /* GPS negado/indisponível: mapa some, sem flood de toast */ });
    return () => { cancelled = true; };
    // getCurrentLocation é estável (sem deps externas relevantes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceOrder?.status, isAuthenticated]);

  const handleCheckIn = async () => {
    try {
      const location = await getCurrentLocation();
      const now = new Date().toISOString();

      // Autor real do check-in (rastreio do relatório de OS). Falha em
      // resolver o usuário NUNCA bloqueia o check-in — o trigger do banco
      // carimba auth.uid() como rede de segurança se vier null.
      const checkInAuthorId = currentUser?.id ?? null;

      assertRowsAffected(
        await supabase
          .from('service_orders')
          .update({
            check_in_time: now,
            check_in_location: location,
            check_in_by: checkInAuthorId,
            status: 'em_andamento',
          }, { count: 'exact' })
          .eq('id', resolvedOsId),
        'update',
      );

      if (resolvedOsId) {
        recordLocationEvent(resolvedOsId, location.lat, location.lng, 'check_in');
      }

      setCheckInTime(now);
      setCheckInLocation(location);
      setServiceOrder((prev) => prev ? { ...prev, status: 'em_andamento' as OsStatus, check_in_time: now, check_in_by: checkInAuthorId } : null);

      toast({ title: tFlow.toastCheckInDone });

      // Endereço em BACKGROUND: o check-in já gravou {lat,lng} (rápido, sem
      // depender da rede). Quando o reverse geocode resolver, faz um UPDATE leve
      // só do check_in_location incluindo o address (patch idempotente).
      reverseGeocodeShort(location.lat, location.lng)
        .then(async (address) => {
          if (!address || !resolvedOsId) return;
          const located: GeoLocation = { ...location, address };
          setCheckInLocation(located);
          await supabase
            .from('service_orders')
            .update({ check_in_location: located })
            .eq('id', resolvedOsId);
        })
        .catch(() => { /* sem endereço: fica só a coordenada já gravada */ });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: tFlow.toastCheckInError,
        description: getErrorMessage(error),
      });
    }
  };

  // Ponto ÚNICO de decisão pré-finalização (v1.22.0). Os DOIS caminhos que
  // finalizam a OS (handleFinishOS→confirm modal, e o atalho do checklist em
  // branco→handleMarkRestAndFinish) passam por aqui ANTES de decidir o próximo
  // passo. Com consumo pra confirmar, o resumo editável SUBSTITUI o próximo
  // passo de cada caminho (ele mesmo finaliza via handleConfirmConsumptionAndFinish).
  // Sem consumo (toggle desligado OU nenhuma linha lançada), `fallback` roda o
  // comportamento de sempre — exatamente igual ao de antes desta feature.
  const finishWithConsumptionGate = (fallback: () => void | Promise<void>) => {
    if (stockConsumptionEnabled && osMaterialLines.length > 0) {
      setConsumptionSummaryOpen(true);
      return;
    }
    return fallback();
  };

  // onConfirm do resumo de consumo: baixa o estoque e SEMPRE finaliza a OS em
  // seguida, dê certo ou não a baixa. Regra-lei da feature: consumo de estoque
  // NUNCA pode travar o fechamento da OS em campo. O try/catch cobre a chamada
  // inteira (commitConsumption + toast) e o `finally` garante proceedFinishOS
  // mesmo se algo além do esperado explodir no meio do caminho.
  const handleConfirmConsumptionAndFinish = async (lines: CommitLineInput[]) => {
    setConfirmingConsumption(true);
    try {
      const result = await commitConsumption(lines);
      if (result.warnings.length > 0) {
        toast({ title: tStock.toastCommittedNegative });
      } else {
        toast({ title: tStock.toastCommitted });
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: tStock.toastCommitFailed,
        description: tStock.toastCommitFailedDesc,
      });
    } finally {
      setConfirmingConsumption(false);
      await proceedFinishOS();
    }
  };

  const handleFinishOS = async () => {
    // Não deixa a OS ultrapassar a gravação da última resposta/assinatura. Os
    // botões também ficam desabilitados, mas este gate cobre chamadas indiretas.
    if (hasPendingFormSaves) return;
    if (!allFormsValid) {
      // Item 7: se TODAS as obrigatórias pendentes forem auto-preenchíveis
      // (conformidade/boolean) e NENHUMA for de texto/número/seleção, oferecemos o
      // atalho "marcar restantes como Conforme e finalizar" (mesmo modal do PMOC),
      // em vez de só bloquear. Se houver QUALQUER pendência não auto-preenchível,
      // mantém o bloqueio (o técnico precisa responder essas à mão).
      if (formAutoFillableCount > 0 && !formHasNonAutoFillableMissing) {
        setPendingChecklistCount(formAutoFillableCount);
        setChecklistGapOpen(true);
        return;
      }
      toast({
        variant: 'destructive',
        title: tFlow.toastMissingRequired,
        description: tFlow.toastMissingRequiredDesc.replace('{fields}', `${allMissingQuestions.slice(0, 3).join(', ')}${allMissingQuestions.length > 3 ? '...' : ''}`),
      });
      return;
    }

    if ((serviceOrder as any)?.require_tech_signature && !techSignature) {
      toast({ variant: 'destructive', title: tFlow.toastTechSigRequired });
      return;
    }
    // Assinatura do cliente atendida por: assinatura no local, assinatura que já
    // chegou pelo link ou link enviado e ainda válido (entra depois).
    if (
      osSignatureFields?.require_client_signature
      && !clientSignature
      && !persistedClientSignature
      && !clientSignaturePendingRemote
    ) {
      toast({ variant: 'destructive', title: tFlow.toastClientSigRequired });
      return;
    }

    // Onda D v1.9.x — validação de conformidade PMOC
    if (isPmocOrder) {
      if (!conformityStatus) {
        toast({
          variant: 'destructive',
          title: tFlow.toastPmocRequired,
          description: tFlow.toastPmocRequiredDesc,
        });
        return;
      }
      if ((conformityStatus === 'parcial' || conformityStatus === 'nao_conforme') && !conformityNotes.trim()) {
        toast({
          variant: 'destructive',
          title: tFlow.toastPmocNotesRequired,
          description: tFlow.toastPmocNotesRequiredDesc,
        });
        return;
      }
    }

    // OS PMOC com checklist: se ainda há itens sem resposta, NÃO finaliza direto.
    // Abre o modal mostrando quantos faltam (voltar e preencher OU marcar
    // restantes como Conforme e concluir). OS comum não passa por aqui.
    if (isPmocOrder && hasChecklist) {
      // Atividades de conformidade ainda em branco.
      const conformityBlanks = checklistActivities.filter(
        (a) => !a.form_template_id && !a.conformity_status
      ).length;
      // Checklists personalizados (form_template) com perguntas OBRIGATÓRIAS
      // ainda sem resposta — contam como pendência (não podem ser auto-marcadas).
      // CRÍTICO: considera SÓ as perguntas VISÍVEIS nesta visita (mesma fonte do
      // VisitChecklistPanel — frequência por pergunta + âncora "1ª OS" por
      // equipamento). Pergunta que não vence nesta visita não aparece na tela e
      // não pode bloquear a finalização, senão a OS PMOC fica impossível de fechar.
      const templateBlanks = checklistActivities.filter((a) => {
        if (!a.form_template_id) return false;
        const qs = visibleQuestionsForActivity(
          a,
          checklistFormQuestions,
          visibilityForEquipment,
          getChecklistFormResponse,
        );
        return !isTemplateActivityComplete(qs, (qid) =>
          getChecklistFormResponse(a.equipment_id ?? null, qid)
        );
      }).length;
      const blanks = conformityBlanks + templateBlanks;
      if (blanks > 0) {
        setPendingChecklistCount(blanks);
        setChecklistGapOpen(true);
        return;
      }
    }

    // Tudo OK e sem pendência de checklist → decide entre o resumo de consumo
    // (se houver material lançado) e o confirm "Finalizar OS?" de sempre (evita
    // miss-click). proceedFinishOS roda só no OK de um dos dois.
    finishWithConsumptionGate(() => setFinishConfirmOpen(true));
  };

  // Confirmação do modal "Finalizar OS?" (caminho tudo-OK). handleMarkRestAndFinish
  // NÃO passa por aqui — lá o técnico já confirmou explicitamente.
  const handleConfirmFinish = async () => {
    setFinishConfirmOpen(false);
    await proceedFinishOS();
  };

  // Conclusão efetiva da OS (após validações e, quando aplicável, a decisão do
  // modal de checklist em branco). Isolada pra ser reusada pelo modal.
  const proceedFinishOS = async () => {
    if (fieldBudget.draft) {
      setBudgetEditorOpen(true);
      toast({ variant: 'destructive', title: 'Confira os serviços e valores', description: 'Há alterações guardadas neste aparelho. Salve antes de finalizar a OS.' });
      return;
    }

    setFinishing(true);
    try {
      const rawLocation = await getCurrentLocation();
      const now = new Date().toISOString();

      // Aqui é o fim/confirmação: dá pra AWAIT o endereço conciso (o util já tem
      // fallback interno → null sem travar). Geocode falhou? grava só {lat,lng}.
      const checkOutAddress = await reverseGeocodeShort(rawLocation.lat, rawLocation.lng);
      const location: GeoLocation = checkOutAddress
        ? { ...rawLocation, address: checkOutAddress }
        : rawLocation;

      const updateData: any = {
        check_out_time: now,
        check_out_location: location,
        // Autor real do check-out (rastreio do relatório de OS). Falha em
        // resolver o usuário NUNCA bloqueia o fechamento — trigger do banco
        // carimba auth.uid() como rede de segurança se vier null.
        check_out_by: currentUser?.id ?? null,
        status: 'concluida',
        // Conclusão de verdade limpa a marca de finalização parcial (caso a OS
        // tenha passado por "Finalizar Parcialmente" antes).
        partial_finish: false,
      };
      if (techSignature) {
        updateData.tech_signature = techSignature;
        updateData.tech_signature_at = techSignatureAt ?? now;
        // Carimbo legal: SÓ geo do momento (nome NÃO é gravado — decisão CEO).
        // Fallback de geo pro check-out/check-in se o GPS falhou na assinatura.
        updateData.tech_signed_location = techSignedLocation ?? location ?? checkInLocation ?? null;
      }
      if (clientSignature) {
        updateData.client_signature = clientSignature;
        updateData.client_signature_at = clientSignatureAt ?? now;
        updateData.client_signed_location = clientSignedLocation ?? location ?? checkInLocation ?? null;
      }

      // Onda D v1.9.x — persiste classificação de conformidade PMOC.
      // Colunas service_orders.pmoc_conformity_status / pmoc_conformity_notes
      // são adicionadas pela migration da Onda D; updateData é any, então
      // não precisa de @ts-expect-error aqui.
      if (isPmocOrder && conformityStatus) {
        updateData.pmoc_conformity_status = conformityStatus;
        updateData.pmoc_conformity_notes = conformityNotes.trim() || null;
      }

      // Rollup automático do checklist da visita: se a OS carrega atividades do
      // plano e o técnico não classificou manualmente, deriva o status de
      // conformidade da OS a partir das respostas (não-conforme se alguma
      // atividade for não-conforme; conforme se todas conformes; senão parcial).
      if (hasChecklist && checklistRollup && !updateData.pmoc_conformity_status) {
        updateData.pmoc_conformity_status = checklistRollup;
      }

      assertRowsAffected(
        await supabase
          .from('service_orders')
          .update(updateData, { count: 'exact' })
          .eq('id', resolvedOsId),
        'update',
      );

      // Instrumentação MVP — fire-and-forget, não bloqueia UX
      trackUsage('os_completion', { os_id: resolvedOsId });

      if (resolvedOsId) {
        const { error: ratingError } = await supabase
          .from('service_ratings')
          .insert({ service_order_id: resolvedOsId })
          .select('id')
          .maybeSingle();

        if (ratingError && ratingError.code !== '23505') {
          throw ratingError;
        }
      }

      if (resolvedOsId) {
        recordLocationEvent(resolvedOsId, location.lat, location.lng, 'check_out');
      }

      setCheckOutTime(now);
      setCheckOutLocation(location);
      setServiceOrder((prev) => prev ? { ...prev, status: 'concluida' as OsStatus, check_out_time: now, check_out_by: updateData.check_out_by, partial_finish: false } as any : null);

      toast({ title: tFlow.toastFinishDone });

      // REGRA-LEI DA FEATURE: a receita entra DEPOIS, nunca no lugar do
      // fechamento. Neste ponto a OS já está gravada como 'concluida' no banco
      // e o técnico já viu o toast de sucesso. `maybeOpen` nunca lança e nunca
      // mostra erro — se o técnico estiver sem rede, simplesmente não pergunta.
      // Última linha do try de propósito: os 3 caminhos que finalizam
      // (handleConfirmFinish, handleMarkRestAndFinish e o gate de consumo em
      // handleConfirmConsumptionAndFinish) chamam proceedFinishOS, então o
      // gancho fica aqui e NÃO é duplicado nos chamadores.
      // Modo público/cliente jamais chega aqui (o botão de finalizar não existe
      // em forceReadOnly), mas a barreira é explícita pra não depender disso.
      if (!forceReadOnly && resolvedOsId) {
        await maybeOpenRevenuePrompt({
          serviceOrderId: resolvedOsId,
          osNumber: serviceOrder?.order_number ?? null,
          customerId: serviceOrder?.customer_id ?? null,
          // Mesma fonte que a tela já usa pra exibir o cliente (serviceOrder.customer?.name).
          customerName: serviceOrder?.customer?.name ?? null,
          suggestedAmount: serviceOrder?.total_value ?? null,
        });
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: tFlow.toastFinishError,
        description: getErrorMessage(error),
      });
    } finally {
      setFinishing(false);
    }
  };

  // Escolha (b) do modal: marca TODOS os itens em branco como 'conforme' (bulk
  // update server-side, idempotente) e então conclui a OS. O conteúdo é de
  // responsabilidade do técnico/RT — facilidade de preenchimento, não auditoria.
  const handleMarkRestAndFinish = async () => {
    if (!resolvedOsId) return;
    setMarkingChecklist(true);
    try {
      // (PMOC) Só atividades de CONFORMIDADE em branco viram 'conforme'. Atividades
      // de checklist personalizado (form_template_id) não têm conformidade — não são
      // tocadas (suas perguntas continuam por conta do técnico).
      const { error } = await supabase
        .from('service_order_activities')
        .update({ conformity_status: 'conforme' })
        .eq('service_order_id', resolvedOsId)
        .is('conformity_status', null)
        .is('form_template_id', null);
      if (error) throw error;

      // (Comum/contrato — item 7) Dispara a auto-marcação das perguntas de
      // checklist do formulário: cada DynamicFormQuestions registrado preenche
      // SUAS obrigatórias conformidade/boolean em branco como "Conforme"/"Sim"
      // (texto/número/seleção NUNCA são tocados — filtro vive no componente).
      for (const fn of formAutoFillRegistry.current.values()) {
        await fn();
      }

      // Recarrega o checklist pra o rollup refletir 'conforme' nas atividades
      // que estavam em branco (proceedFinishOS deriva pmoc_conformity_status do rollup).
      await refetchChecklist();
      setChecklistGapOpen(false);
      setPendingChecklistCount(0);
      // O técnico já confirmou explicitamente neste modal — não empilha o
      // confirm "Finalizar OS?" de novo. Mesmo ponto de decisão do consumo,
      // porém: se houver material lançado, ainda passa pelo resumo antes de
      // concluir de verdade.
      await finishWithConsumptionGate(() => proceedFinishOS());
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: tFlow.toastCannotComplete,
        description: getErrorMessage(error),
      });
    } finally {
      setMarkingChecklist(false);
    }
  };

  // Selo de conformidade PMOC (Lei Federal 13.589/2018). No modo cliente (anon)
  // o hook `useIsPmocOrder` não passa na RLS, então derivamos do payload público.
  const isPublicMode = forceReadOnly;
  const canShareCurrentOrder = canShareServiceOrder(serviceOrder);
  const isPmocPublic = publicContract?.is_pmoc === true;

  // Pergunta de receita ao finalizar. Esta página troca a TELA INTEIRA assim que
  // a OS vira 'concluida' (o return do modo RELATÓRIO, mais abaixo). Se o dialog
  // vivesse só no ramo "OS aberta", ele desmontaria no mesmo instante em que a
  // pergunta deveria subir. Por isso o MESMO elemento é renderizado nos DOIS
  // returns — o estado que manda (`revenueDialogProps`) mora no hook, no topo do
  // componente, e sobrevive à troca de ramo.
  // Nunca no modo público/cliente nem pro visitante anônimo: o relatório de uma
  // OS já concluída é visível sem login, e nada financeiro pode subir ali.
  const revenuePromptEl =
    isPublicMode || isAuthenticated !== true ? null : <OsFinishRevenueDialog {...revenueDialogProps} />;
  const showPmocSeal = isPublicMode ? isPmocPublic : isPmocOrder;

  // Rótulo do tipo da OS: PMOC (contrato PMOC) / neutro (contrato comum) /
  // enum legado (avulsa). Reaproveita o sinal PMOC unificado acima; injeta um
  // `contract.is_pmoc` sintético pra função rotular sem depender do join.
  const osTypeLabel = serviceOrder
    ? getOsTypeLabel(
        {
          ...serviceOrder,
          contract: showPmocSeal
            ? { is_pmoc: true }
            : (serviceOrder as any).contract,
        },
        MESSAGES[appLocale as keyof typeof MESSAGES]?.app?.os?.typeFallback,
        {
          genericLabel:
            MESSAGES[appLocale as keyof typeof MESSAGES]?.app?.os?.typeGeneric,
        },
      )
    : '';

  // RELATÓRIO PARCIAL (link público de OS PAUSADA).
  // Quando a OS está pausada e o cliente abre o link, mostramos o relatório de
  // serviço como se estivesse concluído — porém SEM data de conclusão e exibindo
  // SÓ os equipamentos/checklists 100% preenchidos. Equipamento parcial ou em
  // branco some inteiro; ao retomar e concluir, tudo volta a aparecer.
  const isPausedPublicReport = isPublicMode && serviceOrder?.status === 'pausada';

  // Conjunto de equipamentos 100% completos no modo parcial. Chave = equipment_id
  // (atividade/resposta sem equipamento usa a chave especial '__geral__').
  // Completo = TODAS as atividades do checklist da visita respondidas
  // (conformity_status preenchido; e medição preenchida quando is_measurement)
  // E TODAS as perguntas OBRIGATÓRIAS do formulário respondidas (valor ou foto).
  // Itens opcionais não bloqueiam.
  const GENERAL_KEY = '__geral__';
  const partialCompleteKeys: Set<string> = (() => {
    const keys = new Set<string>();
    if (!isPausedPublicReport) return keys;

    // Universo de chaves candidatas (equipamentos com checklist e/ou formulário).
    const candidateKeys = new Set<string>();
    for (const a of publicActivities) candidateKeys.add(a.equipment_id ?? GENERAL_KEY);
    for (const r of publicFormResponses) candidateKeys.add(r.equipment_id ?? GENERAL_KEY);

    for (const key of candidateKeys) {
      const acts = publicActivities.filter((a) => (a.equipment_id ?? GENERAL_KEY) === key);
      const resps = publicFormResponses.filter((r) => (r.equipment_id ?? GENERAL_KEY) === key);

      // Sem nenhum item → não é "completo" (não aparece).
      if (acts.length === 0 && resps.length === 0) continue;

      // "Sem nenhuma resposta" também não aparece: exige ao menos UMA resposta
      // de fato (conformidade marcada ou resposta de formulário preenchida).
      const hasAnyAnswer =
        acts.some((a) => !!a.conformity_status) ||
        resps.some((r: any) => {
          const val = typeof r.response_value === 'string' ? r.response_value.trim() : '';
          return (val !== '' && val !== '-') || !!r.response_photo_url || !!r.response_video_url;
        });
      if (!hasAnyAnswer) continue;

      // Checklist da visita: toda atividade de CONFORMIDADE precisa de status;
      // medição exige valor numérico. Atividades de checklist PERSONALIZADO
      // (form_template_id) NÃO têm conformidade — sua completude é avaliada pelas
      // perguntas obrigatórias (requiredFormComplete abaixo), então são ignoradas
      // aqui pra não bloquear o equipamento eternamente.
      const activitiesComplete = acts.every((a) => {
        if ((a as any).form_template_id) return true;
        if (!a.conformity_status) return false;
        if (a.is_measurement && (a.measured_value === null || a.measured_value === undefined)) return false;
        return true;
      });

      // Formulário: só as perguntas OBRIGATÓRIAS travam. Resposta = valor não
      // vazio OU foto. Perguntas opcionais são ignoradas.
      const requiredFormComplete = resps.every((r: any) => {
        const required = r.question?.is_required === true;
        if (!required) return true;
        const val = typeof r.response_value === 'string' ? r.response_value.trim() : '';
        const hasValue = val !== '' && val !== '-';
        const hasPhoto = !!r.response_photo_url;
        const hasVideo = !!r.response_video_url;
        return hasValue || hasPhoto || hasVideo;
      });

      if (activitiesComplete && requiredFormComplete) keys.add(key);
    }
    return keys;
  })();

  // Checklist da visita normalizado pro RELATÓRIO (read-only). Os dois modos
  // convergem pro MESMO shape (ReportChecklistItem):
  // - anônimo: já vem pronto do payload (publicActivities);
  // - autenticado: adaptado de checklistGroups (equipmentName resolvido) +
  //   activity_photos (CSV → array).
  const reportChecklistItems: ReportChecklistItem[] = isPublicMode
    ? (isPausedPublicReport
        ? publicActivities.filter(
            (a) =>
              !a.form_template_id && partialCompleteKeys.has(a.equipment_id ?? GENERAL_KEY)
          )
        : publicActivities.filter((a) => !a.form_template_id))
    : checklistGroups.flatMap((group) =>
        // Atividades de checklist PERSONALIZADO (form_template_id) não são itens
        // de conformidade — saem do relatório de conformidade (suas respostas
        // aparecem na seção de checklists/perguntas).
        group.activities
          .filter((a) => !a.form_template_id)
          .map((a) => ({
          id: a.id,
          equipment_id: a.equipment_id,
          equipment_name: group.equipmentId ? group.equipmentName : null,
          description: a.description,
          section: a.section,
          component: a.component,
          guidance: a.guidance,
          conformity_status: a.conformity_status,
          is_measurement: a.is_measurement,
          measured_value: a.measured_value,
          unit: a.unit,
          expected_min: a.expected_min,
          expected_max: a.expected_max,
          sort_order: a.sort_order,
          freq_code: a.freq_code,
          photos: (a.activity_photos || '').split(',').map((u) => u.trim()).filter(Boolean),
        }))
      );

  // Âncora estável (scroll target) por nome de equipamento no RELATÓRIO/público.
  // Espelha a chave de grupo do ReportChecklist (equipmentName ?? '__geral__').
  const reportGroupAnchorId = (equipmentName: string | null) =>
    `os-report-eq-${encodeURIComponent(equipmentName ?? '__geral__')}`;

  // Itens da sidebar desktop do RELATÓRIO/público: um por equipamento do
  // checklist da visita. Status agregado: vermelho se algum não-conforme;
  // laranja se algum sem resposta; verde se tudo respondido sem não-conforme.
  const reportSidebarItems: OsSidebarItem[] = (() => {
    // Foto/categoria do equipamento por NOME (a chave do grupo é o nome).
    // equipmentItems traz photo_url + category nos dois modos (autenticado via
    // service_order_equipment; anônimo via payload.equipment_items).
    const metaByName = new Map<string, { photoUrl: string | null; categoryColor: string | null }>();
    for (const it of equipmentItems) {
      const nm = it.equipment?.name;
      if (nm && !metaByName.has(nm)) {
        metaByName.set(nm, {
          photoUrl: it.equipment?.photo_url ?? null,
          categoryColor: it.equipment?.category?.color ?? null,
        });
      }
    }
    const byName = new Map<string, ReportChecklistItem[]>();
    for (const it of reportChecklistItems) {
      const key = it.equipment_name ?? '__geral__';
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key)!.push(it);
    }
    return Array.from(byName.entries()).map(([key, group]) => {
      const naoConforme = group.some((a) => a.conformity_status === 'nao_conforme');
      const pending = group.some((a) => !a.conformity_status);
      const status: OsSidebarStatus = naoConforme ? 'nao_conforme' : pending ? 'pendente' : 'concluido';
      const name = key === '__geral__' ? tFlow.sidebarGeneralLabel : key;
      const meta = key === '__geral__' ? undefined : metaByName.get(key);
      return {
        key,
        anchorId: reportGroupAnchorId(key === '__geral__' ? null : key),
        label: name,
        sublabel: `${group.length} item${group.length > 1 ? 's' : ''}`,
        photoUrl: meta?.photoUrl ?? null,
        categoryColor: meta?.categoryColor ?? null,
        status,
      };
    });
  })();

  // Itens da sidebar desktop do modo PÚBLICO (OS ainda em andamento). Um por
  // equipamento (dedupe por equipment_id). Status agregado combinando:
  //  - atividades do checklist da visita (publicActivities): não-conforme manda;
  //  - respostas do formulário (publicFormResponses): pendente se alguma vazia.
  // Âncora = card de equipamentos (id fixo). Sem dado essencial faltando: o que
  // o payload não traz simplesmente não vira item.
  const publicSidebarItems: OsSidebarItem[] = (() => {
    const seen = new Set<string>();
    const items: OsSidebarItem[] = [];
    for (const it of equipmentItems) {
      if (!it.equipment_id || !it.equipment) continue;
      if (seen.has(it.equipment_id)) continue;
      seen.add(it.equipment_id);
      const acts = publicActivities.filter((a) => a.equipment_id === it.equipment_id);
      const resps = publicFormResponses.filter((r) => r.equipment_id === it.equipment_id);
      const naoConforme = acts.some((a) => a.conformity_status === 'nao_conforme');
      const actPending = acts.some((a) => !a.conformity_status);
      const respPending = resps.some((r) => !r.response_value && !r.response_photo_url && !r.response_video_url);
      const hasAny = acts.length > 0 || resps.length > 0;
      const status: OsSidebarStatus = naoConforme
        ? 'nao_conforme'
        : !hasAny || actPending || respPending
          ? 'pendente'
          : 'concluido';
      items.push({
        key: it.equipment_id,
        anchorId: 'os-public-equipments',
        label: it.equipment.name,
        sublabel: it.equipment.model || it.equipment.brand || null,
        photoUrl: it.equipment.photo_url,
        categoryColor: it.equipment.category?.color || null,
        status,
      });
    }
    return items;
  })();

  // Ambiente por equipment_id (contract_environments.identificacao) pro cabeçalho
  // do checklist da EXECUÇÃO (VisitChecklistPanel). Vem de equipmentItems — modo
  // autenticado resolve via contract_items em fetchEquipmentItems. Map montado uma
  // vez por render; null quando o equipamento não tem ambiente.
  const environmentByEquipmentId = (() => {
    const map = new Map<string, string | null>();
    for (const it of equipmentItems) {
      if (it.equipment_id && !map.has(it.equipment_id)) {
        map.set(it.equipment_id, it.environment_name ?? null);
      }
    }
    return (equipmentId: string | null): string | null =>
      equipmentId ? map.get(equipmentId) ?? null : null;
  })();

  // Contexto de visibilidade por visita (Fase B, fatia B3.1). Só existe quando a
  // OS pertence a um CONTRATO (`contract_id` + dados de agendamento do contrato);
  // aí os checklists exibem só as perguntas que "vencem" nesta visita conforme a
  // frequência por pergunta. OS avulsa → undefined → DynamicFormQuestions não
  // filtra (render idêntico ao histórico). O helper garante "mostra tudo" em
  // qualquer incerteza, então isto é seguro mesmo com dados parciais.
  //
  // IMPORTANTE: este `useMemo` precisa ficar ANTES de qualquer early-return do
  // componente (loading / bloqueio de assinatura / OS não encontrada / modo
  // relatório). Quando estava depois desses returns, o primeiro render (loading)
  // não chegava nele e o render seguinte (carregado) chamava um hook a mais →
  // "Rendered more hooks than during the previous render." (crash ao abrir uma
  // ocorrência do contrato). Hooks são sempre incondicionais, no topo.
  const checklistVisibility: ContractVisibilityContext | undefined = useMemo(() => {
    const contractId = (serviceOrder as any)?.contract_id;
    if (!contractId) return undefined;
    return {
      // Datas reais de todas as visitas (FIX 2) = calendário do motor. Vazio
      // (busca falhou/ainda não chegou) → helper mostra tudo.
      visitDates: contractVisitDates,
      scheduledDate: (serviceOrder as any)?.scheduled_date ?? null,
    };
  }, [serviceOrder, contractVisitDates]);

  // Visibilidade POR EQUIPAMENTO (fatia F3): o contexto base (datas + data da OS)
  // é o mesmo, mas a ÂNCORA (perguntas excluídas da 1ª OS) é por equipamento.
  // Monta um contexto específico anexando o Set de excluídos daquele equipamento.
  // Sem contrato → undefined (OS avulsa, render idêntico). Sem flag pro
  // equipamento → Set vazio = "nenhuma excluída" = todas viram âncora 'due_now'.
  const visibilityForEquipment = useCallback(
    (equipmentId: string | null | undefined): ContractVisibilityContext | undefined => {
      if (!checklistVisibility) return undefined;
      return {
        ...checklistVisibility,
        excludedQuestionIds: equipmentId
          ? excludedQuestionsByEquipment.get(equipmentId)
          : undefined,
      };
    },
    [checklistVisibility, excludedQuestionsByEquipment],
  );

  // Agrupa os checklists POR EQUIPAMENTO pro render (1 cabeçalho por equipamento,
  // checklists daquele equipamento aninhados — igual à visita PMOC). A chave de
  // grupo (do accordion single-open) é o equipment_id; checklists sem equipamento
  // real (geral da OS) recebem uma chave standalone própria (1 por checklist).
  // CRÍTICO: cada checklist mantém seu `itemKey` por PAR (equipment_id::template),
  // que é a chave de validação/respostas/visibilidade — só o agrupamento é visual.
  // A fórmula do itemKey (incluindo o `idx` do standalone) é IDÊNTICA à usada na
  // sidebar e no render legado, pra não quebrar `formValidations`.
  //
  // IMPORTANTE: este `useMemo` (como `checklistVisibility`/`visibilityForEquipment`
  // acima) precisa ficar ANTES de qualquer early-return do componente. Quando
  // estava depois dos returns (loading / bloqueio / OS não encontrada / relatório),
  // o primeiro render não chegava nele e o seguinte chamava um hook a mais →
  // "Rendered more hooks than during the previous render." Hooks sempre no topo.
  const equipmentChecklistGroups = useMemo(() => {
    const groups: {
      groupKey: string;
      equipment: EquipmentItem['equipment'];
      checklists: EquipmentChecklist[];
    }[] = [];
    const byEquipment = new Map<string, number>(); // equipment_id → índice em groups
    equipmentItems.forEach((item, idx) => {
      if (!item.form_template_id) return;
      const itemKey = item.equipment_id
        ? `${item.equipment_id}::${item.form_template_id}`
        : `standalone-${item.form_template_id}-${idx}`;
      if (item.equipment_id) {
        // Agrupa por equipamento: o 1º checklist cria o grupo; os demais entram nele.
        const existing = byEquipment.get(item.equipment_id);
        if (existing === undefined) {
          byEquipment.set(item.equipment_id, groups.length);
          groups.push({
            groupKey: item.equipment_id,
            equipment: item.equipment,
            checklists: [{ item, itemKey }],
          });
        } else {
          groups[existing].checklists.push({ item, itemKey });
        }
      } else {
        // Sem equipamento real: cada checklist é seu próprio "grupo" (chave única).
        groups.push({
          groupKey: itemKey,
          equipment: item.equipment,
          checklists: [{ item, itemKey }],
        });
      }
    });
    return groups;
  }, [equipmentItems]);

  // ── Assinatura do cliente por link ─────────────────────────────────────────
  // Situação dos links desta OS (técnico logado e relatório público). Enquanto
  // houver link aguardando, o hook confere a cada 15 s.
  const remoteSignatures = useOsRemoteSignatures(resolvedOsId, { publicMode: forceReadOnly });
  const clientRemoteRequest = findRemoteSignatureRequest(remoteSignatures.data, { target: 'client_signature' });
  const osSignatureFields = serviceOrder as unknown as {
    client_signature?: string | null;
    client_signature_at?: string | null;
    require_client_signature?: boolean | null;
    customer?: { celular?: string | null; phone?: string | null } | null;
  } | null;
  const persistedClientSignature: string | null = osSignatureFields?.client_signature || null;
  const clientSignaturePendingRemote = !persistedClientSignature && isRemoteSignaturePending(clientRemoteRequest);
  // A assinatura do cliente chegou pelo link: recarrega a OS para ela aparecer
  // (no preenchimento e no relatório) sem o técnico atualizar a página.
  const clientRemoteSignedAt = clientRemoteRequest?.status === 'signed' ? clientRemoteRequest.signed_at : null;
  useEffect(() => {
    if (!clientRemoteSignedAt || persistedClientSignature) return;
    void fetchServiceOrder();
  }, [clientRemoteSignedAt, persistedClientSignature, fetchServiceOrder]);
  const { countryCode: appCountryCode } = useAppLocaleContext();
  const shareCustomerPhone = osSignatureFields?.customer?.celular || osSignatureFields?.customer?.phone || null;
  const shareOrderNumber = serviceOrder?.order_number;
  const hasServiceOrder = !!serviceOrder;
  const remoteSignatureShare = useMemo<RemoteSignatureShareContext | null>(() => {
    if (!hasServiceOrder || forceReadOnly || isAuthenticated !== true) return null;
    return {
      osNumber: formatOSNumber(shareOrderNumber),
      companyName: company?.name ?? null,
      customerPhone: shareCustomerPhone,
      countryCode: appCountryCode,
    };
  }, [hasServiceOrder, shareOrderNumber, forceReadOnly, isAuthenticated, company?.name, shareCustomerPhone, appCountryCode]);

  // O mapa de validações é acumulativo porque checklists montam/desmontam com os
  // carregamentos da OS. Só as chaves da composição ATUAL podem bloquear a
  // finalização; uma chave standalone antiga (o índice muda em reordenações),
  // por exemplo, não pode continuar acusando "Assinatura" depois que o card
  // visível já está concluído.
  const activeFormValidationKeys = new Set<string>();
  if (checkInTime) {
    equipmentChecklistGroups.forEach((group) => {
      group.checklists.forEach(({ itemKey }) => activeFormValidationKeys.add(itemKey));
    });
    if (activeFormValidationKeys.size === 0 && serviceOrder?.form_template_id) {
      activeFormValidationKeys.add('legacy');
    }
  }
  const activeFormValidations = selectActiveFormValidations(
    formValidations,
    activeFormValidationKeys,
  );
  const hasPendingFormSaves = Array.from(activeFormValidationKeys)
    .some((key) => formSavingState[key] === true);
  const allFormsValid = activeFormValidations.every((validation) => validation.isValid);
  const allMissingQuestions = activeFormValidations
    .flatMap((validation) => validation.missingQuestions);
  // Total de pendências obrigatórias auto-preenchíveis (conformidade/boolean) em
  // TODOS os checklists ativos — base do atalho de finalização do item 7.
  const formAutoFillableCount = activeFormValidations.reduce(
    (sum, validation) => sum + (validation.autoFillableCount ?? 0),
    0,
  );
  // Há pendência obrigatória que NÃO é auto-preenchível (texto/número/seleção)?
  // Se sim, o atalho não resolve tudo sozinho → não oferecemos a auto-marcação.
  const formHasNonAutoFillableMissing = activeFormValidations.some(
    (validation) => validation.missingQuestions.length > validation.autoFillableCount,
  );

  // Strings da VISTA PÚBLICA no locale da empresa que gerou o link.
  // Função pura (não hook): lê MESSAGES com o locale capturado do payload.
  // Fallback automático pro pt-br via MESSAGES (chave ausente já cai no pt-br
  // pelo deepMerge do sistema de mensagens).
  const tPublic = MESSAGES[publicLocale.language as keyof typeof MESSAGES]?.app?.os?.publicView
    ?? MESSAGES['pt-br'].app.os.publicView;
  const pubLocale = publicLocale.language as 'pt-br' | 'en' | 'es' | 'fr';
  const pubTz = publicLocale.timezone;

  if (loading || isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-background p-4 space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  // Bloqueio de assinatura SÓ no modo TÉCNICO LOGADO (sessão autenticada e NÃO
  // modo cliente). Nunca bloqueia o link público da OS:
  // - anônimo (cliente final) → `forceReadOnly`/`isAuthenticated === false`;
  // - `?modo=cliente` → `forceReadOnly === true`.
  // Admin Auctus já passa direto (o hook não bloqueia isAdminUser).
  if (isAuthenticated === true && !forceReadOnly && subscriptionBlocked) {
    return <>{subscriptionScreen}</>;
  }

  if (!serviceOrder) {
    const notFoundJsx = (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">{tPublic.notFoundTitle}</h2>
            <p className="text-muted-foreground">{tPublic.notFoundDescription}</p>
          </CardContent>
        </Card>
      </div>
    );
    // Modo público: envolve no provider pra subcomponentes receberem locale certo.
    if (!isAuthenticated) {
      return (
        <PublicAppLocaleProvider
          language={publicLocale.language}
          currency={publicLocale.currency}
          timezone={publicLocale.timezone}
        >
          {notFoundJsx}
        </PublicAppLocaleProvider>
      );
    }
    return notFoundJsx;
  }

  const statusBadgeVariant: Record<OsStatus, 'warning' | 'info' | 'success' | 'destructive'> = {
    agendada: 'info',
    pendente: 'warning',
    a_caminho: 'info',
    em_andamento: 'info',
    pausada: 'warning',
    concluida: 'success',
    cancelada: 'destructive',
  };

  // Modo RELATÓRIO: OS concluída (qualquer modo) OU OS pausada vista pelo link
  // público (relatório parcial — só equipamentos 100% prontos, sem data de
  // conclusão). Técnico autenticado numa OS pausada continua no modo de execução.
  if (serviceOrder.status === 'concluida' || isPausedPublicReport) {
    const reportJsx = (
      <div className="min-h-screen bg-background lg:flex lg:flex-col">
        {/* Header sticky do RELATÓRIO — alinhado visualmente ao header do
            PREENCHIMENTO: cantos inferiores arredondados (rounded-b-2xl),
            overlay de profundidade neutro sobre a cor da marca, e conteúdo
            CENTRALIZADO (empresa/OS#/"Relatório de Serviço"). O que é específico
            do relatório (selo de status + rótulo "Relatório de Serviço") é
            mantido. `headerRef` continua sendo EXATAMENTE este container sticky
            externo (não mexer — preserva a medição de headerHeight usada pelos
            cabeçalhos de equipamento que grudam abaixo). */}
        <div
          ref={headerRef}
          className="relative sticky top-0 z-20 bg-primary text-primary-foreground shadow-lg rounded-b-2xl overflow-hidden print:hidden"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: 'linear-gradient(160deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 38%, rgba(0,0,0,0.16) 100%)' }}
          />
          <div className="relative max-w-2xl mx-auto lg:max-w-screen-2xl lg:px-8 p-3 sm:p-4">
            {/* Linha de topo: [← Voltar] à esquerda, selo de status à direita,
                na mesma linha (flex absoluto items-center). */}
            <div className="absolute left-2 right-2 top-2 z-10 flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                className="text-primary-foreground hover:bg-primary-foreground/15 shrink-0 px-2 gap-1.5"
                onClick={() => navigate(-1)}
              >
                <ArrowLeft className="h-5 w-5" />
                <span className="text-sm font-medium">{tFlow.btnBack}</span>
              </Button>
              <Badge
                variant={statusBadgeVariant[serviceOrder.status]}
                className="shrink-0 shadow-sm"
              >
                {getOsStatusLabel(serviceOrder.status, (serviceOrder as any).partial_finish)}
              </Badge>
            </div>

            {/* Bloco centralizado */}
            <div className="flex flex-col items-center text-center gap-1 pt-8 sm:pt-9">
              {company?.name && (
                <span className="text-sm sm:text-base font-semibold opacity-95 truncate max-w-full px-1">
                  {company.name}
                </span>
              )}
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
                OS <span className="opacity-95">{formatOSNumber(serviceOrder.order_number)}</span>
              </h1>
              <p className="text-xs sm:text-sm font-medium opacity-85">{tPublic.serviceReport}</p>
            </div>
          </div>
        </div>
        <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)_20rem] lg:gap-4 lg:px-8 lg:w-full lg:max-w-screen-2xl lg:mx-auto lg:items-start lg:pt-4">
          <OsEquipmentSidebar
            items={reportSidebarItems}
            onNavigate={(item) => {
              // Abre o accordion do equipamento E rola até a 1ª pergunta — o
              // opener registrado pelo OSReport já usa handleReportUserOpen →
              // scrollReportHeaderToTop (mede depois da animação, para o cabeçalho
              // no topo). Sem scrollToAnchor concorrente (parava na última).
              // item.key = equipment_name ?? '__geral__' = groupKey do relatório.
              reportPmocOpenerRef.current?.(item.key);
            }}
            topPx={headerHeight + 16}
          />
        <main
          className={cn(
            'w-full max-w-2xl lg:max-w-3xl mx-auto p-3 sm:p-4 space-y-4 lg:pb-24',
            // Folga base no MOBILE pro rodapé FIXO do relatório (Baixar PDF + 3
            // pontinhos) não cobrir o fim do conteúdo. Desktop usa lg:pb-24.
            'pb-[calc(4.5rem_+_env(safe-area-inset-bottom))]',
          )}
          // Folga extra quando o affordance de avaliar aparece (empilha acima do
          // rodapé fixo no mobile).
          style={
            !ratingDone && rating && !rating.already_rated
              ? { paddingBottom: 'calc(env(safe-area-inset-bottom) + 8rem)' }
              : undefined
          }
        >
          {/* O selo de conformidade PMOC do RELATÓRIO deixou de ser um banner
              azul separado aqui — agora vive como nota dentro do card CONTRATO
              do próprio relatório (OSReport, prop isPmoc), num único card neutro
              que também entra no PDF. */}
          {/* Carona da avaliação: só no modo cliente, OS concluída e com a
              pesquisa habilitada pela empresa (survey_enabled). Ainda sem
              avaliação → formulário; já avaliada → aviso enxuto de sucesso.
              Estado do drawer controlado aqui pra o affordance reabrir. */}
          {forceReadOnly && id && rating && rating.is_concluded && surveyEnabled && (
            <>
              <OSRatingSurvey
                osId={resolvedOsId ?? id!}
                rating={rating}
                npsConfig={npsConfig}
                criteria={npsCriteria}
                // 1ª render: abre sozinho quando ainda não avaliado.
                open={ratingSurveyOpen ?? rating.already_rated !== true}
                onOpenChange={setRatingSurveyOpen}
                onRated={() => {
                  setRatingDone(true);
                  setRatingSurveyOpen(false);
                }}
              />
              {/* Affordance de reabrir: só quando há avaliação pendente E o
                  drawer está fechado. Some se já avaliado ou drawer aberto. */}
              {!ratingDone &&
                !rating.already_rated &&
                ratingSurveyOpen === false && (
                  <RateServiceAffordance onClick={() => setRatingSurveyOpen(true)} />
                )}
            </>
          )}
          {/* O checklist de conformidade PMOC (read-only) agora vive DENTRO do
              card branco do relatório, como a seção "Checklists da Visita PMOC".
              Threade os itens + âncora pro OSReport (vale nos dois modos: técnico
              autenticado e cliente anônimo). Foto abre no viewer interno do
              OSReport, nunca em nova aba. */}
          <RemoteSignatureShareCtx.Provider value={remoteSignatureShare}>
          <OSReport
            serviceOrder={serviceOrder}
            photos={photos}
            forceReadOnly={forceReadOnly}
            desktopActionFooter
            partialReport={isPausedPublicReport}
            visibleEquipmentKeys={partialCompleteKeys}
            pmocChecklistItems={reportChecklistItems}
            pmocAnchorIdForGroup={reportGroupAnchorId}
            registerPmocOpener={(open) => { reportPmocOpenerRef.current = open; }}
            stickyTopPx={headerHeight}
            isPmoc={showPmocSeal}
          />
          </RemoteSignatureShareCtx.Provider>
          {isPublicMode && isPmocPublic && (
            <PmocComplianceBadge variant="footer" className="pt-2" />
          )}
        </main>
        {/* Spacer (col 3): equilibra a sidebar à esquerda pra o main centralizar no viewport. */}
        <div className="hidden lg:block" aria-hidden />
        </div>

        {/* Viewer de foto do checklist (nunca abre em nova aba) */}
        <ImagePreviewModal
          src={previewPhoto || ''}
          alt="Foto"
          open={!!previewPhoto}
          onClose={() => { setPreviewPhoto(null); setGalleryImages([]); }}
          images={galleryImages.length > 1 ? galleryImages : undefined}
          currentIndex={galleryIndex}
          onNavigate={(i) => { setGalleryIndex(i); setPreviewPhoto(galleryImages[i]); }}
        />

        {/* A OS acabou de ser concluída e a tela virou relatório: a pergunta de
            receita precisa existir TAMBÉM aqui, senão nunca aparece. */}
        {revenuePromptEl}
      </div>
    );
    // Modo público (relatório compartilhado): envolve no provider de locale da empresa.
    if (forceReadOnly) {
      return (
        <PublicAppLocaleProvider
          language={publicLocale.language}
          currency={publicLocale.currency}
          timezone={publicLocale.timezone}
        >
          {reportJsx}
        </PublicAppLocaleProvider>
      );
    }
    return reportJsx;
  }

  // PUBLIC READ-ONLY MODE for non-authenticated users
  if (!isAuthenticated) {
    const publicJsx = (
      <div className="min-h-screen bg-background lg:flex lg:flex-col">
        {/* Header público (acompanhamento anônimo) — mesma pegada visual do
            header de preenchimento/relatório: cantos inferiores arredondados,
            overlay de profundidade neutro e conteúdo CENTRALIZADO. Mantém o
            logo da empresa, o selo de status (canto superior direito) e a linha
            de data/hora. */}
        <div className="relative bg-primary text-primary-foreground shadow-lg rounded-b-2xl overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: 'linear-gradient(160deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 38%, rgba(0,0,0,0.16) 100%)' }}
          />
          <div className="relative max-w-2xl mx-auto lg:max-w-screen-2xl lg:px-8 p-3 sm:p-4">
            {/* Selo de status no canto superior direito */}
            <Badge
              variant={statusBadgeVariant[serviceOrder.status]}
              className="absolute right-2 top-2 z-10 shrink-0 shadow-sm"
            >
              {getOsStatusLabel(serviceOrder.status, (serviceOrder as any).partial_finish)}
            </Badge>

            {/* Bloco centralizado: logo + empresa, OS#, tipo e data */}
            <div className="flex flex-col items-center text-center gap-1.5 pt-8 sm:pt-9">
              <div className="flex items-center justify-center gap-2 max-w-full min-w-0">
                {company?.logo_url ? (
                  <img src={company.logo_url} alt="Logo" className="h-10 w-10 sm:h-12 sm:w-12 rounded object-contain bg-white p-1 shrink-0" />
                ) : (
                  <Building2 className="h-5 w-5 opacity-70 shrink-0" />
                )}
                <span className="text-sm sm:text-base font-semibold opacity-95 truncate">{company?.name || ''}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
                OS <span className="opacity-95">{formatOSNumber(serviceOrder.order_number)}</span>
              </h1>
              <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium opacity-85 max-w-full min-w-0">
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{osTypeLabel}</span>
              </div>
              {serviceOrder.scheduled_date && (
                <div className="mt-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium opacity-85">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {formatDate(serviceOrder.scheduled_date, pubLocale, pubTz)}
                    {serviceOrder.scheduled_time && ` ${String(serviceOrder.scheduled_time).slice(0, 5)}`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)_20rem] lg:gap-4 lg:px-8 lg:w-full lg:max-w-screen-2xl lg:mx-auto lg:items-start lg:pt-4">
          <OsEquipmentSidebar
            items={publicSidebarItems}
            onNavigate={(item) => scrollToAnchor(item.anchorId)}
            topPx={16}
          />
        <main className="w-full max-w-2xl lg:max-w-3xl mx-auto p-3 sm:p-4 space-y-3 sm:space-y-4 lg:pb-24">
          {/* Card neutro de contrato (mesmo do relatório), no lugar do antigo selo
              azul PMOC. Aparece sempre que houver contrato; a linha da lei só quando
              PMOC. No modo público o contrato vem de get_public_os (publicContract). */}
          {publicContract?.name && (
            <ContractInfoCard name={publicContract.name} isPmoc={isPmocPublic} tone="app" />
          )}
          {/* Realtime indicator */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg px-3 py-2">
            <Eye className="h-4 w-4 text-primary shrink-0" />
            <span>{tPublic.realtimeTracking}</span>
            <span className="relative flex h-2 w-2 ml-auto">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
          </div>

          {/* Technician info - show from a_caminho onwards */}
          {technicianProfile && (serviceOrder.status === 'a_caminho' || serviceOrder.status === 'em_andamento') && (
            <div className="flex items-center gap-3 text-sm bg-muted/50 rounded-lg px-3 py-2">
              {technicianProfile.avatar_url ? (
                <SignedImg
                  src={technicianProfile.avatar_url}
                  alt={technicianProfile.full_name}
                  className="h-10 w-10 rounded-full object-cover border cursor-pointer"
                  onClick={() => setPreviewPhoto(technicianProfile.avatar_url)}
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <User className="h-5 w-5 text-primary" />
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">{tPublic.technicianLabel}</p>
                <p className="font-medium text-foreground">{technicianProfile.full_name}</p>
              </div>
            </div>
          )}

          {/* Check-in / Check-out with technician info */}
          {(checkInTime || checkOutTime) && (
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{tPublic.sectionExecution}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {checkInTime && (
                    <div className="flex items-start gap-3">
                      {technicianProfile?.avatar_url ? (
                        <SignedImg
                          src={technicianProfile.avatar_url}
                          alt={technicianProfile.full_name}
                          className="w-10 h-10 rounded-full object-cover border shrink-0 mt-0.5 cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setPreviewPhoto(technicianProfile.avatar_url)}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                          <User className="h-5 w-5 text-primary" />
                        </div>
                      )}
                      <div>
                        <p className="text-xs text-muted-foreground font-semibold">{tPublic.labelCheckin}</p>
                        {technicianProfile && (
                          <p className="text-sm font-semibold text-foreground">{technicianProfile.full_name}</p>
                        )}
                        <p className="text-sm font-medium text-foreground">
                          {formatDateTime(checkInTime, pubLocale, pubTz)}
                        </p>
                        {checkInLocation && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {checkInLocation.address && (
                              <p className="flex items-start gap-0.5">
                                <MapPin className="h-3 w-3 shrink-0 mt-0.5" />
                                <span className="break-words">{checkInLocation.address}</span>
                              </p>
                            )}
                            <p className={checkInLocation.address ? 'opacity-70 pl-3.5 break-all' : 'flex items-center gap-0.5 break-all'}>
                              {!checkInLocation.address && <MapPin className="h-3 w-3 shrink-0" />}
                              {checkInLocation.lat.toFixed(6)}, {checkInLocation.lng.toFixed(6)}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {checkOutTime && (
                    <div className="flex items-start gap-3">
                      {technicianProfile?.avatar_url ? (
                        <SignedImg
                          src={technicianProfile.avatar_url}
                          alt={technicianProfile.full_name}
                          className="w-10 h-10 rounded-full object-cover border shrink-0 mt-0.5 cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setPreviewPhoto(technicianProfile.avatar_url)}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                          <User className="h-5 w-5 text-primary" />
                        </div>
                      )}
                      <div>
                        <p className="text-xs text-muted-foreground font-semibold">{tPublic.labelCheckout}</p>
                        {technicianProfile && (
                          <p className="text-sm font-semibold text-foreground">{technicianProfile.full_name}</p>
                        )}
                        <p className="text-sm font-medium text-foreground">
                          {formatDateTime(checkOutTime, pubLocale, pubTz)}
                        </p>
                        {checkOutLocation && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {checkOutLocation.address && (
                              <p className="flex items-start gap-0.5">
                                <MapPin className="h-3 w-3 shrink-0 mt-0.5" />
                                <span className="break-words">{checkOutLocation.address}</span>
                              </p>
                            )}
                            <p className={checkOutLocation.address ? 'opacity-70 pl-3.5 break-all' : 'flex items-center gap-0.5 break-all'}>
                              {!checkOutLocation.address && <MapPin className="h-3 w-3 shrink-0" />}
                              {checkOutLocation.lat.toFixed(6)}, {checkOutLocation.lng.toFixed(6)}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {checkInTime && checkOutTime && (
                  <div className="mt-3 pt-3 border-t border-border">
                    <p className="text-xs text-muted-foreground">
                      <strong>{tPublic.labelDuration}</strong>{' '}
                      {(() => {
                        const diff = new Date(checkOutTime).getTime() - new Date(checkInTime).getTime();
                        const hours = Math.floor(diff / 3600000);
                        const minutes = Math.floor((diff % 3600000) / 60000);
                        return tPublic.durationFormat.replace('{h}', String(hours)).replace('{m}', String(minutes));
                      })()}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Client Info with photo */}
          <Card>
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-2">
                <User className="h-4 w-4 text-primary" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{tPublic.sectionCustomer}</span>
              </div>
              <div className="flex items-start gap-3">
                {serviceOrder.customer?.photo_url && (
                  <SignedImg
                    src={serviceOrder.customer.photo_url}
                    alt={serviceOrder.customer.name}
                    className="h-12 w-12 rounded-full object-cover border cursor-pointer shrink-0"
                    onClick={() => setPreviewPhoto(serviceOrder.customer.photo_url)}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold break-words">{serviceOrder.customer?.name}</p>
                  {(serviceOrder.customer?.phone || serviceOrder.customer?.celular) && (
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-sm text-muted-foreground min-w-0 break-words">{serviceOrder.customer.phone || serviceOrder.customer.celular}</p>
                      {/* Na visão pública quem abre o link é o próprio cliente: o
                          atalho só faz sentido pro técnico. */}
                      {!isPublicMode && (
                        <CustomerWhatsAppLink phone={serviceOrder.customer.phone || serviceOrder.customer.celular} />
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Description hidden from public view - only visible to technician */}

          {/* Equipment list - read only (dedupe by equipment_id; same equip may appear in N rows with diff templates) */}
          {(() => {
            const uniqueEquipmentItems: EquipmentItem[] = [];
            const seenEqIds = new Set<string>();
            for (const item of equipmentItems) {
              if (!item.equipment_id || !item.equipment) continue;
              if (seenEqIds.has(item.equipment_id)) continue;
              seenEqIds.add(item.equipment_id);
              uniqueEquipmentItems.push(item);
            }
            if (uniqueEquipmentItems.length === 0) return null;
            return (
              <Card id="os-public-equipments" className="scroll-mt-6">
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Wrench className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {uniqueEquipmentItems.length > 1 ? tPublic.sectionEquipments : tPublic.sectionEquipment}
                    </span>
                    <span className="text-xs text-muted-foreground ml-auto">{uniqueEquipmentItems.length}</span>
                  </div>
                  {uniqueEquipmentItems.length > 3 ? (
                    <Accordion type="single" collapsible className="w-full">
                      <AccordionItem value="equipments" className="border-0">
                        <AccordionTrigger className="hover:no-underline py-2 text-sm text-primary">
                          {tPublic.seeEquipments.replace('{n}', String(uniqueEquipmentItems.length))}
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="space-y-3">
                            {uniqueEquipmentItems.map(item => item.equipment && (
                              <div key={item.equipment_id} className="flex items-start gap-3 text-sm">
                                {item.equipment.photo_url ? (
                                  <SignedImg
                                    src={item.equipment.photo_url}
                                    alt={item.equipment.name}
                                    className="h-14 w-14 rounded-lg object-cover border cursor-pointer shrink-0"
                                    onClick={() => setPreviewPhoto(item.equipment!.photo_url)}
                                  />
                                ) : null}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-medium">{item.equipment.name}</p>
                                    {(item.equipment as any).category && (
                                      <Badge className="text-[10px] text-white border-0" style={{ backgroundColor: (item.equipment as any).category.color }}>
                                        {(item.equipment as any).category.name}
                                      </Badge>
                                    )}
                                  </div>
                                  {item.equipment.brand && <p className="text-muted-foreground text-xs">{item.equipment.brand} {item.equipment.model}</p>}
                                  {item.equipment.location && (
                                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                      <MapPinned className="h-3 w-3 shrink-0" />
                                      {item.equipment.location}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  ) : (
                    <div className="space-y-3">
                      {uniqueEquipmentItems.map(item => item.equipment && (
                        <div key={item.equipment_id} className="flex items-start gap-3 text-sm">
                          {item.equipment.photo_url ? (
                            <SignedImg
                              src={item.equipment.photo_url}
                              alt={item.equipment.name}
                              className="h-14 w-14 rounded-lg object-cover border cursor-pointer shrink-0"
                              onClick={() => setPreviewPhoto(item.equipment!.photo_url)}
                            />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium">{item.equipment.name}</p>
                              {(item.equipment as any).category && (
                                <Badge className="text-[10px] text-white border-0" style={{ backgroundColor: (item.equipment as any).category.color }}>
                                  {(item.equipment as any).category.name}
                                </Badge>
                              )}
                            </div>
                            {item.equipment.brand && <p className="text-muted-foreground text-xs">{item.equipment.brand} {item.equipment.model}</p>}
                            {item.equipment.location && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                <MapPinned className="h-3 w-3 shrink-0" />
                                {item.equipment.location}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}

          {/* Status info */}
          <Card>
            <CardContent className="p-3 sm:p-4 text-center">
              <Badge variant={statusBadgeVariant[serviceOrder.status]} className="text-base px-4 py-1">
                {getOsStatusLabel(serviceOrder.status, (serviceOrder as any).partial_finish)}
              </Badge>
              <p className="text-sm text-muted-foreground mt-2">
                {serviceOrder.status === 'pendente' && tPublic.statusPending}
                {serviceOrder.status === 'a_caminho' && tPublic.statusEnRoute}
                {serviceOrder.status === 'em_andamento' && tPublic.statusInProgress}
                {serviceOrder.status === 'cancelada' && tPublic.statusCanceled}
              </p>
            </CardContent>
          </Card>

          {/* Live tracking map for public viewers when a_caminho */}
          {serviceOrder.status === 'a_caminho' && (
            <PublicTrackingMap serviceOrderId={serviceOrder.id} />
          )}

          {/* Real-time checklist responses grouped by (equipment_id, template_id) */}
          {publicFormResponses.length > 0 && (() => {
            // Index by composite key — same equipment may have multiple templates
            const itemByPair = new Map<string, EquipmentItem>();
            equipmentItems.forEach(item => {
              if (item.equipment_id && item.form_template_id) {
                itemByPair.set(`${item.equipment_id}::${item.form_template_id}`, item);
              }
            });

            // Group responses by composite (equipment_id, template_id) so the same
            // equipment can appear in multiple checklist cards.
            const groupedByEquipment = new Map<string, { equipment: EquipmentItem | null; responses: typeof publicFormResponses; totalQuestions: number }>();

            publicFormResponses.forEach(r => {
              const eqId = r.equipment_id;
              const templateId = r.question?.template_id || 'unknown';

              let groupKey: string;
              let equipmentItem: EquipmentItem | null = null;

              if (eqId) {
                groupKey = `${eqId}::${templateId}`;
                equipmentItem = itemByPair.get(groupKey)
                  || equipmentItems.find(item => item.equipment_id === eqId)
                  || null;
              } else {
                // Legacy / standalone: group by template_id only
                groupKey = `template-${templateId}`;
                equipmentItem = equipmentItems.find(item => item.form_template_id === templateId) || null;
              }

              if (!groupedByEquipment.has(groupKey)) {
                groupedByEquipment.set(groupKey, {
                  equipment: equipmentItem,
                  responses: [],
                  totalQuestions: 0,
                });
              }
              groupedByEquipment.get(groupKey)!.responses.push(r);
            });

            // Count total questions per group
            groupedByEquipment.forEach((group) => {
              group.totalQuestions = group.responses.length;
            });

            const groups = Array.from(groupedByEquipment.entries());
            const hasMultipleGroups = groups.length > 1 && groups.some(([, g]) => g.equipment);

            if (hasMultipleGroups) {
              return (
                <Card>
                  <CardContent className="p-3 sm:p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <ClipboardCheck className="h-4 w-4 text-primary" />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{tPublic.sectionChecklists}</span>
                    </div>
                    <Accordion type="multiple" className="w-full space-y-3">
                      {groups.map(([groupKey, group]) => {
                        const answered = group.responses.filter(r => r.response_value || r.response_photo_url || r.response_video_url).length;
                        const total = group.totalQuestions;
                        const isComplete = answered === total && total > 0;
                        const pending = total - answered;
                        // Show template name as subtitle when the same equipment has multiple templates
                        const eqId = group.equipment?.equipment_id;
                        const sameEquipCount = eqId
                          ? equipmentItems.filter(i => i.equipment_id === eqId).length
                          : 0;
                        const hasMultipleOnSameEquip = sameEquipCount > 1;
                        const eqCategory = (group.equipment?.equipment as any)?.category;
                        return (
                          <AccordionItem key={groupKey} value={groupKey} className="border-0">
                            <AccordionTrigger className="hover:no-underline py-3 gap-2 min-w-0">
                              <EquipmentChecklistHeader
                                // Sem equipamento real (checklist geral): ícone de
                                // checklist no lugar da foto; título já é o NOME do
                                // checklist (form_template.name).
                                leadingIcon={!group.equipment?.equipment ? <ClipboardCheck className="h-5 w-5 text-primary" /> : undefined}
                                photo={group.equipment?.equipment?.photo_url ?? null}
                                name={group.equipment?.equipment?.name || group.equipment?.form_template?.name || 'Checklist'}
                                category={eqCategory ? { name: eqCategory.name, color: eqCategory.color } : null}
                                brandModel={[group.equipment?.equipment?.brand, group.equipment?.equipment?.model].filter(Boolean).join(' ') || undefined}
                                environmentName={group.equipment?.equipment?.location ?? null}
                                subtitle={hasMultipleOnSameEquip ? group.equipment?.form_template?.name : undefined}
                                onPreviewPhoto={setPreviewPhoto}
                                statusBadge={isComplete ? (
                                  <Badge variant="success" className="gap-1 shrink-0 text-xs">
                                    <Check className="h-3 w-3" /> {answered}/{total}
                                  </Badge>
                                ) : (
                                  <Badge variant={pending === total ? 'secondary' : 'warning'} className="text-xs shrink-0">
                                    {answered}/{total}
                                  </Badge>
                                )}
                              />
                            </AccordionTrigger>
                            <AccordionContent>
                              <div className="space-y-3 pt-1">
                                {group.responses
                                  .sort((a: any, b: any) => (a.question?.position || 0) - (b.question?.position || 0))
                                  .map((r: any) => {
                                    const val = typeof r.response_value === 'string' ? r.response_value : null;
                                    return (
                                      <div key={r.id} className="border-b border-border/50 pb-2 last:border-0 last:pb-0">
                                        <p className="text-xs font-medium text-muted-foreground">{r.question?.question || tPublic.questionFallback}</p>
                                        {val ? (
                                          <p className="text-sm mt-0.5">
                                            {val === 'true' ? '✅ Sim' : val === 'false' ? '❌ Não' : val.includes('|||') ? (
                                              val.split('|||').map((v: string, i: number) => (
                                                <Badge key={i} variant="secondary" className="mr-1 mt-1 text-xs">{v}</Badge>
                                              ))
                                            ) : val}
                                          </p>
                                        ) : (
                                          <p className="text-xs text-muted-foreground/60 mt-0.5 italic">{tPublic.awaitingAnswer}</p>
                                        )}
                                        {r.response_photo_url && (() => {
                                          const urls = r.response_photo_url!.split(',').filter(Boolean).map((u: string) => u.trim());
                                          return (
                                            <div className="flex flex-wrap gap-2 mt-1">
                                              {urls.map((url: string, i: number) => (
                                                <SignedImg key={i} src={url} alt="Foto da resposta" className="rounded h-24 w-24 sm:h-32 sm:w-32 object-cover cursor-pointer" onClick={() => { setGalleryImages(urls); setGalleryIndex(i); setPreviewPhoto(url); }} />
                                              ))}
                                            </div>
                                          );
                                        })()}
                                        {r.response_video_url && (
                                          <div className="mt-1">
                                            <OsVideoPlayer
                                              src={r.response_video_url}
                                              className="rounded h-32 w-auto max-w-full"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        );
                      })}
                    </Accordion>
                  </CardContent>
                </Card>
              );
            }

            // Single template / no equipment grouping - flat view
            return (
              <Card>
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <ClipboardCheck className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{tPublic.sectionChecklistResponses}</span>
                    {(() => {
                      const answered = publicFormResponses.filter(r => r.response_value || r.response_photo_url || r.response_video_url).length;
                      const total = publicFormResponses.length;
                      return (
                        <Badge variant={answered === total ? 'success' : 'secondary'} className="text-xs ml-auto">
                          {answered}/{total}
                        </Badge>
                      );
                    })()}
                  </div>
                  <div className="space-y-3">
                    {publicFormResponses
                      .sort((a, b) => (a.question?.position || 0) - (b.question?.position || 0))
                      .map(r => {
                        const val = typeof r.response_value === 'string' ? r.response_value : null;
                        return (
                          <div key={r.id} className="border-b border-border/50 pb-2 last:border-0 last:pb-0">
                            <p className="text-xs font-medium text-muted-foreground">{r.question?.question || tPublic.questionFallback}</p>
                            {val ? (
                              <p className="text-sm mt-0.5">
                                {val === 'true' ? '✅ Sim' : val === 'false' ? '❌ Não' : val.includes('|||') ? (
                                  val.split('|||').map((v: string, i: number) => (
                                    <Badge key={i} variant="secondary" className="mr-1 mt-1 text-xs">{v}</Badge>
                                  ))
                                ) : val}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground/60 mt-0.5 italic">{tPublic.awaitingAnswer}</p>
                            )}
                            {r.response_photo_url && (() => {
                              const urls = r.response_photo_url!.split(',').filter(Boolean).map((u: string) => u.trim());
                              return (
                                <div className="flex flex-wrap gap-2 mt-1">
                                  {urls.map((url: string, i: number) => (
                                    <SignedImg key={i} src={url} alt="Foto da resposta" className="rounded h-24 w-24 sm:h-32 sm:w-32 object-cover cursor-pointer" onClick={() => { setGalleryImages(urls); setGalleryIndex(i); setPreviewPhoto(url); }} />
                                  ))}
                                </div>
                              );
                            })()}
                            {r.response_video_url && (
                              <div className="mt-1">
                                <OsVideoPlayer
                                  src={r.response_video_url}
                                  className="rounded h-32 w-auto max-w-full"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Photos */}
          {photos.length > 0 && (
            <Card>
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Camera className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{tPublic.sectionPhotos}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {photos.map(photo => (
                    <SignedImg
                      key={photo.id}
                      src={photo.photo_url}
                      alt={photo.description || ''}
                      className="rounded-lg object-cover aspect-square w-full cursor-pointer"
                      onClick={() => setPreviewPhoto(photo.photo_url)}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {isPublicMode && isPmocPublic && (
            <PmocComplianceBadge variant="footer" className="pt-2" />
          )}
        </main>
        {/* Spacer (col 3): equilibra a sidebar à esquerda pra o main centralizar no viewport. */}
        <div className="hidden lg:block" aria-hidden />
        </div>

        {/* Rodapé de ações fixo (desktop) — link público da OS. */}
        {canShareCurrentOrder && (
          <OsActionFooter>
            <Button variant="outline" className="flex-1" onClick={handleCopyTrackingLink}>
              {trackingLinkCopied ? <Check className="h-4 w-4 mr-2" /> : <Link2 className="h-4 w-4 mr-2" />}
              {trackingLinkCopied ? tPublic.btnLinkCopied : tPublic.btnCopyLink}
            </Button>
          </OsActionFooter>
        )}

        {/* Photo preview modal */}
        <ImagePreviewModal
          src={previewPhoto || ''}
          alt="Foto"
          open={!!previewPhoto}
          onClose={() => { setPreviewPhoto(null); setGalleryImages([]); }}
          images={galleryImages.length > 1 ? galleryImages : undefined}
          currentIndex={galleryIndex}
          onNavigate={(i) => { setGalleryIndex(i); setPreviewPhoto(galleryImages[i]); }}
        />
      </div>
    );
    return (
      <PublicAppLocaleProvider
        language={publicLocale.language}
        currency={publicLocale.currency}
        timezone={publicLocale.timezone}
      >
        {publicJsx}
      </PublicAppLocaleProvider>
    );
  }

  // AUTHENTICATED MODE - full interactive
  const isCheckedIn = !!checkInTime;
  const isPending = serviceOrder.status === 'pendente' || serviceOrder.status === 'agendada';
  const isACaminho = serviceOrder.status === 'a_caminho';
  const isPaused = serviceOrder.status === 'pausada';

  // Pausar/retomar extraídos pra reuso entre os botões inline (mobile) e o
  // rodapé de ações fixo (desktop) — mesma lógica, sem duplicar.
  const handlePauseOS = async () => {
    try {
      assertRowsAffected(
        await supabase
          .from('service_orders')
          .update({ status: 'pausada' } as any, { count: 'exact' })
          .eq('id', resolvedOsId),
        'update',
      );
      setServiceOrder((prev) => prev ? { ...prev, status: 'pausada' as OsStatus } : null);
      toast({ title: tFlow.toastPauseDone });
    } catch (error: any) {
      toast({ variant: 'destructive', title: tFlow.toastPauseError, description: getErrorMessage(error) });
    }
  };
  const handleResumeOS = async () => {
    try {
      assertRowsAffected(
        await supabase
          .from('service_orders')
          .update({ status: 'em_andamento' }, { count: 'exact' })
          .eq('id', resolvedOsId),
        'update',
      );
      setServiceOrder((prev) => prev ? { ...prev, status: 'em_andamento' as OsStatus } : null);
      toast({ title: tFlow.toastResumeDone });
    } catch (error: any) {
      toast({ variant: 'destructive', title: tFlow.toastResumeError, description: getErrorMessage(error) });
    }
  };

  // Finalização PARCIAL — marca a OS como "Parcialmente Concluída": vira pausada
  // + partial_finish=true. NÃO valida obrigatórios/assinatura/PMOC (é
  // intencionalmente incompleta); o progresso já é auto-salvo. Não faz check-out.
  // A marca persiste até a conclusão real (proceedFinishOS limpa partial_finish).
  const handleFinishPartially = async () => {
    if (hasPendingFormSaves) return;
    setFinishingPartial(true);
    try {
      assertRowsAffected(
        await supabase
          .from('service_orders')
          .update({ status: 'pausada', partial_finish: true } as any, { count: 'exact' })
          .eq('id', resolvedOsId),
        'update',
      );
      setServiceOrder((prev) => prev ? { ...prev, status: 'pausada' as OsStatus, partial_finish: true } as any : null);
      setPartialConfirmOpen(false);
      toast({ title: tFlow.toastPartialDone });
      navigate(-1);
    } catch (error: any) {
      toast({ variant: 'destructive', title: tFlow.toastPartialError, description: getErrorMessage(error) });
    } finally {
      setFinishingPartial(false);
    }
  };

  // Itens da sidebar desktop (modo autenticado): um por checklist de equipamento
  // (mesma chave do accordion). Status: pendente até check-in; depois deriva das
  // validações do form + conformidade do checklist da visita por equipamento.
  // Itens da junção que realmente carregam questionário (form template).
  // Em visita PMOC os equipamentos vêm sem questionário (a rotina vem do
  // "Checklist da visita"), então o card "Checklists" não deve aparecer.
  const questionnaireItems = equipmentItems.filter((i) => i.form_template_id);

  const interactiveSidebarItems: OsSidebarItem[] = (() => {
    if (!isCheckedIn) return [];
    const items: OsSidebarItem[] = [];
    const seen = new Set<string>();
    // UMA entrada por EQUIPAMENTO (não por checklist) — espelha o cabeçalho único
    // do render. A chave casa com o `groupKey` do accordion pra o clique abrir o
    // equipamento certo. Status agregado: somatório das validações dos checklists
    // daquele equipamento (qualquer pendente → pendente) + conformidade da visita.
    equipmentChecklistGroups.forEach((group) => {
      if (seen.has(group.groupKey)) return;
      seen.add(group.groupKey);
      const firstItem = group.checklists[0].item;
      const formPending = group.checklists.some(({ itemKey }) => {
        const v = formValidations[itemKey];
        return v ? !v.isValid : true;
      });
      // Conformidade do checklist da visita pro mesmo equipamento (se houver).
      const grp = firstItem.equipment_id
        ? checklistGroups.find((g) => g.equipmentId === firstItem.equipment_id)
        : undefined;
      const naoConforme = grp?.activities.some((a) => a.conformity_status === 'nao_conforme');
      const status: OsSidebarStatus = naoConforme
        ? 'nao_conforme'
        : formPending
          ? 'pendente'
          : 'concluido';
      const checklistCount = group.checklists.length;
      items.push({
        key: group.groupKey,
        anchorId: `os-eq-${group.groupKey}`,
        label: group.equipment?.name || firstItem.form_template?.name || 'Checklist',
        sublabel:
          checklistCount > 1
            ? `${checklistCount} checklists`
            : group.equipment?.model || group.equipment?.brand || firstItem.form_template?.name || null,
        photoUrl: group.equipment?.photo_url,
        categoryColor: group.equipment?.category?.color || null,
        status,
      });
    });

    // Visita PMOC: equipamentos não vêm de questionários e sim do checklist da
    // visita (checklistGroups). Monta um item por grupo, com a MESMA chave estável
    // do accordion do VisitChecklistPanel (`equipmentId ?? '__local__'`) pra o
    // clique abrir o checklist certo. Status = mesmo critério do badge do painel.
    if (hasChecklist) {
      checklistGroups.forEach((group) => {
        const groupKey = group.equipmentId ?? '__local__';
        if (seen.has(groupKey)) return;
        seen.add(groupKey);
        // Perguntas VISÍVEIS por atividade nesta visita (mesma fonte do painel):
        // checklist personalizado cujas perguntas TODAS foram filtradas (nenhuma
        // vence agora) some do painel — então não conta no total nem na pendência.
        const visibleQsById = new Map<string, FormQuestion[]>();
        for (const a of group.activities) {
          if (a.form_template_id) {
            visibleQsById.set(
              a.id,
              visibleQuestionsForActivity(
                a,
                checklistFormQuestions,
                visibilityForEquipment,
                getChecklistFormResponse,
              ),
            );
          }
        }
        const renderedActivities = group.activities.filter((a) =>
          a.form_template_id ? (visibleQsById.get(a.id) ?? []).length > 0 : true
        );
        const total = renderedActivities.length;
        // "Feita": conformidade marcada OU checklist personalizado com todas as
        // perguntas obrigatórias VISÍVEIS respondidas.
        const answered = renderedActivities.filter((a) => {
          if (a.form_template_id) {
            const qs = visibleQsById.get(a.id) ?? [];
            return isTemplateActivityComplete(qs, (qid) =>
              getChecklistFormResponse(a.equipment_id ?? null, qid)
            );
          }
          return !!a.conformity_status;
        }).length;
        const naoConforme = renderedActivities.some((a) => {
          if (a.form_template_id) {
            const qs = visibleQsById.get(a.id) ?? [];
            return qs.some(
              (q) =>
                q.question_type === 'boolean' &&
                getChecklistFormResponse(a.equipment_id ?? null, q.id)?.response_value === 'false'
            );
          }
          return a.conformity_status === 'nao_conforme';
        });
        const status: OsSidebarStatus = naoConforme
          ? 'nao_conforme'
          : answered === total && total > 0
            ? 'concluido'
            : 'pendente';
        items.push({
          key: groupKey,
          anchorId: `os-pmoc-${groupKey}`,
          label: group.equipmentName,
          sublabel:
            [group.equipment?.brand, group.equipment?.model].filter(Boolean).join(' ') || null,
          photoUrl: group.equipment?.photo_url ?? null,
          categoryColor: group.equipment?.category?.color ?? null,
          status,
        });
      });
    }

    return items;
  })();

  const handleEnRoute = async () => {
    try {
      const location = await getCurrentLocation();
      
      // Record location FIRST so the tracking map can find it
      if (resolvedOsId) {
        await recordLocationEvent(resolvedOsId, location.lat, location.lng, 'en_route');
      }

      assertRowsAffected(
        await supabase
          .from('service_orders')
          .update({ status: 'a_caminho' }, { count: 'exact' })
          .eq('id', resolvedOsId),
        'update',
      );

      setServiceOrder((prev) => prev ? { ...prev, status: 'a_caminho' as OsStatus } : null);
      toast({ title: tFlow.toastEnRouteDone });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: tFlow.toastEnRouteError,
        description: getErrorMessage(error),
      });
    }
  };

  // Atalhos de navegação até o destino (a_caminho). Prioridade: endereço de
  // serviço da OS (coord salva → endereço de serviço) → cliente (coord → endereço).
  const osDestination = resolveOsDestination(serviceOrder, serviceOrder.customer);
  const isServiceAddress = osDestination.source === 'os';
  const destAddress = osDestination.address;
  const destLat = osDestination.coords?.lat ?? null;
  const destLng = osDestination.coords?.lng ?? null;
  const hasCustomerCoords = destLat != null && destLng != null && Number.isFinite(destLat) && Number.isFinite(destLng);
  // Mantido pra compat com referências antigas no JSX abaixo.
  const custLat = destLat;
  const custLng = destLng;
  // Só há rota pra mostrar se existe um destino (coord do cliente/OS ou endereço).
  const hasRouteDestination = hasCustomerCoords || !!destAddress;

  const openWaze = () => {
    const url = hasCustomerCoords
      ? buildWazeUrl(destLat as number, destLng as number)
      : destAddress
      ? `https://waze.com/ul?q=${encodeURIComponent(destAddress)}&navigate=yes`
      : null;
    if (!url) {
      toast({ variant: 'destructive', title: tFlow.toastNoAddress });
      return;
    }
    window.open(url, '_blank', 'noopener');
  };

  const openGoogleMaps = () => {
    let url: string | null = null;
    if (techOrigin && destAddress) {
      url = buildGoogleMapsDirectionsUrl(techOrigin.lat, techOrigin.lng, destAddress);
    } else if (destAddress) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destAddress)}`;
    } else if (hasCustomerCoords) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`;
    }
    if (!url) {
      toast({ variant: 'destructive', title: tFlow.toastNoAddress });
      return;
    }
    window.open(url, '_blank', 'noopener');
  };

  // Bloco ÚNICO de contexto renderizado na LATERAL no desktop (acima dos
  // equipamentos): Cliente → Técnico → Execução → Descrição → Observações.
  // Agrupamento por ritmo vertical, sem empilhar cards ou bordas decorativas.
  const sidebarContextBlocks = (
    <div className="space-y-5 px-1 py-1">
      {/* Cliente */}
      <section>
        <div className="flex items-center gap-2 mb-1.5">
          <User className="h-4 w-4 text-foreground shrink-0" />
          <span className="text-xs font-medium text-muted-foreground">{tFlow.sidebarSectionClient}</span>
        </div>
        <p className="font-semibold text-sm break-words">{serviceOrder.customer?.name}</p>
        {(serviceOrder.customer?.phone || serviceOrder.customer?.celular) && (
          <div className="flex items-center gap-2 mt-1">
            <a href={`tel:${serviceOrder.customer.phone || serviceOrder.customer.celular}`} className="flex min-w-0 items-center gap-1.5 text-xs text-foreground underline decoration-border underline-offset-2">
              <Phone className="h-3 w-3 shrink-0" />
              <span className="break-all">{serviceOrder.customer.phone || serviceOrder.customer.celular}</span>
            </a>
            <CustomerWhatsAppLink phone={serviceOrder.customer.phone || serviceOrder.customer.celular} />
          </div>
        )}
        {(isServiceAddress && destAddress ? destAddress : serviceOrder.customer?.address) && (
          <p className="text-xs text-muted-foreground flex items-start gap-1.5 mt-1">
            <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
            <span className="break-words">
              {isServiceAddress && destAddress
                ? destAddress
                : `${serviceOrder.customer?.address}${serviceOrder.customer?.city ? `, ${serviceOrder.customer.city}` : ''}${serviceOrder.customer?.state ? ` - ${serviceOrder.customer.state}` : ''}`}
            </span>
          </p>
        )}
        {/* Subseção CONTRATO dentro do bloco Cliente (mesma lógica do mobile) */}
        {serviceOrder?.contract?.name && (
          <div className="mt-3">
            <ContractInfoCard
              name={serviceOrder.contract.name}
              isPmoc={isPmocOrder}
              tone="app"
              bare
            />
          </div>
        )}
      </section>

      {/* Técnico */}
      {technicianProfile && (
        <section>
          <div className="flex items-center gap-2 mb-1.5">
            <Wrench className="h-4 w-4 text-foreground shrink-0" />
            <span className="text-xs font-medium text-muted-foreground">{tFlow.sidebarSectionTechnician}</span>
          </div>
          <div className="flex items-center gap-2.5">
            {technicianProfile.avatar_url ? (
              <SignedImg
                src={technicianProfile.avatar_url}
                alt={technicianProfile.full_name}
                className="h-9 w-9 rounded-full object-cover border shrink-0 cursor-pointer"
                onClick={() => setPreviewPhoto(technicianProfile.avatar_url)}
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <User className="h-4 w-4 text-foreground" />
              </div>
            )}
            <p className="font-medium text-sm break-words min-w-0">{technicianProfile.full_name}</p>
          </div>
        </section>
      )}

      {/* Execução (Check-in / Check-out) */}
      {(checkInTime || checkOutTime) && (
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-foreground shrink-0" />
            <span className="text-xs font-medium text-muted-foreground">{tFlow.sidebarSectionExecution}</span>
          </div>
          {checkInTime && (
            <div>
              <p className="text-[11px] text-muted-foreground font-semibold">{tFlow.labelCheckin}</p>
              <p className="text-xs font-medium text-foreground">
                {format(new Date(checkInTime), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>
          )}
          {checkOutTime && (
            <div>
              <p className="text-[11px] text-muted-foreground font-semibold">{tFlow.labelCheckout}</p>
              <p className="text-xs font-medium text-foreground">
                {format(new Date(checkOutTime), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Descrição do serviço */}
      {serviceOrder.description && (
        <section>
          <h3 className="text-sm font-semibold leading-snug text-foreground">{tFlow.sidebarSectionServiceDescription}</h3>
          <p className="mt-1.5 text-sm leading-relaxed break-words">{serviceOrder.description}</p>
        </section>
      )}

      {serviceOrder.notes && (
        <section>
          <h3 className="text-sm font-semibold leading-snug text-foreground">{tFlow.sectionNotesTitle}</h3>
          <p className="mt-1.5 text-sm leading-relaxed break-words">{serviceOrder.notes}</p>
        </section>
      )}
    </div>
  );

  return (
    <RemoteSignatureShareCtx.Provider value={remoteSignatureShare}>
    <div className="min-h-screen bg-background lg:flex lg:flex-col">
      {/* Header fixo no topo: o botão Voltar fica sempre acessível ao rolar.
          O preenchimento usa a mesma superfície escura do rodapé e do relatório,
          com texto/ícones brancos. Cor de destaque fica reservada aos badges e
          ações semânticas. O elemento `headerRef` (medido pelo
          ResizeObserver pra `headerHeight`) continua sendo EXATAMENTE este
          container sticky externo — não mexer nisso preserva o offset dos
          cabeçalhos de equipamento que grudam abaixo. */}
      <div
        ref={headerRef}
        className="relative sticky top-0 z-20 overflow-hidden rounded-b-2xl text-white shadow-lg"
        style={{ background: REPORT_HEADER_DARK_GRADIENT, paddingTop: 'env(safe-area-inset-top)' }}
      >
        {/* Luz sutil para preservar profundidade sem reintroduzir a cor da marca. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(160deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.18) 100%)' }}
        />
        <div className="relative max-w-2xl mx-auto lg:max-w-screen-2xl lg:px-8 p-3 sm:p-4">
          {/* TODO o conteúdo do header fica centralizado no eixo da tela. O
              botão [← Voltar] fica ABSOLUTO no canto superior esquerdo (não
              entra no fluxo, então não desloca a centralização do resto). Os
              demais blocos usam `text-center` + `justify-center`. */}
          {/* Linha de topo: [← Voltar] à esquerda, selo de status à direita,
              PERFEITAMENTE na mesma linha. Em vez de dois absolutos com `top`
              próprios (que desalinham porque o botão é mais alto que o badge),
              os dois vivem dentro de UMA linha flex absoluta com `items-center`:
              os centros verticais coincidem. A linha é absoluta no topo pra não
              deslocar o bloco centralizado abaixo. */}
          <div className="absolute left-2 right-2 top-2 z-10 flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              className="shrink-0 gap-1.5 px-2 text-white hover:bg-white/10 hover:text-white"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="h-5 w-5" />
              <span className="text-sm font-medium">{tFlow.btnBack}</span>
            </Button>
            <Badge
              variant={statusBadgeVariant[serviceOrder.status]}
              className="shrink-0 shadow-sm"
            >
              {getOsStatusLabel(serviceOrder.status, (serviceOrder as any).partial_finish)}
            </Badge>
          </div>

          {/* Bloco centralizado: nome da empresa, número da OS, tipo de serviço
              e a linha de data/hora. O padding-top extra reserva espaço pra
              linha de topo (Voltar + status) não sobrepor o nome da empresa. */}
          <div className="flex flex-col items-center gap-1.5 pt-8 text-center sm:pt-9">
            <span className="max-w-full truncate px-1 text-[13px] font-medium opacity-90 sm:text-sm">
              {company?.name || ''}
            </span>
            <h1 className="text-2xl font-extrabold leading-none tracking-tight sm:text-3xl">
              OS <span className="opacity-95">{formatOSNumber(serviceOrder.order_number)}</span>
            </h1>
            <div className="flex max-w-full min-w-0 items-center justify-center gap-1.5 text-[13px] font-medium opacity-85 sm:text-sm">
              <Wrench className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{osTypeLabel}</span>
            </div>
            {activeServiceTypes.length > 0 && (
              <div className="mt-1 flex flex-col items-center gap-1" aria-label={tFlow.servicesLabel}>
                <span className="text-[11px] font-medium opacity-75">
                  {tFlow.servicesLabel}
                </span>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {activeServiceTypes.map(service => (
                    <span
                      key={service.id}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full ring-1 ring-white/50"
                        style={{ backgroundColor: service.color || 'currentColor' }}
                      />
                      {service.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {serviceOrder.scheduled_date && (
              <div className="mt-1 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium opacity-85">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {format(new Date(serviceOrder.scheduled_date + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                  {serviceOrder.scheduled_time && ` ${String(serviceOrder.scheduled_time).slice(0, 5)}`}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)_20rem] lg:gap-4 lg:px-8 lg:w-full lg:max-w-screen-2xl lg:mx-auto lg:items-start lg:pt-4">
        <OsEquipmentSidebar
          items={interactiveSidebarItems}
          // Abre o accordion do equipamento E rola até a 1ª pergunta (mesmo
          // caminho do clique no cabeçalho): handleExecUserOpen → setOpenExecKey +
          // scrollExecHeaderToTop (mede depois da animação, para o cabeçalho no
          // topo). item.key casa com a chave única dos dois accordions (os-eq-* /
          // os-pmoc-*). Sem o scrollIntoView antigo concorrente.
          onNavigate={(item) => handleExecUserOpen(item.key)}
          topPx={headerHeight + 16}
          header={sidebarContextBlocks}
        />
      <main
        className={cn(
          'mx-auto w-full max-w-2xl space-y-6 px-4 py-4 sm:px-5 sm:py-5 lg:max-w-3xl lg:pb-24',
          // Reserva espaço no MOBILE pro rodapé fixo (faixa preta) não cobrir o
          // conteúdo — só quando o rodapé existe (execução/pausada). No desktop
          // o lg:pb-24 prevalece (rodapé desktop é o OsActionFooter).
          (isCheckedIn || isPaused) && 'pb-[calc(5.5rem_+_env(safe-area-inset-bottom))]',
        )}
      >
        {/* O card de Contrato deixou de ser uma moldura própria: virou subseção
            DENTRO do card "Cliente" (mais abaixo), sem borda separada. */}
        {/* Rota até o cliente — só quando "a caminho" e há destino (coord ou endereço) */}
        {isACaminho && hasRouteDestination && (
          <Card className="border-indigo-600/30 overflow-hidden">
            <div className="bg-indigo-600 border-b border-indigo-700 px-3 py-2 flex items-center gap-2 text-sm font-medium text-white">
              <MapPinned className="h-4 w-4 shrink-0" />
              {tFlow.routeCardTitle}
            </div>
            <CardContent className="p-0">
              {/* Mapa: some com elegância se nem origem nem destino resolverem */}
              <div className="relative">
                <RouteToCustomerMap
                  origin={techOrigin}
                  customerCoords={hasCustomerCoords ? { lat: custLat as number, lng: custLng as number } : null}
                  customer={serviceOrder.customer}
                  destAddress={destAddress}
                />
                {(techOrigin || hasCustomerCoords) && (
                  <button
                    type="button"
                    onClick={() => setRouteFullscreen(true)}
                    aria-label={tFlow.ariaEnlargeMap}
                    className="absolute bottom-3 right-3 z-[400] flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-2 text-sm font-medium text-indigo-700 shadow-md active:scale-95 transition"
                  >
                    <Maximize2 className="h-4 w-4" />
                    {tFlow.routeBtnEnlarge}
                  </button>
                )}
              </div>
              <div className="p-3 grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-transparent bg-indigo-600 text-white hover:bg-indigo-700"
                  onClick={openWaze}
                >
                  <Navigation className="h-4 w-4 mr-2" />
                  {tFlow.routeBtnWaze}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-transparent bg-indigo-600 text-white hover:bg-indigo-700"
                  onClick={openGoogleMaps}
                >
                  <MapIcon className="h-4 w-4 mr-2" />
                  {tFlow.routeBtnGoogleMaps}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Mapa da rota em tela cheia — preview maior, navegação segue no Waze/Google */}
        {isACaminho && hasRouteDestination && routeFullscreen && (
          <div
            className="fixed inset-0 z-[3000] bg-background flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={tFlow.ariaMapFullscreen}
          >
            {/* Topo: respeita o status bar do iPhone */}
            <div
              className="flex items-center justify-between gap-2 px-3 pb-2 bg-indigo-600 text-white shrink-0"
              style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <MapPinned className="h-4 w-4 shrink-0" />
                <span className="text-sm font-medium truncate">{tFlow.routeCardTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => setRouteFullscreen(false)}
                aria-label={tFlow.ariaCloseMap}
                className="flex items-center justify-center h-9 w-9 rounded-full bg-white/20 active:scale-95 transition shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mapa preenche o espaço disponível */}
            <div className="flex-1 min-h-0">
              <RouteToCustomerMap
                origin={techOrigin}
                customerCoords={hasCustomerCoords ? { lat: custLat as number, lng: custLng as number } : null}
                customer={serviceOrder.customer}
                destAddress={destAddress}
                fullHeight
              />
            </div>

            {/* Botões de navegação — respeita a barra inferior do iPhone */}
            <div
              className="grid grid-cols-2 gap-2 px-3 pt-3 bg-background border-t shrink-0"
              style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
            >
              <Button
                type="button"
                variant="outline"
                className="w-full border-transparent bg-indigo-600 text-white hover:bg-indigo-700"
                onClick={openWaze}
              >
                <Navigation className="h-4 w-4 mr-2" />
                {tFlow.routeBtnWaze}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full border-transparent bg-indigo-600 text-white hover:bg-indigo-700"
                onClick={openGoogleMaps}
              >
                <MapIcon className="h-4 w-4 mr-2" />
                {tFlow.routeBtnGoogleMaps}
              </Button>
            </div>
          </div>
        )}

        {/* Step 1: En Route or Check-in */}
        {(isPending || isACaminho) && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                {isPending ? <Navigation className="h-4 w-4 text-foreground" /> : <Play className="h-4 w-4 text-foreground" />}
                {isPending ? tFlow.cardEnRouteTitle : tFlow.cardCheckInTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {isPending && (
                <>
                  <p className="text-sm text-muted-foreground">
                    {tFlow.enRouteHint}
                  </p>
                  <Button className="w-full lg:hidden bg-indigo-500 hover:bg-indigo-600 text-white" size="lg" onClick={handleEnRoute}>
                    <Navigation className="h-4 w-4 mr-2" />
                    {tFlow.btnEnRoute}
                  </Button>
                </>
              )}
              {isACaminho && (
                <p className="text-sm text-muted-foreground">
                  {tFlow.arrivedHint}
                </p>
              )}
              <Button
                className={cn('w-full lg:hidden', !isPending && OS_NEUTRAL_PRIMARY_BUTTON_CLASS)}
                size="lg"
                onClick={handleCheckIn}
                variant={isPending ? 'outline' : 'default'}
              >
                <Play className="h-4 w-4 mr-2" />
                {tFlow.btnCheckIn}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Resume from paused */}
        {isPaused && (
          <Card className="border-amber-600/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-amber-600">
                <Pause className="h-4 w-4" />
                {tFlow.pausedTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {tFlow.pausedHint}
              </p>
              {/* Retomar no mobile vive no rodapé fixo (faixa preta) abaixo. */}
            </CardContent>
          </Card>
        )}

        {/* Contexto operacional em uma superfície contínua. A hierarquia vem de
            espaçamento e tipografia; não de uma pilha de cards independentes. */}
        <section className="space-y-5 py-1 lg:hidden" aria-label={tFlow.sectionClientTitle}>
          {isCheckedIn && (
            <div className="space-y-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 text-foreground" />
                <span>
                  {tFlow.checkInStamp} {format(new Date(checkInTime!), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                </span>
              </div>
              {checkInLocation && (
                <div className="flex min-w-0 items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="break-words">
                    {checkInLocation.address ?? `${checkInLocation.lat.toFixed(4)}, ${checkInLocation.lng.toFixed(4)}`}
                  </span>
                </div>
              )}
            </div>
          )}

          <section>
            <p className="text-xs font-medium text-muted-foreground">{tFlow.sectionClientTitle}</p>
            <p className="mt-1 text-base font-semibold leading-snug break-words">{serviceOrder.customer?.name}</p>
            {serviceOrder.customer?.document && (
              <p className="mt-0.5 text-xs text-muted-foreground">{serviceOrder.customer.document}</p>
            )}
            {(serviceOrder.customer?.phone || serviceOrder.customer?.celular) && (
              <div className="mt-2 flex items-center gap-2">
                <a href={`tel:${serviceOrder.customer.phone || serviceOrder.customer.celular}`} className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-foreground underline decoration-border underline-offset-2">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span className="break-all">{serviceOrder.customer.phone || serviceOrder.customer.celular}</span>
                </a>
                <CustomerWhatsAppLink phone={serviceOrder.customer.phone || serviceOrder.customer.celular} />
              </div>
            )}
            {serviceOrder.customer?.address && (
              <p className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed text-muted-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="break-words">
                  {serviceOrder.customer.address}
                  {serviceOrder.customer.city && `, ${serviceOrder.customer.city}`}
                  {serviceOrder.customer.state && ` - ${serviceOrder.customer.state}`}
                </span>
              </p>
            )}
            {isServiceAddress && destAddress && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">{tFlow.serviceAddressLabel}</p>
                <p className="mt-1 flex items-start gap-1.5 text-sm leading-relaxed text-foreground">
                  <MapPinned className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="break-words">{destAddress}</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{tFlow.serviceAddressNote}</p>
              </div>
            )}
            {serviceOrder?.contract?.name && (
              <div className="mt-4">
                <ContractInfoCard
                  name={serviceOrder.contract.name}
                  isPmoc={isPmocOrder}
                  tone="app"
                  bare
                />
              </div>
            )}
          </section>

          {serviceOrder.description && (
            <section>
              <h2 className="text-sm font-semibold leading-snug text-foreground">{tFlow.sectionDescriptionTitle}</h2>
              <p className="mt-1.5 text-sm leading-relaxed break-words">{serviceOrder.description}</p>
            </section>
          )}

          {serviceOrder.notes && (
            <section>
              <h2 className="text-sm font-semibold leading-snug text-foreground">{tFlow.sectionNotesTitle}</h2>
              <p className="mt-1.5 text-sm leading-relaxed break-words">{serviceOrder.notes}</p>
            </section>
          )}
        </section>

        {/* Checklists - Multi equipment from junction table (accordion) */}
        {isCheckedIn && questionnaireItems.length > 0 && (
          <Card className="border-0 bg-transparent shadow-none">
            <CardHeader className="px-0 pb-3 pt-1">
              <CardTitle className="text-lg font-semibold sm:text-xl">
                {tFlow.checklistsTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {isPaused && (
                <NoticeBanner variant="warning" icon={Lock} className="mb-3">
                  {tFlow.checklistPausedWarning}
                </NoticeBanner>
              )}
              <Accordion
                type="single"
                collapsible
                value={openExecKey ?? ''}
                onValueChange={(v) => handleExecUserOpen(v || null)}
                className={`w-full space-y-3 ${isPaused ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                {equipmentChecklistGroups.map((group) => {
                  const firstItem = group.checklists[0].item;
                  // Resumo AGREGADO do equipamento: soma as validações de todos os
                  // checklists dele. Completo só quando TODOS os checklists do
                  // equipamento estão válidos; pendências = soma das faltas.
                  let pendingCount = 0;
                  let allValid = true;
                  // Agregado "X de Y" do equipamento — soma das perguntas
                  // VISÍVEIS/respondidas (todas, não só obrigatórias) de todos os
                  // checklists dele. Usado no selo do cabeçalho do equipamento
                  // (sobretudo no caso de 1 só checklist, sem sub-cabeçalho).
                  let visibleTotal = 0;
                  let answeredTotal = 0;
                  for (const { itemKey } of group.checklists) {
                    const v = formValidations[itemKey];
                    if (!v) {
                      // Sem validação ainda = considera pendente (não some o badge).
                      allValid = false;
                    } else {
                      if (!v.isValid) allValid = false;
                      pendingCount += v.missingQuestions.length;
                      visibleTotal += v.visibleCount;
                      answeredTotal += v.answeredCount;
                    }
                  }
                  const isComplete = allValid;
                  // Ambiente do equipamento (igual ao PMOC): ambiente do contrato
                  // quando existe; senão o local cadastrado no equipamento.
                  const environmentName =
                    environmentByEquipmentId(firstItem.equipment_id) ||
                    group.equipment?.location ||
                    null;
                  const explicitServices = firstItem.equipment_id
                    ? explicitEquipmentServices.get(firstItem.equipment_id) ?? []
                    : [];
                  const inferredServiceIds = new Set(
                    group.checklists.flatMap(({ item }) => (
                      item.form_template?.service_type_links ?? []
                    ).map(link => link.service_type_id)),
                  );
                  const equipmentServices = explicitServices.length > 0
                    ? explicitServices
                    : firstItem.equipment_id
                      ? activeServiceTypes.filter(service => (
                          inferredServiceIds.size === 0 || inferredServiceIds.has(service.id)
                        ))
                      : [];
                  return (
                    <OsEquipmentAccordionItem
                      key={group.groupKey}
                      groupKey={group.groupKey}
                      equipment={group.equipment}
                      checklists={group.checklists}
                      serviceOrderId={resolvedOsId!}
                      stickyTopPx={headerHeight}
                      isOpen={openExecKey === group.groupKey}
                      readOnly={isPaused}
                      isComplete={isComplete}
                      pendingCount={pendingCount}
                      visibleTotal={visibleTotal}
                      answeredTotal={answeredTotal}
                      environmentName={environmentName}
                      onPreviewPhoto={setPreviewPhoto}
                      onValidationChange={(itemKey, result) =>
                        setFormValidations(prev => ({ ...prev, [itemKey]: result }))
                      }
                      onSavingChange={updateFormSaving}
                      registerAutoFill={registerFormAutoFill}
                      visibility={visibilityForEquipment(firstItem.equipment_id)}
                      validations={formValidations}
                      activeServiceTypeIds={activeServiceTypes.map(service => service.id)}
                      equipmentServices={equipmentServices}
                      tFlow={tFlow}
                    />
                  );
                })}
              </Accordion>
            </CardContent>
          </Card>
        )}

        {/* Checklist da visita (PMOC/manutenção) — só quando a OS tem atividades
            do plano (gerada por contrato). OS avulsa não renderiza nada aqui. */}
        {isCheckedIn && hasChecklist && (
          <VisitChecklistPanel
            serviceOrderId={serviceOrder.id}
            groups={checklistGroups}
            readOnly={isPaused}
            onSave={saveChecklistActivity}
            onPreviewPhoto={setPreviewPhoto}
            environmentByEquipmentId={environmentByEquipmentId}
            openKey={openExecKey}
            onOpenChange={handleExecUserOpen}
            stickyTopPx={headerHeight}
            formQuestionsByTemplate={checklistFormQuestions}
            getFormResponse={getChecklistFormResponse}
            onSaveFormResponse={saveChecklistFormResponse}
            visibilityForEquipment={visibilityForEquipment}
          />
        )}

        {/* Fallback: single checklist from OS (legacy / no junction data) */}
        {isCheckedIn && questionnaireItems.length === 0 && serviceOrder.form_template_id && (
          <Card className="border-0 bg-transparent shadow-none">
            <CardHeader className="px-0 pb-3 pt-1">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base flex-wrap">
                <ClipboardCheck className="h-4 w-4 text-foreground shrink-0" />
                <span className="break-words">
                  {serviceOrder.equipment ? (
                    <>
                      {serviceOrder.equipment.name}
                      {serviceOrder.equipment.brand && ` — ${serviceOrder.equipment.brand} ${serviceOrder.equipment.model || ''}`}
                    </>
                  ) : (
                    serviceOrder.form_template?.name || 'Checklist'
                  )}
                </span>
                {formValidations['legacy'] && !formValidations['legacy'].isValid && (
                  <Badge variant="destructive" className="text-xs">
                    {formValidations['legacy'].missingQuestions.length} pendente{formValidations['legacy'].missingQuestions.length > 1 ? 's' : ''}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {isPaused && (
                <NoticeBanner variant="warning" icon={Lock} className="mb-3">
                  {tFlow.checklistPausedWarning}
                </NoticeBanner>
              )}
              <div className={isPaused ? 'opacity-60 cursor-not-allowed' : ''}>
                {/* CAMINHO LEGADO: só roda quando NÃO há linhas de junção com
                    template (questionnaireItems.length === 0) e a OS tem um
                    form_template_id direto (shape pré-F3). A âncora "1ª OS" POR
                    EQUIPAMENTO (excludedQuestionsByEquipment) é montada a partir das
                    LINHAS DE JUNÇÃO (service_order_equipment); sem elas o mapa fica
                    vazio, então visibilityForEquipment devolve excludedQuestionIds
                    undefined → âncora pelo start_kind do template. Isso é correto: o
                    flag F3 por equipamento vive em contract_items resolvido pelas
                    linhas de junção, que aqui não existem — uma OS de contrato
                    MODERNA sempre tem junção e NÃO cai neste fallback. O filtro de
                    FREQUÊNCIA por pergunta (datas reais das visitas) continua valendo,
                    pois vem de checklistVisibility, independente da âncora. */}
                <DynamicFormQuestions
                  serviceOrderId={resolvedOsId!}
                  templateId={serviceOrder.form_template_id}
                  plainQuestionSurface
                  readOnly={isPaused}
                  onValidationChange={(result) => setFormValidations(prev => ({ ...prev, legacy: result }))}
                  onSavingChange={(saving) => updateFormSaving('legacy', saving)}
                  registerAutoFill={(fn) => registerFormAutoFill('legacy', fn)}
                  visibility={visibilityForEquipment((serviceOrder as any)?.equipment_id ?? null)}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Signatures */}
        {isCheckedIn && ((serviceOrder as any)?.require_tech_signature || (serviceOrder as any)?.require_client_signature) && (
          <Card className="border-0 bg-transparent shadow-none">
            <CardHeader className="px-0 pb-3 pt-1">
              {/* Seção de assinaturas é centralizada de propósito (título + pad) — decisão CEO. */}
              <CardTitle className="flex items-center justify-center text-center gap-2 text-base">
                <PenTool className="h-4 w-4 text-foreground" />
                {tFlow.signaturesTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-0 pb-0">
              {/* Assinaturas sempre centralizadas (título + pad), desktop e mobile. */}
              {(serviceOrder as any)?.require_tech_signature && (
                <div className="w-full max-w-md mx-auto text-center [&_p]:text-center [&_button]:mx-auto">
                  <SignaturePad
                    value={techSignature}
                    onChange={handleTechSignatureChange}
                    label={tFlow.sigTech}
                    disabled={isPaused}
                  />
                  {techSignature && (() => {
                    // Endereço/geo NO MOMENTO da assinatura (fallback check-in/out).
                    // Na tela o address entra async (coord na hora, endereço quando
                    // resolve) — sem travar.
                    const loc = techSignedLocation ?? checkOutLocation ?? checkInLocation;
                    const stamp = formatSignatureStamp({
                      // Carimbo SÓ com hora + local (sem nome — decisão CEO).
                      at: techSignatureAt,
                      geo: loc,
                      address: loc?.address,
                      timeZone: appTimezone,
                    });
                    return stamp ? (
                      <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground break-words">
                        {stamp}
                      </p>
                    ) : null;
                  })()}
                </div>
              )}
              {osSignatureFields?.require_client_signature && !clientSignature && persistedClientSignature && (
                // Assinatura do cliente já gravada (chegou pelo link): só exibe,
                // com o selo de origem. Assinar no local substituiria a do link.
                <div className="w-full max-w-md mx-auto text-center flex flex-col items-center">
                  <p className="text-sm font-medium text-foreground mb-2">{tFlow.sigClient}</p>
                  <img
                    src={persistedClientSignature}
                    alt={tFlow.sigClient}
                    className="h-24 w-full max-w-xs object-contain rounded-lg border bg-white"
                  />
                  <SignatureOrigin
                    remoteRequest={
                      isSignedRemotely(clientRemoteRequest, osSignatureFields?.client_signature_at)
                        ? clientRemoteRequest
                        : null
                    }
                  />
                </div>
              )}
              {osSignatureFields?.require_client_signature && (clientSignature || !persistedClientSignature) && (
                <div className="w-full max-w-md mx-auto text-center [&_p]:text-center [&_button]:mx-auto">
                  <SignaturePad
                    value={clientSignature}
                    onChange={handleClientSignatureChange}
                    label={tFlow.sigClient}
                    disabled={isPaused}
                  />
                  {clientSignature && (() => {
                    const loc = clientSignedLocation ?? checkOutLocation ?? checkInLocation;
                    const stamp = formatSignatureStamp({
                      // Carimbo SÓ com hora + local (sem nome — decisão CEO).
                      at: clientSignatureAt,
                      geo: loc,
                      address: loc?.address,
                      timeZone: appTimezone,
                    });
                    return <SignatureOrigin remoteRequest={null} localStamp={stamp} />;
                  })()}
                  {!clientSignature && remoteSignatureShare && !isPaused && resolvedOsId && (
                    <RemoteSignatureLinkControl
                      className="mt-3"
                      serviceOrderId={resolvedOsId}
                      field={{ target: 'client_signature' }}
                      request={clientRemoteRequest}
                      share={remoteSignatureShare}
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Onda D v1.9.x — Classificação de Conformidade PMOC.
            Só aparece quando OS pertence a contrato PMOC. Bloqueia finalizar
            se status='parcial'|'nao_conforme' sem notas. */}
        {isCheckedIn && !isPaused && isPmocOrder && (
          <Card className="border-info/30">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-info px-2.5 py-1 text-xs font-medium text-info-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  PMOC
                </span>
                <CardTitle className="text-base">{tFlow.pmocConformityTitle}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {tFlow.pmocConformityHint}
              </p>
              <RadioGroup
                value={conformityStatus}
                onValueChange={(v) => setConformityStatus(v as PmocConformity)}
              >
                {([
                  {
                    value: 'conforme' as const,
                    id: 'conformity-conforme',
                    label: tFlow.conformeLabel,
                    dot: 'bg-success',
                    on: 'bg-success border-success',
                  },
                  {
                    value: 'parcial' as const,
                    id: 'conformity-parcial',
                    label: tFlow.parcialLabel,
                    dot: 'bg-warning',
                    on: 'bg-warning border-warning',
                  },
                  {
                    value: 'nao_conforme' as const,
                    id: 'conformity-nao-conforme',
                    label: tFlow.naoConformeLabel,
                    dot: 'bg-destructive',
                    on: 'bg-destructive border-destructive',
                  },
                ]).map((opt) => {
                  const selected = conformityStatus === opt.value;
                  return (
                    <label
                      key={opt.value}
                      htmlFor={opt.id}
                      className={cn(
                        'flex items-center gap-3 rounded-md border px-3 py-3 cursor-pointer min-h-[44px]',
                        selected
                          ? cn(opt.on, 'text-white')
                          : 'border-border bg-card text-foreground'
                      )}
                    >
                      <RadioGroupItem value={opt.value} id={opt.id} className="sr-only" />
                      {selected ? (
                        <Check className="h-4 w-4 shrink-0 text-white" />
                      ) : (
                        <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', opt.dot)} />
                      )}
                      <span className={cn('text-sm', selected ? 'font-bold' : 'font-medium')}>
                        {opt.label}
                      </span>
                    </label>
                  );
                })}
              </RadioGroup>
              <div className="space-y-1.5">
                <Label htmlFor="conformity-notes" className="text-xs">
                  {tFlow.conformityNotesLabel}
                  {(conformityStatus === 'parcial' || conformityStatus === 'nao_conforme') && (
                    <span className="text-destructive ml-1">*</span>
                  )}
                </Label>
                <Textarea
                  id="conformity-notes"
                  value={conformityNotes}
                  onChange={(e) => setConformityNotes(e.target.value)}
                  placeholder={tFlow.conformityNotesPlaceholder}
                  rows={3}
                  className="text-sm"
                />
                {(conformityStatus === 'parcial' || conformityStatus === 'nao_conforme') && (
                  <p className="text-xs text-muted-foreground">
                    {tFlow.conformityNotesRequired}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Finalizar/Pausar no mobile: consolidados no rodapé fixo abaixo
            (faixa preta). Nada inline aqui pra não duplicar a mesma ação. */}

        {/* Rodapé do sistema (versão + copyright + Atualizar) —
            rola junto com o conteúdo. Variante light (fundo claro do conteúdo). */}
        <div className="pt-4">
          <SystemFooter />
        </div>
      </main>
      {/* Spacer (col 3): equilibra a sidebar à esquerda pra o main centralizar no viewport. */}
      <div className="hidden lg:block" aria-hidden />
      </div>

      {/* Rodapé de ações fixo (desktop) — botões do estado atual, mesmos handlers. */}
      {(isPending || isACaminho) && (
        <OsActionFooter>
          {isPending && (
            <Button className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white" onClick={handleEnRoute}>
              <Navigation className="h-4 w-4 mr-2" />
              {tFlow.btnEnRoute}
            </Button>
          )}
          <Button
            className={cn('flex-1', !isPending && OS_NEUTRAL_PRIMARY_BUTTON_CLASS)}
            onClick={handleCheckIn}
            variant={isPending ? 'outline' : 'default'}
          >
            <Play className="h-4 w-4 mr-2" />
            {tFlow.btnCheckIn}
          </Button>
        </OsActionFooter>
      )}
      {isPaused && (
        <OsActionFooter>
          <Button className={cn('flex-1', OS_NEUTRAL_PRIMARY_BUTTON_CLASS)} onClick={handleResumeOS}>
            <Play className="h-4 w-4 mr-2" />
            {tFlow.btnResumeOS}
          </Button>
        </OsActionFooter>
      )}
      {isCheckedIn && !isPaused && (
        <OsActionFooter>
          {/* Ação primária: ocupa MAIS espaço (flex-1) e texto mais negrito. */}
          <Button
            className="flex-1 bg-success hover:bg-success/90 text-success-foreground font-bold"
            onClick={handleFinishOS}
            disabled={finishing || hasPendingFormSaves}
          >
            <BadgeCheck className="h-4 w-4 mr-2" />
            {finishing ? tFlow.btnFinishing : tFlow.btnFinishOS}
          </Button>
          {/* Ação secundária: largura de conteúdo (flex-none), ícone de parcial. */}
          <Button
            variant="outline"
            className="flex-none border-orange-600/40 text-orange-600 hover:bg-orange-600 hover:text-white"
            onClick={() => setPartialConfirmOpen(true)}
            disabled={finishingPartial || hasPendingFormSaves}
          >
            <Pause className="h-4 w-4 mr-2" />
            {tFlow.btnPartialFinish}
          </Button>
          {/* Menu de mais-ações (hambúrguer) — action-sheet próprio ancorado
              acima do botão, com backdrop. Sem Radix (não trava scroll). */}
          <div className="relative shrink-0">
            {desktopActionsOpen && (
              <>
                <button
                  type="button"
                  aria-label={tFlow.ariaCloseMenu}
                  onClick={closeDesktopActions}
                  onAnimationEnd={() => { if (desktopActionsClosing) finishCloseDesktopActions(); }}
                  className={cn(
                    'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm',
                    desktopActionsClosing ? 'animate-out fade-out' : 'animate-in fade-in',
                  )}
                />
                <div className="absolute bottom-full right-0 z-50 mb-4 flex flex-col gap-2.5 items-end">
                  {fieldBudget.data && <button type="button" className={OS_ACTION_CHIP_CLASS} onClick={() => { closeDesktopActions(); setBudgetEditorOpen(true); }}>
                    <span className={OS_ACTION_CHIP_ICON_CLASS}><Pencil className="h-4 w-4" /></span><span className={OS_ACTION_CHIP_LABEL_CLASS}>Serviços e valores{fieldBudget.draft ? ' • pendente' : ''}</span>
                  </button>}
                  {showEditScopeAction && (
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => { closeDesktopActions(); setEditScopeOpen(true); }}
                      title={!isOnline ? tFlow.editScope.offlineHint : undefined}
                      className={cn(
                        OS_ACTION_CHIP_CLASS,
                        'disabled:pointer-events-none disabled:opacity-50',
                        desktopActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                      )}
                    >
                      <span className={OS_ACTION_CHIP_ICON_CLASS}>
                        <Pencil className="h-4 w-4" />
                      </span>
                      <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.editScope.menuItem}</span>
                    </button>
                  )}
                  {showConsumeStockAction && (
                    <button
                      type="button"
                      onClick={() => { closeDesktopActions(); setConsumeStockOpen(true); }}
                      className={cn(
                        OS_ACTION_CHIP_CLASS,
                        desktopActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                      )}
                    >
                      <span className={OS_ACTION_CHIP_ICON_CLASS}>
                        <Package className="h-4 w-4" />
                      </span>
                      <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tStock.menuItem}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { closeDesktopActions(); handlePauseOS(); }}
                    className={cn(
                      OS_ACTION_CHIP_CLASS,
                      desktopActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                    )}
                  >
                    <span className={OS_ACTION_CHIP_ICON_CLASS}>
                      <Pause className="h-4 w-4" />
                    </span>
                    <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.btnPauseOS}</span>
                  </button>
                  {canShareCurrentOrder && (
                    <button
                      type="button"
                      onClick={() => { closeDesktopActions(); handleCopyTrackingLink(); }}
                      className={cn(
                        OS_ACTION_CHIP_CLASS,
                        desktopActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                      )}
                    >
                      <span className={OS_ACTION_CHIP_ICON_CLASS}>
                        <Link2 className="h-4 w-4" />
                      </span>
                      <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.btnCopyClientLink}</span>
                    </button>
                  )}
                </div>
              </>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => (desktopActionsOpen ? closeDesktopActions() : setDesktopActionsOpen(true))}
              aria-label={tFlow.ariaMoreActions}
              aria-expanded={desktopActionsOpen}
              className={cn(
                'relative z-50 shrink-0 transition-colors [&_svg]:size-6',
                desktopActionsOpen && 'bg-foreground text-background hover:bg-foreground/90',
              )}
            >
              <Menu className="h-6 w-6" />
            </Button>
          </div>
        </OsActionFooter>
      )}

      {/* Rodapé fixo MOBILE (faixa preta, estilo do header) — só na execução
          (em andamento) ou pausada. Ação primária + menu de 3 pontinhos com as
          demais. Reusa os handlers existentes (idempotentes). Some no desktop
          (lg:hidden) e nunca no relatório/modo cliente (este return é só o
          caminho autenticado/execução). */}
      {/* Degradê decorativo no chão da tela (MOBILE): escurece o conteúdo atrás
          do rodapé fixo e do FAB pra dar profundidade. Preto 100% no chão,
          some um respiro acima do rodapé. Atrás do rodapé (z-30) e do FAB,
          acima do conteúdo. pointer-events-none. */}
      {(isCheckedIn || isPaused) && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[25] h-36 bg-gradient-to-t from-black/70 via-black/25 to-transparent lg:hidden"
        />
      )}

      {/* Action-sheet de "mais ações" — renderizado FORA do rodapé (que tem
          `overflow-hidden` + `rounded-t-2xl` pra cara de drawer). Antes ele vivia
          DENTRO do rodapé como `absolute bottom-full`: o `overflow-hidden` do
          rodapé recortava tudo que sobe além da barra → menu "vazio" (itens
          clipados, invisíveis). Sendo `fixed` e irmão do rodapé, escapa do clip.
          NÃO usa Radix de propósito: o scroll-lock do react-remove-scroll tirava
          o anchor do cabeçalho sticky do equipamento (perdia o stuck). */}
      {(isCheckedIn || isPaused) && mobileActionsOpen && (
        <>
          <button
            type="button"
            aria-label={tFlow.ariaCloseMenu}
            onClick={closeMobileActions}
            onAnimationEnd={() => { if (mobileActionsClosing) finishCloseMobileActions(); }}
            className={cn(
              'fixed inset-0 z-40 lg:hidden bg-black/40 backdrop-blur-sm',
              mobileActionsClosing ? 'animate-out fade-out' : 'animate-in fade-in',
            )}
          />
          <div
            className="fixed right-3 z-50 lg:hidden flex flex-col gap-2.5 items-end"
            style={{ bottom: 'calc(env(safe-area-inset-bottom) + 4.5rem)' }}
          >
            {fieldBudget.data && <button type="button" className={OS_ACTION_CHIP_CLASS} onClick={() => { closeMobileActions(); setBudgetEditorOpen(true); }}>
              <span className={OS_ACTION_CHIP_ICON_CLASS}><Pencil className="h-4 w-4" /></span><span className={OS_ACTION_CHIP_LABEL_CLASS}>Serviços e valores{fieldBudget.draft ? ' • pendente' : ''}</span>
            </button>}
            {showEditScopeAction && (
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => { closeMobileActions(); setEditScopeOpen(true); }}
                className={cn(
                  OS_ACTION_CHIP_CLASS,
                  'disabled:pointer-events-none disabled:opacity-50',
                  mobileActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                )}
              >
                <span className={OS_ACTION_CHIP_ICON_CLASS}>
                  <Pencil className="h-4 w-4" />
                </span>
                <span className={OS_ACTION_CHIP_LABEL_CLASS}>
                  {!isOnline ? tFlow.editScope.offlineHint : tFlow.editScope.menuItem}
                </span>
              </button>
            )}
            {showConsumeStockAction && (
              <button
                type="button"
                onClick={() => { closeMobileActions(); setConsumeStockOpen(true); }}
                className={cn(
                  OS_ACTION_CHIP_CLASS,
                  mobileActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                )}
              >
                <span className={OS_ACTION_CHIP_ICON_CLASS}>
                  <Package className="h-4 w-4" />
                </span>
                <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tStock.menuItem}</span>
              </button>
            )}
            {!isPaused ? (
              <button
                type="button"
                onClick={() => { closeMobileActions(); handlePauseOS(); }}
                className={cn(
                  OS_ACTION_CHIP_CLASS,
                  mobileActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                )}
              >
                <span className={OS_ACTION_CHIP_ICON_CLASS}>
                  <Pause className="h-4 w-4" />
                </span>
                <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.btnPauseOS}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { closeMobileActions(); handleFinishOS(); }}
                disabled={finishing || hasPendingFormSaves}
                className={cn(
                  OS_ACTION_CHIP_CLASS,
                  'disabled:opacity-60',
                  mobileActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                )}
              >
                <span className={OS_ACTION_CHIP_ICON_CLASS}>
                  <BadgeCheck className="h-4 w-4" />
                </span>
                <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.btnFinalizeOS}</span>
              </button>
            )}
            {canShareCurrentOrder && (
              <button
                type="button"
                onClick={() => { closeMobileActions(); handleCopyTrackingLink(); }}
                className={cn(
                  OS_ACTION_CHIP_CLASS,
                  mobileActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
                )}
              >
                <span className={OS_ACTION_CHIP_ICON_CLASS}>
                  <Link2 className="h-4 w-4" />
                </span>
                <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.btnCopyOsLink}</span>
              </button>
            )}
            {/* Sair do preenchimento — sempre disponível (equivale ao "Voltar"
                do header). Garante que o menu nunca fique sem ação útil. */}
            <button
              type="button"
              onClick={() => { closeMobileActions(); navigate(-1); }}
              className={cn(
                OS_ACTION_CHIP_CLASS,
                mobileActionsClosing ? 'animate-out fade-out slide-out-to-bottom-2' : 'animate-in fade-in slide-in-from-bottom-2',
              )}
            >
              <span className={OS_ACTION_CHIP_ICON_CLASS}>
                <LogOut className="h-4 w-4" />
              </span>
              <span className={OS_ACTION_CHIP_LABEL_CLASS}>{tFlow.btnExitFill}</span>
            </button>
          </div>
        </>
      )}

      {(isCheckedIn || isPaused) && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 lg:hidden text-white border-t border-white/10 shadow-[0_-4px_16px_rgba(0,0,0,0.25)] overflow-hidden rounded-t-2xl"
          style={{ background: 'linear-gradient(135deg, #0a0a0a 0%, #27272a 100%)', paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {/* Rodapé sticky no degradê preto→cinza escuro (mesmo do relatório),
              NÃO na cor de white-label. Botões de ação (verde/laranja) por cima.
              Bordas SUPERIORES arredondadas (rounded-t-2xl) → cara de drawer,
              espelhando o header (bordas inferiores arredondadas). */}
          <div className="relative flex items-center gap-2 px-3 py-2.5">
            {isPaused ? (
              <Button
                className={cn('flex-1', OS_NEUTRAL_PRIMARY_BUTTON_CLASS)}
                size="lg"
                onClick={handleResumeOS}
              >
                <Play className="h-4 w-4 mr-2" />
                {tFlow.btnResumeOS}
              </Button>
            ) : (
              <>
                {/* Ação primária: ocupa mais espaço (flex-[2]), size lg e texto
                    mais negrito (font-bold). */}
                <Button
                  className="flex-[2] gap-1.5 bg-success hover:bg-success/90 text-success-foreground font-bold"
                  size="lg"
                  onClick={handleFinishOS}
                  disabled={finishing || hasPendingFormSaves}
                >
                  <BadgeCheck className="h-4 w-4" />
                  {finishing ? tFlow.btnFinishing : tFlow.btnFinishOS}
                </Button>
                {/* Ação secundária: laranja saturado com texto branco, MESMA
                    altura do primário (size lg). Largura de conteúdo (flex-none)
                    com ícone de parcial, pra dar destaque ao "Finalizar OS".
                    Compacto: padding horizontal apertado e gap mínimo ícone↔texto. */}
                <Button
                  className="flex-none gap-1 px-2.5 bg-orange-600 text-white hover:bg-orange-700"
                  size="lg"
                  onClick={() => setPartialConfirmOpen(true)}
                  disabled={finishingPartial || hasPendingFormSaves}
                >
                  <Pause className="h-4 w-4" />
                  {tFlow.btnPartialFinish}
                </Button>
              </>
            )}
            {/* Gatilho do menu de mais-ações (hambúrguer). O action-sheet em si é
                renderizado FORA deste rodapé (acima), pra não ser clipado pelo
                `overflow-hidden` do drawer. */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => (mobileActionsOpen ? closeMobileActions() : setMobileActionsOpen(true))}
              aria-label={tFlow.ariaMoreActions}
              aria-expanded={mobileActionsOpen}
              className={cn(
                'relative z-50 shrink-0 h-11 w-11 transition-colors [&_svg]:size-6',
                mobileActionsOpen
                  ? 'bg-white text-black hover:bg-white/90'
                  : 'text-white hover:bg-white/10',
              )}
            >
              <Menu className="h-6 w-6" />
            </Button>
          </div>
        </div>
      )}

      {/* Editar OS em campo — gestão de equipamentos/checklists da OS avulsa.
          Só monta quando há id resolvido e a ação está liberada (permissão +
          não-PMOC). O guard offline vive no botão que abre. Ao salvar, recarrega
          equipamentos e respostas pra refletir o novo escopo nos accordions. */}
      {showEditScopeAction && resolvedOsId && (
        <EditOsScopeDrawer
          open={editScopeOpen}
          onOpenChange={setEditScopeOpen}
          serviceOrderId={resolvedOsId}
          customerId={(serviceOrder as any)?.customer_id ?? serviceOrder?.customer?.id ?? ''}
          customer={
            serviceOrder?.customer
              ? { id: serviceOrder.customer.id, name: serviceOrder.customer.name }
              : null
          }
          seedItems={editScopeSeedItems}
          answeredKeys={editScopeAnsweredKeys}
          schedule={{
            scheduled_date: serviceOrder?.scheduled_date,
            scheduled_time: serviceOrder?.scheduled_time,
            duration_minutes: serviceOrder?.duration_minutes,
            schedule_plan: serviceOrder?.schedule_plan,
            technician_id: serviceOrder?.technician_id,
            team_id: serviceOrder?.team_id,
          }}
          canEditSchedule={canEditScheduleInOs}
          allowScheduleConflicts={allowScheduleConflicts}
          onSaved={async () => {
            await Promise.all([
              fetchServiceOrder(),
              fetchEquipmentItems(),
              fetchFormResponses(),
            ]);
          }}
        />
      )}

      {/* Equipment photo preview */}
      <ImagePreviewModal
        src={previewPhoto || ''}
        alt="Equipamento"
        open={!!previewPhoto}
        onClose={() => { setPreviewPhoto(null); setGalleryImages([]); }}
        images={galleryImages.length > 1 ? galleryImages : undefined}
        currentIndex={galleryIndex}
        onNavigate={(i) => { setGalleryIndex(i); setPreviewPhoto(galleryImages[i]); }}
      />

      <OsFieldBudgetEditor open={budgetEditorOpen} onOpenChange={setBudgetEditorOpen} budget={fieldBudget} />

      {/* Modal: OS PMOC com itens do checklist sem resposta ao finalizar.
          Mobile vira drawer de baixo (ResponsiveModal). Voltar = não finaliza;
          marcar restantes como Conforme = bulk update + conclui. */}
      <ResponsiveModal
        open={checklistGapOpen}
        onOpenChange={(o) => { if (!markingChecklist) setChecklistGapOpen(o); }}
        title={tFlow.modalChecklistTitle}
        footer={
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              className="w-full sm:flex-1"
              disabled={markingChecklist}
              onClick={() => setChecklistGapOpen(false)}
            >
              {tFlow.modalChecklistBtnBack}
            </Button>
            <Button
              className="w-full sm:flex-1 bg-success hover:bg-success/90 text-success-foreground"
              disabled={markingChecklist}
              onClick={handleMarkRestAndFinish}
            >
              {markingChecklist
                ? tFlow.modalChecklistBtnCompleting
                : tFlow.modalChecklistBtnMark.replace('{n}', String(pendingChecklistCount))}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-1">
          <p className="text-sm text-foreground">
            {tFlow.modalChecklistBody
              .replace('{n}', String(pendingChecklistCount))
              .replace('{plural}', pendingChecklistCount > 1 ? 's' : '')
              .replace('{nLabel}', pendingChecklistCount > 1
                ? tFlow.modalChecklistNLabelPlural.replace('{n}', String(pendingChecklistCount))
                : tFlow.modalChecklistNLabelSingular)}
          </p>
          <p className="text-xs text-muted-foreground">
            {tFlow.modalChecklistDisclaimer}
          </p>
        </div>
      </ResponsiveModal>

      {/* Modal: confirmação de finalização PARCIAL. Mobile vira drawer de baixo
          (ResponsiveModal). A OS fica marcada como "Parcialmente Concluída" e
          aparece nas OS pausadas até ser concluída de verdade. */}
      <ResponsiveModal
        open={partialConfirmOpen}
        onOpenChange={(o) => { if (!finishingPartial) setPartialConfirmOpen(o); }}
        title={tFlow.modalPartialTitle}
        footer={
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              className="w-full sm:flex-1"
              disabled={finishingPartial || hasPendingFormSaves}
              onClick={() => setPartialConfirmOpen(false)}
            >
              {tFlow.modalPartialBtnCancel}
            </Button>
            <Button
              className="w-full sm:flex-1 bg-orange-600 hover:bg-orange-700 text-white"
              disabled={finishingPartial || hasPendingFormSaves}
              onClick={handleFinishPartially}
            >
              {finishingPartial ? tFlow.modalPartialBtnConfirming : tFlow.modalPartialBtnConfirm}
            </Button>
          </div>
        }
      >
        <div className="space-y-2 py-1">
          <p className="text-sm text-foreground">
            {tFlow.modalPartialBody}
          </p>
          <p className="text-xs text-muted-foreground">
            {tFlow.modalPartialNote}
          </p>
        </div>
      </ResponsiveModal>

      {/* Modal: confirmação de finalização quando TUDO está OK (sem pendência de
          checklist). Evita miss-click no botão verde. Só ao confirmar → conclui
          de verdade (proceedFinishOS). Mobile vira drawer de baixo. */}
      <ResponsiveModal
        open={finishConfirmOpen}
        onOpenChange={(o) => { if (!finishing) setFinishConfirmOpen(o); }}
        title={tFlow.modalFinishTitle}
        footer={
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              className="w-full sm:flex-1"
              disabled={finishing || hasPendingFormSaves}
              onClick={() => setFinishConfirmOpen(false)}
            >
              {tFlow.modalFinishBtnCancel}
            </Button>
            <Button
              className="w-full sm:flex-1 bg-success hover:bg-success/90 text-success-foreground"
              disabled={finishing || hasPendingFormSaves}
              onClick={handleConfirmFinish}
            >
              {finishing ? tFlow.modalFinishBtnConfirming : tFlow.modalFinishBtnConfirm}
            </Button>
          </div>
        }
      >
        <div className="py-1">
          <p className="text-sm text-foreground">
            {tFlow.modalFinishBody}
          </p>
        </div>
      </ResponsiveModal>

      {/* Consumo de estoque dentro da OS (v1.22.0). Dialog de lançamento (aberto
          pelo item "Consumir do estoque" do menu ⋮, nos dois rodapés) e resumo
          editável de finalização (aberto por finishWithConsumptionGate quando há
          ao menos 1 linha lançada e o toggle da empresa está ligado). Só montam
          com id resolvido — mesmo padrão do EditOsScopeDrawer acima. */}
      {resolvedOsId && (
        <>
          <OsConsumeStockDialog
            open={consumeStockOpen}
            onOpenChange={setConsumeStockOpen}
            serviceOrderId={resolvedOsId}
            customerId={serviceOrder?.customer_id ?? null}
          />
          <OsConsumptionSummaryDialog
            open={consumptionSummaryOpen}
            onOpenChange={setConsumptionSummaryOpen}
            serviceOrderId={resolvedOsId}
            customerId={serviceOrder?.customer_id ?? null}
            onConfirm={handleConfirmConsumptionAndFinish}
            isConfirming={finishing || confirmingConsumption}
          />
        </>
      )}

      {/* FAB EXCLUSIVO da Área do Técnico™ (canto inferior esquerdo, ícone de
          ferramenta — não 3 pontinhos). Função única → toque abre direto. Fica
          MAIS ACIMA quando o rodapé fixo mobile (faixa preta) aparece, pra não
          sobrepor. Só renderiza quando há ferramentas (segmento refrigeração) e
          fica oculto enquanto o overlay da Área do Técnico está aberto. */}
      {showTools && !toolsOpen && (
        <SpeedDialFAB
          actions={speedDialActions}
          side="left"
          // Mobile: left-4 (do sideClass do componente). Desktop: alinhado à
          // borda esquerda da área de conteúdo centralizada (container
          // max-w-screen-2xl = 1536px, padding lg:px-8 = 2rem) — cai sobre a
          // coluna do sidebar do grid, não solto no canto do viewport.
          className="lg:left-[max(1rem,calc((100vw-min(100vw,1536px))/2+2rem))]"
          // Fundo do botão = DarkVeil tingido na cor do segmento da empresa.
          // Para refrigeração (#06b6d4) fica azul-ciano; outros segmentos
          // recebem a cor canônica de companySegments.ts.
          mainBackgroundNode={<DarkVeilBackground accentColor={segColor} speed={1.2} forceWebGL />}
          // Ícone da Área do Técnico, centralizado por cima do veil.
          mainIcon={AreaTecnicoIcon}
          // Glow atrás do botão na cor do segmento (não mais verde fixo).
          glowColor={segColor}
          ariaLabel="Área do Técnico™"
          directWhenSingle
          // Rebaixa o FAB pra trás do backdrop quando o menu hambúrguer do rodapé
          // (mobile ou desktop) abre → fica borrado/escuro junto da tela.
          dimmed={mobileActionsOpen || desktopActionsOpen}
          bottomOffsetPx={isCheckedIn || isPaused ? 56 : 0}
        />
      )}

      {/* Overlay fullscreen: mesmo componente da tela da Área do Técnico™.
          A OS continua montada por baixo (toolsOpen é estado local), então o
          técnico volta exatamente onde estava. A navegação interna virou estado
          (abas), então não precisa mais de router dedicado. */}
      {toolsOpen && (
        // z-50 (não z-[60]): os dropdowns das ferramentas (Select/Popover) são
        // portados pro <body> no z-50 padrão. Com o overlay em z-[60] eles
        // abriam ATRÁS dele (overlay opaco) e sumiam. Igualando em z-50, os
        // portais — que vêm depois no DOM (body > #root) — pintam por cima,
        // mesmo arranjo de Dialog+Select já usado no app. Mobile-first, sem
        // regressão no modo rota.
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          {/* Conteúdo das ferramentas. Padding inferior reserva espaço pro rodapé
              sticky "Voltar para OS" (b-0) não tampar o último item ao rolar. */}
          <div
            className="flex-1 overflow-auto p-5 pb-24 sm:p-6 sm:pb-28"
            style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))' }}
          >
            <TechnicianArea embedded />
          </div>
          {/* Rodapé sticky vermelho saturado (régua: ação saturada + texto/ícone
              brancos). Largura cheia + safe-area inferior. */}
          <div
            className="shrink-0 border-t border-border bg-background px-3 py-2.5"
            style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
          >
            <Button
              size="lg"
              onClick={() => setToolsOpen(false)}
              className="w-full gap-2 bg-destructive text-white hover:bg-destructive/90"
            >
              <ArrowLeft className="h-4 w-4" />
              {tFlow.btnReturnToOS}
            </Button>
          </div>
        </div>
      )}

      {/* Mesmo elemento do ramo RELATÓRIO. Cobre a janela entre o fim do
          proceedFinishOS e o re-render que troca a tela. */}
      {revenuePromptEl}
    </div>
    </RemoteSignatureShareCtx.Provider>
  );
}

// TechnicianOSInner aplica o PublicAppLocaleProvider em volta dos returns de
// modo público (OS não encontrada / acompanhamento / relatório compartilhado),
// passando o publicLocale capturado do payload da empresa. No modo autenticado
// o AppLocaleProvider do app já existe na árvore — sem interferência.
export default TechnicianOSInner;
