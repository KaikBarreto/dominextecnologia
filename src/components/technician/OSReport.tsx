import { useOsCommercialDocument } from '@/hooks/useOsCommercial';
import { OsCommercialSummary } from './OsCommercialSummary';
import { useOsBillingAction } from '@/hooks/useOsBillingAction';
import { OsBillingDialog } from '@/components/service-orders/OsBillingDialog';
import { OsReceiptDialog } from '@/components/service-orders/OsReceiptDialog';
import { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, User, Wrench, Clock, MapPin, Camera, FileSignature, Check, X, Minus, PenTool, Link2, Link as LinkIcon, Star, Menu, AlertTriangle, Video, Files, Receipt, CreditCard } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ImagePreviewModal } from '@/components/ui/ImagePreviewModal';
import { formatSignatureStamp } from '@/lib/signatureStamp';
import { cn } from '@/lib/utils';
import { useOsRemoteSignatures } from '@/hooks/useOsRemoteSignatures';
import {
  findRemoteSignatureRequest,
  isSignedRemotely,
  type RemoteSignatureRequest,
  type RemoteSignatureSlot,
} from '@/lib/remoteSignature';
import { RemoteSignatureLinkControl, SignatureOrigin } from '@/components/technician/RemoteSignatureLinkControl';
import { useRemoteSignatureShare } from '@/components/technician/remoteSignatureContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { supabaseAnon } from '@/integrations/supabase/anonClient';
import type { ServiceOrder, FormQuestion } from '@/types/database';
import { osTypeLabels, getOsTypeLabel } from '@/types/database';
import { format } from 'date-fns';
import { buildServiceOrderShareLink } from '@/utils/shareLinks';
import { ReportHeader, DEFAULT_HEADER_CONFIG, REPORT_HEADER_DARK_GRADIENT } from './ReportHeader';
import type { ReportHeaderConfig } from './ReportHeader';
import { ReportPmocChecklist, pmocGroupKeysFor } from './ReportPmocChecklist';
import { ReportPhotoGrid } from './ReportPhotoGrid';
import { PdfModeProvider } from './pdfMode';
import { computeVisibleQuestionIds } from '@/components/contracts/visitQuestionVisibility';
import { ContractInfoCard } from './ContractInfoCard';
import type { ReportChecklistItem } from './ReportChecklist';
import { OsActionFooter } from './OsDesktopShell';
import { OsVideoPlayer } from './OsVideoPlayer';
import { getReportResponseContent } from './osReportResponse';
import dominexLogoWhite from '@/assets/logo-white-horizontal.png';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatDateTime } from '@/lib/format';
import { formatOSNumberDigits } from '@/lib/osNumber';
import { canShareServiceOrder } from '@/lib/serviceOrderAccess';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { buildServiceReportPdfFilename, canGenerateOsPmocDocuments } from '@/lib/osPmocDocuments';
import { OsPmocDocumentsDialog } from '@/components/service-orders/OsPmocDocumentsDialog';
import { resolveOsReportExecutionTimeline } from './osReportExecution';

interface OSPhoto {
  id: string;
  photo_url: string;
  photo_type: string;
  description: string | null;
}

interface FormResponseData {
  id: string;
  question_id: string;
  response_value: string | null;
  response_photo_url: string | null;
  /** URL única do clipe de vídeo respondido (question_type = 'video'). */
  response_video_url?: string | null;
  /** Equipamento ao qual a resposta pertence (casa com o grupo de equipamento). */
  equipment_id?: string | null;
  /** Nome real do checklist (template) — usado pra rotular o sub-bloco. */
  template_name?: string | null;
  /** Momento em que a resposta foi gravada — carimbo legal de assinaturas. */
  responded_at?: string | null;
  question: FormQuestion;
}

interface CompanyData {
  name: string;
  document?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip_code?: string | null;
  logo_url?: string | null;
}

interface EquipmentItem {
  equipment_id: string;
  form_template_id: string | null;
  /**
   * Nome do AMBIENTE do equipamento neste contrato (contract_environments.
   * identificacao), ex.: "1º ANDAR - SALA DO AUGUSTO". null = sem ambiente.
   * Modo anônimo: vem pronto no payload de get_public_os. Modo autenticado:
   * resolvido por query auxiliar em contract_items (mesclado em fetchEquipmentItems).
   */
  environment_name?: string | null;
  equipment: { id: string; name: string; brand: string | null; model: string | null; location: string | null; photo_url: string | null; category: { id: string; name: string; color: string } | null } | null;
  form_template: { id: string; name: string } | null;
}

interface OSReportProps {
  serviceOrder: ServiceOrder & { customer: any; equipment: any; form_template?: any };
  photos: OSPhoto[];
  forceReadOnly?: boolean;
  /**
   * Quando true (layout desktop da tela de OS), além dos botões inline (que
   * passam a `lg:hidden`), renderiza um rodapé de ações FIXO no desktop com os
   * MESMOS handlers (Baixar PDF / Imprimir / Copiar link). Mobile inalterado.
   */
  desktopActionFooter?: boolean;
  /**
   * RELATÓRIO PARCIAL (link público de OS PAUSADA). Quando true:
   * - exibe SÓ os equipamentos/checklists cuja chave está em `visibleEquipmentKeys`
   *   (os 100% preenchidos — cálculo de completude vive em TechnicianOS);
   * - NÃO mostra data de conclusão (check-out), já que a OS não foi concluída.
   * Chave = equipment_id; respostas/itens sem equipamento usam a chave especial
   * `__geral__` (mesma convenção do cálculo em TechnicianOS).
   */
  partialReport?: boolean;
  visibleEquipmentKeys?: Set<string>;
  /**
   * Itens do checklist de CONFORMIDADE PMOC (service_order_activities), já
   * normalizados em TechnicianOS pros dois modos (técnico autenticado e cliente
   * anônimo). Renderizados como a seção CLARA "Checklists da Visita PMOC" DENTRO
   * do card branco, antes dos checklists personalizados. Vazio/ausente = seção
   * não aparece.
   */
  pmocChecklistItems?: ReportChecklistItem[];
  /**
   * Âncora (scroll target) por grupo de equipamento da seção PMOC. Usada pela
   * sidebar EQUIPAMENTOS do desktop pra rolar até cada equipamento.
   */
  pmocAnchorIdForGroup?: (equipmentName: string | null) => string | undefined;
  /**
   * Registra (uma vez) o opener do accordion PMOC pra a página: a sidebar
   * desktop chama `open(groupKey)` ao navegar pra um equipamento, abrindo o
   * accordion dele. groupKey = equipmentName ?? '__geral__' (mesma chave da
   * sidebar). Só desktop. O estado do accordion vive AQUI pra a impressão/PDF
   * poderem forçar tudo aberto sem depender da página.
   */
  registerPmocOpener?: (open: (groupKey: string) => void) => void;
  /**
   * Offset (px) do header fixo da tela de OS. Quando definido, o cabeçalho de
   * cada equipamento do checklist PMOC vira `sticky` e gruda logo ABAIXO do
   * header laranja "OS #..." ao rolar (espelha o `VisitChecklistPanel` da
   * execução). Sem valor = sem sticky (comportamento antigo).
   */
  stickyTopPx?: number;
  /**
   * OS de contrato PMOC. Quando true, o card CONTRATO (dentro do documento)
   * acrescenta a nota "Conforme Lei Federal 13.589/2018" abaixo do nome do
   * contrato. Vem de `showPmocSeal` da página (funciona nos dois modos: técnico
   * autenticado via `useIsPmocOrder` e cliente anônimo via payload público).
   * Substitui o antigo banner azul do topo (fora do documento), centralizando a
   * info de conformidade num único card — que agora também entra no PDF.
   */
  isPmoc?: boolean;
}

const GENERAL_KEY = '__geral__';

// Helper to safely extract joined object (Supabase may return array for some joins)
const unwrapJoin = (val: any) => Array.isArray(val) ? val[0] || null : val;

export function OSReport({ serviceOrder: rawServiceOrder, photos, forceReadOnly = false, desktopActionFooter = false, partialReport = false, visibleEquipmentKeys, pmocChecklistItems, pmocAnchorIdForGroup, registerPmocOpener, stickyTopPx, isPmoc = false }: OSReportProps) {
  // No modo cliente, usar cliente anônimo para que a RLS avalie como `anon`
  // (e nao como o usuario logado de outra empresa).
  const db = forceReadOnly ? supabaseAnon : supabase;
  const { locale, timezone } = useAppLocaleContext();
  const tR = MESSAGES[locale].app.os.osDocumentReport;
  // Apply snapshot fallback for deleted entities
  const snapshot = (rawServiceOrder as any).snapshot_data;
  const serviceOrder = {
    ...rawServiceOrder,
    customer: rawServiceOrder.customer || snapshot?.customer || null,
    equipment: rawServiceOrder.equipment || snapshot?.equipment || null,
    form_template: rawServiceOrder.form_template || snapshot?.form_template || null,
    service_type: (rawServiceOrder as any).service_type || snapshot?.service_type || null,
  };

  // Assinatura estável do conjunto de chaves visíveis (modo parcial) pra usar
  // como dependência de efeito sem disparar refetch a cada render (Set é nova
  // referência sempre). Ordenado pra ser determinístico.
  const visibleKeysSig = visibleEquipmentKeys ? Array.from(visibleEquipmentKeys).sort().join(',') : '';

  const reportRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);
  const [pmocDocumentsOpen, setPmocDocumentsOpen] = useState(false);
  const [company, setCompany] = useState<CompanyData | null>(null);
  const [formResponses, setFormResponses] = useState<FormResponseData[]>([]);
  const [ratingData, setRatingData] = useState<any>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [equipmentItems, setEquipmentItems] = useState<EquipmentItem[]>([]);
  const [contractInfo, setContractInfo] = useState<{ name: string; id: string } | null>(null);
  // Filtro de visibilidade por visita (mesma régua do app do técnico e da espiada):
  // datas reais de TODAS as visitas do contrato + âncora "1ª OS" POR EQUIPAMENTO.
  // Só populado no modo AUTENTICADO (onde temos acesso a contract_items/visitas);
  // no modo público anon ficam vazios → o helper mostra tudo (idêntico ao histórico,
  // "respondida sempre aparece"). Chave de excludedByEquipment = equipment_id.
  const [contractVisitDates, setContractVisitDates] = useState<string[]>([]);
  const [excludedByEquipment, setExcludedByEquipment] = useState<Map<string, Set<string>>>(new Map());
  const [headerConfig, setHeaderConfig] = useState<ReportHeaderConfig>(DEFAULT_HEADER_CONFIG);
  const [isWhiteLabel, setIsWhiteLabel] = useState(false);
  const [technicianInfo, setTechnicianInfo] = useState<{ full_name: string; photo_url: string | null } | null>(null);
  // Autor REAL de cada evento (check-in/check-out), independentes entre si —
  // em OS de equipe quem faz check-in pode não ser quem faz check-out.
  const [checkInTechnicianInfo, setCheckInTechnicianInfo] = useState<{ full_name: string; photo_url: string | null } | null>(null);
  const [checkOutTechnicianInfo, setCheckOutTechnicianInfo] = useState<{ full_name: string; photo_url: string | null } | null>(null);
  // Single-open UNIFICADO no relatório: uma só chave aberta cruzando os DOIS
  // accordions (checklist PMOC + checklists personalizados). As chaves são
  // únicas entre os grupos: PMOC usa `equipmentName ?? '__geral__'`,
  // personalizados usam `checklist-${gi}`. Abrir qualquer um fecha o anterior.
  // `null` = tudo fechado. Espelha o `openExecKey` da execução (TechnicianOS).
  const [openReportKey, setOpenReportKey] = useState<string | null>(null);
  // PDF/Imprimir: quando true, os DOIS accordions abrem TODAS as suas chaves
  // direto (ignora o single-open), pra a saída sair completa. Restaurado depois.
  const [forcedAllOpen, setForcedAllOpen] = useState(false);
  // Restore do force-open do PDF/Imprimir (guarda a única chave aberta).
  const printRestoreRef = useRef<string | null>(null);
  const printRestoreSetRef = useRef<boolean>(false);
  const { toast } = useToast();
  const commercial = useOsCommercialDocument(serviceOrder.id, forceReadOnly);
  const billing = useOsBillingAction();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const handleReceipt = () => setReceiptOpen(true);
  const onRevenueCreated = async () => { await commercial.refetch(); };
  const commercialButtons = <>
    {commercial.data?.receipt && <Button variant="outline" onClick={() => void handleReceipt()} ><Receipt className="mr-2 h-4 w-4" />Baixar recibo</Button>}
    {!forceReadOnly && billing.canBill && <Button variant="outline" onClick={() => void billing.open(serviceOrder)}><CreditCard className="mr-2 h-4 w-4" />Faturar OS</Button>}
  </>;

  const { settings: companySettings } = useCompanySettings();
  const canGeneratePmocDocs = !forceReadOnly && canGenerateOsPmocDocuments(
    serviceOrder,
    companySettings?.segments,
    companySettings?.segment,
  );

  // Chaves de grupo do checklist PMOC (equipmentName ?? '__geral__'), mesma
  // convenção da sidebar. Foto do equipamento por nome — vem de equipmentItems
  // (carregado nos DOIS modos: autenticado via service_order_equipment, anônimo
  // via payload.equipment_items, ambos com photo_url). Sem foto → ícone Wrench.
  // Deriva as chaves de grupo PMOC da MESMA fonte/ordem que o
  // `ReportPmocChecklist` usa pra renderizar (groupItems: ordena por sort_order e
  // empurra "Geral" pro fim). Assim `pmocGroupKeys[0]` é IDÊNTICO ao `value` do
  // primeiro `AccordionItem` renderizado — sem isso o default (single-open) não
  // casava com o item renderizado e nada abria. Continua sendo só o conjunto de
  // chaves (PMOC abre/fecha pelo `value`), mas agora na ordem real de render.
  const pmocGroupKeys = pmocGroupKeysFor(pmocChecklistItems ?? []);
  const pmocPhotoByName = (() => {
    const map = new Map<string, string | null>();
    for (const it of equipmentItems) {
      const name = it.equipment?.name;
      if (name && !map.has(name)) map.set(name, it.equipment?.photo_url ?? null);
    }
    return map;
  })();
  const pmocPhotoUrlForGroup = (equipmentName: string | null): string | null =>
    equipmentName ? pmocPhotoByName.get(equipmentName) ?? null : null;

  // Ambiente do equipamento por NOME (groupKey = equipment_name). Vem de
  // equipmentItems nos DOIS modos (anônimo: payload.equipment_items já traz
  // environment_name; autenticado: resolvido em fetchEquipmentItems). Mostrado no
  // cabeçalho do grupo do checklist ao lado do nome do equipamento, em fonte leve.
  const environmentByName = (() => {
    const map = new Map<string, string | null>();
    for (const it of equipmentItems) {
      const name = it.equipment?.name;
      if (name && !map.has(name)) map.set(name, it.environment_name ?? null);
    }
    return map;
  })();
  const environmentForGroup = (equipmentName: string | null): string | null =>
    equipmentName ? environmentByName.get(equipmentName) ?? null : null;

  // Tipo/categoria do equipamento por NOME (groupKey). Vem de equipmentItems nos
  // DOIS modos (category aninhada no equipment). Renderiza o badge saturado no
  // cabeçalho do grupo, igual ao preenchimento. Sem categoria → não mostra badge.
  const categoryByName = (() => {
    const map = new Map<string, { name: string; color: string | null } | null>();
    for (const it of equipmentItems) {
      const name = it.equipment?.name;
      if (name && !map.has(name)) map.set(name, it.equipment?.category ?? null);
    }
    return map;
  })();
  const categoryForGroup = (equipmentName: string | null): { name: string; color: string | null } | null =>
    equipmentName ? categoryByName.get(equipmentName) ?? null : null;

  // Resolve o id de âncora (scroll target) de uma chave de grupo do relatório.
  // Agora TODO grupo (PMOC e/ou personalizado) é um AccordionItem do
  // ReportPmocChecklist, cujo id = `os-report-eq-${encodeURIComponent(key)}`
  // (key = equipment_name ?? '__geral__'). Anchor única pra qualquer grupo.
  const reportAnchorIdForKey = (key: string): string =>
    `os-report-eq-${encodeURIComponent(key)}`;

  // Leva o cabeçalho do checklist recém-aberto pro topo (logo abaixo do header
  // fixo da tela de OS, offset = stickyTopPx) DEPOIS do reflow do single-open
  // (os outros fecham e o layout encolhe). Só desktop tem sticky/sidebar, mas o
  // scroll vale nos dois (no mobile stickyTopPx vem indefinido → offset 0, ainda
  // assim leva o cabeçalho pro topo da viewport). Não rola quando key é null
  // (fechou) — quem chama já filtra isso.
  const scrollReportHeaderToTop = (key: string) => {
    const run = () => {
      const el = document.getElementById(reportAnchorIdForKey(key));
      if (!el) return;
      // Mede DEPOIS da expansão/colapso do single-open: os irmãos animam fechando
      // e o aberto crescendo por ~200ms (Radix Accordion). Medir antes fixa um
      // alvo que ainda vai se mover e a rolagem para na ÚLTIMA pergunta.
      const top = el.getBoundingClientRect().top + window.scrollY - (stickyTopPx ?? 0);
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    };
    // Espera o fim da animação (0.2s) + reflow antes de medir/rolar.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(run, 260);
      });
    });
  };
  // Abertura PELO USUÁRIO (clique no cabeçalho do checklist na lista): seta a
  // chave única (single-open) e, se abriu de fato, rola pro topo. Fechar (null)
  // NÃO rola. NÃO usar no default inicial nem no force-open do PDF/Imprimir.
  const handleReportUserOpen = (key: string | null) => {
    setOpenReportKey(key);
    if (key) scrollReportHeaderToTop(key);
  };

  // Expõe o opener pra a página (sidebar desktop): abre o grupo clicado (single-
  // open, fecha o anterior) E rola até a 1ª pergunta — MESMO caminho do clique no
  // cabeçalho do accordion (handleReportUserOpen → scrollReportHeaderToTop, que
  // mede depois da animação e para o cabeçalho no topo). A sidebar não faz mais
  // o scroll antigo (que competia e podia parar na última pergunta).
  const handleReportUserOpenRef = useRef(handleReportUserOpen);
  handleReportUserOpenRef.current = handleReportUserOpen;
  const registeredOpenerRef = useRef(false);
  useEffect(() => {
    if (registeredOpenerRef.current || !registerPmocOpener) return;
    registeredOpenerRef.current = true;
    registerPmocOpener((groupKey: string) => {
      handleReportUserOpenRef.current(groupKey);
    });
  }, [registerPmocOpener]);

  const beforePhotos = photos.filter(p => p.photo_type === 'antes');
  const duringPhotos = photos.filter(p => p.photo_type === 'durante');
  const afterPhotos = photos.filter(p => p.photo_type === 'depois');

  // Geo do check-in/out: jsonb estendido com endereço conciso opcional
  // (reverse geocode no momento da captura — sem migration).
  const checkInLoc = serviceOrder.check_in_location as { lat: number; lng: number; address?: string } | null;
  const checkOutLoc = serviceOrder.check_out_location as { lat: number; lng: number; address?: string } | null;
  const executionTimeline = resolveOsReportExecutionTimeline(serviceOrder);

  const signatureResponses = formResponses.filter(r => r.question?.question_type === 'signature');
  const otherResponses = formResponses.filter(r => r.question?.question_type !== 'signature');

  // ── Assinatura do cliente por link ─────────────────────────────────────────
  // Selo de origem (à distância × no local), pendentes "link enviado" (também no
  // PDF) e, para o técnico logado, envio do link depois da OS concluída.
  const remoteShare = useRemoteSignatureShare();
  const tRemote = MESSAGES[locale].app.os.remoteSignature;
  const remoteSignatures = useOsRemoteSignatures(serviceOrder.id, { publicMode: forceReadOnly });
  const remoteData = remoteSignatures.data;
  const hasValue = (v: string | null | undefined) => !!v && v.trim().length > 0;
  const signedQuestionKeys = new Set(
    signatureResponses
      .filter((r) => hasValue(r.response_value))
      .map((r) => `${r.question_id}:${r.equipment_id ?? '-'}`),
  );
  const signatureFields = serviceOrder as unknown as {
    client_signature?: string | null;
    client_signature_at?: string | null;
    tech_signature?: string | null;
  };
  const clientSignatureValue: string | null = signatureFields.client_signature || null;
  const isFieldSigned = (field: { target: string; question_id: string | null; equipment_id: string | null }) =>
    field.target === 'client_signature'
      ? hasValue(clientSignatureValue)
      : signedQuestionKeys.has(`${field.question_id}:${field.equipment_id ?? '-'}`);
  // Link enviado e campo ainda vazio (pendente ou expirado).
  const awaitingRemote: RemoteSignatureRequest[] = (remoteData?.requests ?? []).filter(
    (r) => (r.status === 'pending' || r.status === 'expired') && !isFieldSigned(r),
  );
  // Campos vazios sem link (só chegam para o técnico logado da empresa).
  const openSignatureSlots: RemoteSignatureSlot[] = remoteShare && !forceReadOnly && !partialReport
    ? (remoteData?.open_slots ?? []).filter(
        (slot) => !isFieldSigned(slot) && !findRemoteSignatureRequest(remoteData, {
          target: slot.target,
          questionId: slot.question_id,
          equipmentId: slot.equipment_id,
        }),
      )
    : [];
  const remoteRequestForResponse = (response: FormResponseData) => {
    const request = findRemoteSignatureRequest(remoteData, {
      target: 'form_question',
      questionId: response.question_id,
      equipmentId: response.equipment_id ?? null,
    });
    return isSignedRemotely(request, response.responded_at) ? request : null;
  };
  const clientRemoteRequest = (() => {
    const request = findRemoteSignatureRequest(remoteData, { target: 'client_signature' });
    return isSignedRemotely(request, signatureFields.client_signature_at) ? request : null;
  })();
  // Assinatura chegou pelo link com o relatório aberto: recarrega as respostas.
  const signedRemoteQuestionIds = (remoteData?.requests ?? [])
    .filter((r) => r.target === 'form_question' && r.status === 'signed' && !isFieldSigned(r))
    .map((r) => r.id)
    .join(',');
  useEffect(() => {
    if (!signedRemoteQuestionIds) return;
    if (forceReadOnly) void fetchPublicReport();
    else void fetchAllResponses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedRemoteQuestionIds, forceReadOnly]);
  const remoteSlotLabel = (field: { target: string; label: string | null }) =>
    field.target === 'client_signature' ? tRemote.clientSignatureLabel : field.label || tR.signatureFallback;
  const remoteSlotContext = (field: { equipment_id: string | null }) => {
    if (!field.equipment_id) return null;
    const slot = remoteData?.open_slots.find((s) => s.equipment_id === field.equipment_id && s.equipment_name);
    return slot?.equipment_name ?? null;
  };

  const isResponseEmpty = (response: FormResponseData): boolean => {
    if (response.question?.question_type === 'signature') return !response.response_value;
    return getReportResponseContent(response).isEmpty;
  };

  // ── Checklists PERSONALIZADOS por equipamento ────────────────────────────────
  // Agora vivem DENTRO do accordion do equipamento (depois das seções PMOC), em
  // vez de num accordion top-level separado. Estrutura:
  //   groupKey (= equipment_name ?? '__geral__')  →  [{ templateName, responses }]
  // groupKey casa com a chave de grupo do PMOC (groupKeyForName), pra mesclar no
  // mesmo accordion. Respostas sem equipment_id → grupo '__geral__'.

  // Resolve o NOME do equipamento (= groupKey do PMOC) a partir do equipment_id.
  const equipmentNameById = (() => {
    const map = new Map<string, string>();
    for (const it of equipmentItems) {
      if (it.equipment_id && it.equipment?.name && !map.has(it.equipment_id)) {
        map.set(it.equipment_id, it.equipment.name);
      }
    }
    return map;
  })();

  // Nome real do checklist (template) por id de template — fallback pro caso de
  // alguma resposta vir sem `template_name` (ex.: legado). Varre equipamentos +
  // template geral da OS.
  const templateNameById = (() => {
    const map = new Map<string, string>();
    for (const it of equipmentItems) {
      if (it.form_template?.id && it.form_template?.name) map.set(it.form_template.id, it.form_template.name);
    }
    const osTpl = (serviceOrder.form_template as { id?: string; name?: string } | null) || null;
    if (osTpl?.id && osTpl?.name) map.set(osTpl.id, osTpl.name);
    return map;
  })();

  // Nome do checklist pra uma resposta: prioriza `template_name` (vem pronto nos
  // dois modos), depois o mapa por template_id, por fim 'Checklist'.
  const checklistNameFor = (r: FormResponseData): string =>
    r.template_name
    || (r.question?.template_id ? templateNameById.get(r.question.template_id) : undefined)
    || 'Checklist';

  // Visibilidade por visita (MESMA regra da espiada/técnico) para o checklist
  // PERSONALIZADO de contrato: uma resposta só entra se a pergunta VENCEU nesta
  // visita (frequência por pergunta + âncora "1ª OS" POR EQUIPAMENTO) OU foi
  // respondida (proteção de histórico — answered nunca some). Conjunto de pares
  // (equipment_id, question_id) visíveis. Sem contrato/visitas (modo público anon,
  // OS avulsa) → vazio aqui e o gate abaixo libera tudo: "na dúvida, mostra".
  const visibleVisitPairs = (() => {
    const contractId = (serviceOrder as any)?.contract_id || null;
    if (!contractId || contractVisitDates.length === 0 || otherResponses.length === 0) {
      return null; // sem filtro → mantém comportamento histórico
    }
    const hasRealContent = (r: FormResponseData) => {
      return !getReportResponseContent(r).isEmpty;
    };
    const scheduledDate = (serviceOrder as any)?.scheduled_date ?? null;
    const byEquipment = new Map<string, FormResponseData[]>();
    for (const r of otherResponses) {
      const key = r.equipment_id ?? '__none__';
      const arr = byEquipment.get(key);
      if (arr) arr.push(r);
      else byEquipment.set(key, [r]);
    }
    const pairs = new Set<string>();
    for (const [key, group] of byEquipment) {
      const answeredQuestionIds = new Set(
        group.filter(hasRealContent).map((r) => r.question_id),
      );
      const seen = new Set<string>();
      const questions = group
        .filter((r) => r.question && !seen.has(r.question_id) && (seen.add(r.question_id), true))
        .map((r) => ({
          id: r.question_id,
          freq_kind: (r.question as any)?.freq_kind ?? null,
          freq_months: (r.question as any)?.freq_months ?? null,
          freq_days: (r.question as any)?.freq_days ?? null,
          freq_visits: (r.question as any)?.freq_visits ?? null,
          start_kind: (r.question as any)?.start_kind ?? null,
          start_visit: (r.question as any)?.start_visit ?? null,
        }));
      const ids = computeVisibleQuestionIds({
        visitDates: contractVisitDates,
        scheduledDate,
        questions,
        answeredQuestionIds,
        excludedQuestionIds: key === '__none__' ? undefined : excludedByEquipment.get(key),
      });
      for (const id of ids) pairs.add(`${key}::${id}`);
    }
    return pairs;
  })();
  const isVisibleInVisit = (r: FormResponseData): boolean =>
    visibleVisitPairs === null ||
    visibleVisitPairs.has(`${r.equipment_id ?? '__none__'}::${r.question_id}`);

  // Map groupKey → sub-blocos { templateName, responses }, só com respostas não
  // vazias, VISÍVEIS nesta visita (regra da espiada/técnico) e excluindo
  // assinaturas (que têm seção própria mais abaixo). Relatório nunca mostra linha
  // em branco (`isResponseEmpty`) — answered (não-vazia) é sempre visível.
  const personalizedByGroup = (() => {
    const groups = new Map<string, Map<string, FormResponseData[]>>();
    for (const r of otherResponses) {
      if (isResponseEmpty(r)) continue;
      if (!isVisibleInVisit(r)) continue;
      const eqId = r.equipment_id ?? null;
      const groupKey = (eqId && equipmentNameById.get(eqId)) || GENERAL_KEY;
      const tplName = checklistNameFor(r);
      if (!groups.has(groupKey)) groups.set(groupKey, new Map());
      const byTpl = groups.get(groupKey)!;
      if (!byTpl.has(tplName)) byTpl.set(tplName, []);
      byTpl.get(tplName)!.push(r);
    }
    // Materializa preservando ordem de inserção (templates na ordem que apareceram).
    const out = new Map<string, { templateName: string; responses: FormResponseData[] }[]>();
    for (const [groupKey, byTpl] of groups.entries()) {
      out.set(groupKey, Array.from(byTpl.entries()).map(([templateName, responses]) => ({ templateName, responses })));
    }
    return out;
  })();



  useEffect(() => {
    if (forceReadOnly) {
      // Modo cliente (anon): UMA RPC SECURITY DEFINER traz tudo desta OS.
      // Substitui as leituras anon diretas que enumeravam todas as OSs.
      fetchPublicReport();
    } else {
      // Modo autenticado: leituras diretas, como antes.
      fetchCompany();
      fetchAllResponses();
      fetchRating();
      fetchEquipmentItems();
      fetchTechnician();
      if ((serviceOrder as any).contract_id) fetchContract((serviceOrder as any).contract_id);
    }
    // visibleKeysSig: assinatura estável do conjunto de chaves visíveis no modo
    // parcial — refaz o fetch/filtragem quando o cálculo de completude chega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceOrder.id, forceReadOnly, partialReport, visibleKeysSig]);

  // Executores em useEffect PRÓPRIO: `check_in_by`/`check_out_by` chegam DEPOIS
  // do primeiro render no fluxo de campo (o técnico bate o check-in e o estado
  // local é atualizado na hora), e o efeito geral acima só reage a
  // `serviceOrder.id` — sem isto o relatório mostraria o nome legado até o
  // reload. Reseta antes de buscar pra não vazar o executor da OS anterior.
  useEffect(() => {
    setCheckInTechnicianInfo(null);
    setCheckOutTechnicianInfo(null);
    if (!forceReadOnly) fetchExecutors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceOrder.id, serviceOrder.check_in_by, serviceOrder.check_out_by, forceReadOnly]);

  // Chaves de grupo UNIFICADAS do relatório: cada equipamento é UM accordion que
  // contém as seções PMOC + a seção "Checklists Personalizados". Começa pelas
  // chaves PMOC (na ordem de render) e acrescenta os grupos que SÓ têm
  // personalizados (sem item PMOC), com '__geral__' sempre por último.
  const reportGroupKeys = (() => {
    const keys: string[] = [...pmocGroupKeys];
    const seen = new Set(keys);
    for (const groupKey of personalizedByGroup.keys()) {
      if (groupKey === GENERAL_KEY) continue;
      if (!seen.has(groupKey)) { seen.add(groupKey); keys.push(groupKey); }
    }
    // '__geral__' (respostas sem equipamento) vai pro fim — só se houver e ainda
    // não estiver na lista (pode já ter vindo do PMOC).
    if (personalizedByGroup.has(GENERAL_KEY) && !seen.has(GENERAL_KEY)) keys.push(GENERAL_KEY);
    return keys;
  })();
  const reportGroupKeysSig = reportGroupKeys.join('|');

  // Default UNIFICADO: abre o PRIMEIRO grupo do relatório. Reaplica quando a
  // composição de grupos muda (nova chave inicial) e nada foi aberto à mão.
  const firstReportKey = reportGroupKeys[0] ?? null;
  const reportInitSigRef = useRef<string | null>(null);
  useEffect(() => {
    if (reportInitSigRef.current === reportGroupKeysSig) return;
    reportInitSigRef.current = reportGroupKeysSig;
    if (firstReportKey) setOpenReportKey(firstReportKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportGroupKeysSig]);

  useEffect(() => {
    const openAllForPrint = () => {
      // Guarda a única chave aberta e força TODOS os accordions (PMOC +
      // personalizados) abertos — a saída impressa sai completa. O flag evita
      // sobrescrever o restore se beforeprint disparar mais de uma vez.
      if (!printRestoreSetRef.current) {
        printRestoreRef.current = openReportKey;
        printRestoreSetRef.current = true;
      }
      setForcedAllOpen(true);
    };

    const restoreAfterPrint = () => {
      if (printRestoreSetRef.current) {
        setForcedAllOpen(false);
        setOpenReportKey(printRestoreRef.current);
        printRestoreRef.current = null;
        printRestoreSetRef.current = false;
      }
    };

    window.addEventListener('beforeprint', openAllForPrint);
    window.addEventListener('afterprint', restoreAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', openAllForPrint);
      window.removeEventListener('afterprint', restoreAfterPrint);
    };
  }, [openReportKey]);

  // Aplica o branding white-label (estado + header config) a partir do registro
  // de company_settings. Reusado pelo modo autenticado e pelo modo público.
  const applyCompanyData = (data: any | null) => {
    setCompany(null);
    setIsWhiteLabel(false);
    setHeaderConfig(DEFAULT_HEADER_CONFIG);
    if (!data) return;
    setCompany(data);
    const d = data as any;
    const wlEnabled = !!d.white_label_enabled;
    setIsWhiteLabel(wlEnabled);
    setHeaderConfig(wlEnabled ? {
      bgColor: d.report_header_bg_color || DEFAULT_HEADER_CONFIG.bgColor,
      textColor: d.report_header_text_color || DEFAULT_HEADER_CONFIG.textColor,
      logoSize: d.report_header_logo_size || DEFAULT_HEADER_CONFIG.logoSize,
      showLogoBg: d.report_header_show_logo_bg ?? DEFAULT_HEADER_CONFIG.showLogoBg,
      logoBgColor: d.report_header_logo_bg_color || DEFAULT_HEADER_CONFIG.logoBgColor,
      statusBarColor: d.report_status_bar_color || DEFAULT_HEADER_CONFIG.statusBarColor,
      logoType: d.report_header_logo_type || DEFAULT_HEADER_CONFIG.logoType,
    } : DEFAULT_HEADER_CONFIG);
  };

  // MODO CLIENTE (anon): toda a leitura do relatório passa por UMA RPC
  // SECURITY DEFINER (`get_public_os`) que recebe só o id e devolve aquela OS.
  const fetchPublicReport = async () => {
    const { data, error } = await supabaseAnon.rpc('get_public_os', { p_os_id: serviceOrder.id });
    if (error || !data) return;
    const payload = data as any;

    // company white-label
    applyCompanyData(payload.company_settings || null);

    // No relatório PARCIAL (OS pausada) só passam os equipamentos/checklists
    // 100% preenchidos — a chave de pertencimento vem pronta de TechnicianOS.
    const keep = (key: string) => !partialReport || (visibleEquipmentKeys?.has(key) ?? false);

    // form_responses + question(form_questions.*) join — mesmo formato do select direto
    const responses = (payload.form_responses || [])
      .filter((r: any) => keep(r.equipment_id ?? GENERAL_KEY))
      .map((r: any) => ({
        ...r,
        question: unwrapJoin(r.question),
      }));
    const sorted = responses.sort((a: any, b: any) => (a.question?.position ?? 0) - (b.question?.position ?? 0));
    setFormResponses(sorted);

    // rating
    setRatingData(payload.rating || null);

    // equipment_items (já com category aninhada no payload)
    setEquipmentItems(
      ((payload.equipment_items || []) as any[]).filter((it) => keep(it.equipment_id ?? GENERAL_KEY)) as unknown as EquipmentItem[]
    );

    // technician (full_name, avatar_url) com fallback de snapshot — legado,
    // usado quando a OS não tem autor real rastreado (check_in_by/check_out_by).
    if (payload.technician) {
      setTechnicianInfo({ full_name: payload.technician.full_name, photo_url: payload.technician.avatar_url });
    } else if (snapshot?.technician) {
      setTechnicianInfo({ full_name: snapshot.technician.full_name, photo_url: snapshot.technician.avatar_url });
    }

    // Executores REAIS de check-in/check-out. Uuids não vêm no payload anônimo
    // (decisão de segurança) — só os objetos já resolvidos pela RPC.
    if (payload.check_in_technician) {
      setCheckInTechnicianInfo({ full_name: payload.check_in_technician.full_name, photo_url: payload.check_in_technician.avatar_url });
    }
    if (payload.check_out_technician) {
      setCheckOutTechnicianInfo({ full_name: payload.check_out_technician.full_name, photo_url: payload.check_out_technician.avatar_url });
    }

    // contract (id, name) com fallback de snapshot
    if (payload.contract) {
      setContractInfo(payload.contract);
    } else if (snapshot?.contract) {
      setContractInfo(snapshot.contract);
    }
  };

  const fetchTechnician = async () => {
    let userId = serviceOrder.technician_id;
    if (!userId) {
      const { data: assignees } = await db.from('service_order_assignees').select('user_id').eq('service_order_id', serviceOrder.id).limit(1);
      userId = (assignees as any)?.[0]?.user_id;
    }
    if (!userId) return;
    const { data } = await db.from('profiles').select('full_name, avatar_url').eq('user_id', userId).maybeSingle();
    if (data) {
      setTechnicianInfo({ full_name: data.full_name, photo_url: data.avatar_url });
    } else if (snapshot?.technician) {
      // Fallback to snapshot if profile was deleted
      setTechnicianInfo({ full_name: snapshot.technician.full_name, photo_url: snapshot.technician.avatar_url });
    }
  };

  // Resolve os autores REAIS de check-in e check-out em UMA query só (dedup
  // quando é a mesma pessoa nos dois eventos — caso comum). Sem check_in_by/
  // check_out_by gravado (OS antiga), não seta nada — o render cai no
  // fallback `technicianInfo` (legado, mesmo comportamento de hoje).
  const fetchExecutors = async () => {
    const checkInId = serviceOrder.check_in_by ?? null;
    const checkOutId = serviceOrder.check_out_by ?? null;
    const ids = Array.from(new Set([checkInId, checkOutId].filter((id): id is string => !!id)));
    if (ids.length === 0) return;
    const { data } = await db.from('profiles').select('user_id, full_name, avatar_url').in('user_id', ids);
    if (!data) return;
    const byId = new Map(data.map((p: any) => [p.user_id, { full_name: p.full_name, photo_url: p.avatar_url }]));
    if (checkInId && byId.has(checkInId)) setCheckInTechnicianInfo(byId.get(checkInId)!);
    if (checkOutId && byId.has(checkOutId)) setCheckOutTechnicianInfo(byId.get(checkOutId)!);
  };

  const fetchRating = async () => {
    const { data } = await db.from('service_ratings').select('*').eq('service_order_id', serviceOrder.id).maybeSingle();
    if (data) setRatingData(data);
  };

  const fetchCompany = async () => {
    const companyId = (serviceOrder as any).company_id || snapshot?.company?.id || null;
    if (!companyId) return;

    // Reset antes de buscar para nao mostrar branding de outra empresa
    // caso a fetch falhe ou o componente seja reaproveitado entre OSs.
    setCompany(null);
    setIsWhiteLabel(false);
    setHeaderConfig(DEFAULT_HEADER_CONFIG);

    const { data } = await db
      .from('company_settings')
      .select('*')
      .eq('company_id', companyId)
      .maybeSingle();
    if (data) applyCompanyData(data);
  };

  const fetchContract = async (contractId: string) => {
    const { data } = await db.from('contracts').select('id, name').eq('id', contractId).maybeSingle();
    if (data) {
      setContractInfo(data);
    } else if (snapshot?.contract) {
      setContractInfo(snapshot.contract);
    }
  };

  const fetchEquipmentItems = async () => {
    const { data } = await db
      .from('service_order_equipment')
      .select(`
        equipment_id,
        form_template_id,
        equipment:equipment(id, name, brand, model, location, photo_url, category:equipment_categories(id, name, color)),
        form_template:form_templates(id, name)
      `)
      .eq('service_order_id', serviceOrder.id);
    if (data) {
      const normalized = (data as any[]).map(item => ({
        ...item,
        equipment: unwrapJoin(item.equipment),
        form_template: unwrapJoin(item.form_template),
      }));
      // Also unwrap nested category inside equipment
      normalized.forEach(item => {
        if (item.equipment && item.equipment.category) {
          item.equipment.category = unwrapJoin(item.equipment.category);
        }
      });

      // Ambiente por equipamento (modo autenticado): o anônimo já recebe
      // `environment_name` pronto no payload de get_public_os; aqui resolvemos via
      // contract_items (equipment_id → contract_environments.identificacao) e
      // mesclamos no item — mesmo dado, mesmo shape nos dois modos. Sem contrato
      // ou sem ambiente: campo fica null e o cabeçalho não mostra " | ambiente".
      const contractId = (serviceOrder as any).contract_id || null;
      if (contractId) {
        // Datas reais de TODAS as visitas do contrato = calendário do filtro de
        // frequência por pergunta (mesmo padrão da espiada/técnico). RLS bloqueia
        // pro anon → vazio → mostra tudo.
        const { data: visitRows } = await db
          .from('service_orders')
          .select('scheduled_date')
          .eq('contract_id', contractId)
          .order('scheduled_date', { ascending: true });
        setContractVisitDates(
          ((visitRows || []) as any[])
            .map((r) => r.scheduled_date as string | null)
            .filter((d): d is string => !!d),
        );

        const equipmentIds = Array.from(
          new Set(normalized.map((it: any) => it.equipment_id).filter(Boolean))
        );
        if (equipmentIds.length > 0) {
          const { data: ciRows } = await db
            .from('contract_items')
            .select('equipment_id, sort_order, first_os_excluded_questions, environment:contract_environments(identificacao)')
            .eq('contract_id', contractId)
            .in('equipment_id', equipmentIds);
          if (ciRows) {
            // equipment_id → environment_name (1º ambiente por sort_order; ignora
            // linhas sem ambiente, igual o subselect do get_public_os).
            const envByEqId = new Map<string, string>();
            // Âncora "1ª OS" POR EQUIPAMENTO (fatia F3) — mesma do técnico/espiada.
            const excludedByEqId = new Map<string, Set<string>>();
            const sorted = [...(ciRows as any[])].sort(
              (a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity)
            );
            for (const row of sorted) {
              const eqId = row.equipment_id;
              const env = unwrapJoin(row.environment);
              const name = env?.identificacao ?? null;
              if (eqId && name && !envByEqId.has(eqId)) envByEqId.set(eqId, name);
              if (eqId && !excludedByEqId.has(eqId)) {
                const raw = row.first_os_excluded_questions;
                const ids = Array.isArray(raw)
                  ? raw.filter((x: unknown): x is string => typeof x === 'string')
                  : [];
                excludedByEqId.set(eqId, new Set(ids));
              }
            }
            normalized.forEach((it: any) => {
              it.environment_name = it.equipment_id ? envByEqId.get(it.equipment_id) ?? null : null;
            });
            setExcludedByEquipment(excludedByEqId);
          }
        }
      } else {
        setContractVisitDates([]);
        setExcludedByEquipment(new Map());
      }

      setEquipmentItems(normalized as unknown as EquipmentItem[]);
    }
  };

  const fetchAllResponses = async () => {
    const { data } = await db
      .from('form_responses')
      .select('id, question_id, response_value, response_photo_url, response_video_url, equipment_id, responded_at, question:form_questions(*, template:form_templates(id, name))')
      .eq('service_order_id', serviceOrder.id);
    if (data) {
      const normalized = (data as any[]).map(r => {
        const question = unwrapJoin(r.question);
        // Nome real do checklist (template) vem do join question→form_templates.
        // Fallback NULL: agrupamento usa 'Checklist' como rótulo genérico.
        const template = question ? unwrapJoin((question as any).template) : null;
        return {
          ...r,
          question,
          template_name: r.template_name ?? template?.name ?? null,
        };
      });
      const sorted = normalized.sort((a, b) => (a.question?.position ?? 0) - (b.question?.position ?? 0));
      setFormResponses(sorted);
    }
  };

  // URL pública desta OS — MESMA fonte do "Copiar Link" e do link do rodapé
  // (clicável no PDF via [data-pdf-link]). Não duplicar a lógica de montagem.
  const shareLinkParams = {
    shortCode: (serviceOrder as any).public_short_code,
    customerName: serviceOrder.customer?.name,
    serviceName: (serviceOrder as any).service_type?.name,
    osId: serviceOrder.id,
  };
  const canShare = canShareServiceOrder(serviceOrder);
  const shareUrl = canShare ? buildServiceOrderShareLink(shareLinkParams) : null;

  const handleCopyLink = () => {
    if (!canShare) return;
    // O PDF mantém a URL estável; só o link copiado ganha uma chave efêmera
    // para o WhatsApp não reutilizar a arte que armazenou antes da atualização.
    const url = buildServiceOrderShareLink({
      ...shareLinkParams,
      previewKey: Date.now().toString(36),
    });
    navigator.clipboard.writeText(url).then(() => {
      toast({ title: tR.toastLinkCopied });
    }).catch(() => {
      toast({ variant: 'destructive', title: tR.toastLinkCopyError });
    });
  };

  const handlePrint = () => {
    if (commercial.isPending || commercial.isError) return;
    // Força todos os accordions (PMOC + personalizados) abertos pra impressão.
    // O beforeprint também faz isso, mas abrir aqui evita corrida com o render.
    if (!printRestoreSetRef.current) {
      printRestoreRef.current = openReportKey;
      printRestoreSetRef.current = true;
    }
    setForcedAllOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current || commercial.isPending || commercial.isError) return;
    setGenerating(true);

    // Abre TODOS os accordions (PMOC + personalizados) pro conteúdo entrar no
    // DOM antes do clone. Guarda a única chave aberta pra restaurar depois.
    const prevOpen = openReportKey;
    setForcedAllOpen(true);

    // Wait for React to render the open accordions
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 200))));

    try {
      const { generateReportPDF } = await import('@/utils/pdfPageRenderer');
      await generateReportPDF(reportRef.current, buildServiceReportPdfFilename({
        orderNumber: serviceOrder.order_number,
        customerName: serviceOrder.customer?.name,
        generatedAt: new Date(),
        timeZone: timezone,
      }));
    } catch (err) {
      console.error('PDF generation error:', err);
      toast({ variant: 'destructive', title: tR.toastPdfError, description: tR.toastPdfErrorDesc });
    } finally {
      setForcedAllOpen(false);
      setOpenReportKey(prevOpen);
      setGenerating(false);
    }
  };

  const renderResponseItem = (response: FormResponseData, idx: number) => {
    if (isResponseEmpty(response)) return null;

    const content = getReportResponseContent(response);
    const { hasText: hasTextValue, hasPhoto, hasVideo } = content;

    return (
      <div key={response.id} data-pdf-keep className="flex items-start gap-2 py-2 border-b border-slate-100 last:border-0">
        <span className="text-xs font-bold text-slate-400 mt-0.5 min-w-[20px]">{idx + 1}.</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-700 break-words">{response.question?.question}</p>
          <div className="mt-1 space-y-2">
            {response.question?.question_type === 'boolean' && hasTextValue ? (
              <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${response.response_value === 'true' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                {response.response_value === 'true' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                {response.response_value === 'true' ? tR.answerYes : tR.answerNo}
              </span>
            ) : response.question?.question_type === 'conformidade' && hasTextValue ? (
              <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                response.response_value === 'Conforme' ? 'bg-emerald-600 text-white'
                  : response.response_value === 'Não Conforme' ? 'bg-red-600 text-white'
                  : 'bg-slate-500 text-white'
              }`}>
                {response.response_value === 'Conforme' ? <Check className="h-3 w-3" /> : response.response_value === 'Não Conforme' ? <X className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                {response.response_value === 'Conforme' ? tR.conformityConforme : response.response_value === 'Não Conforme' ? tR.conformityNaoConforme : (tR.answerNA)}
              </span>
            ) : (response.question?.question_type === 'number' || response.question?.question_type === 'pmoc_measurement') && hasTextValue ? (() => {
              // Numérico/medição: valor + unidade, faixa esperada e aviso visual
              // (documento sempre claro/print → cores hardcoded slate/amber).
              const unit = response.question?.unit ?? null;
              const min = response.question?.expected_min ?? null;
              const max = response.question?.expected_max ?? null;
              const numericValue = parseFloat(response.response_value!.replace(',', '.'));
              const isOutOfRange =
                !isNaN(numericValue) &&
                ((min != null && numericValue < min) || (max != null && numericValue > max));
              return (
                <div className="space-y-1">
                  <span className={`inline-flex items-center gap-1.5 text-sm font-semibold px-2 py-0.5 rounded-md ${isOutOfRange ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                    {isOutOfRange && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                    {response.response_value}{unit ? ` ${unit}` : ''}
                  </span>
                  {(min != null || max != null) && (
                    <p className="text-xs text-slate-400">
                      {tR.expectedRange
                        .replace('{min}', String(min ?? '—'))
                        .replace('{max}', String(max ?? '—'))
                        .replace('{unit}', unit ?? '')}
                    </p>
                  )}
                  {isOutOfRange && (
                    <p className="text-xs text-amber-700">{tR.outOfRangeWarning}</p>
                  )}
                </div>
              );
            })() : (
              <>
                {hasTextValue && response.question?.question_type !== 'video' && (
                  response.response_value!.includes('|||') ? (
                    <div className="flex flex-wrap gap-1.5 mt-0.5">
                      {response.response_value!.split('|||').filter(Boolean).map((val, i) => (
                        <span key={i} className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-600 text-white">
                          <Check className="h-3 w-3" />
                          {val.trim()}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 break-words">{response.response_value}</p>
                  )
                )}
              </>
            )}
            {hasVideo && (
              generating ? (
                <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  <Video className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>{tR.videoAvailableOnline}</span>
                </div>
              ) : (
                <>
                  <div className="print:hidden">
                    <OsVideoPlayer
                      src={content.videoUrl}
                      className="max-w-full sm:max-w-sm max-h-[70vh] rounded-md"
                    />
                  </div>
                  <div className="hidden print:flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                    <Video className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>{tR.videoAvailableOnline}</span>
                  </div>
                </>
              )
            )}
            {/* Fotos anexadas à resposta. IRMÃO da cadeia de `question_type` (e
                não filho do último `else`): antes, resposta de conformidade,
                sim/não, numérica ou medição PMOC com foto anexada NUNCA mostrava
                a foto — nem na tela nem no PDF (o cliente VS PROJECT viu só o
                selo). Vídeo + foto na mesma resposta também se perdia. */}
            {hasPhoto && (() => {
              const urls = content.photoUrls;
              const openFullscreen = (i: number) => { setGalleryImages(urls); setGalleryIndex(i); setPreviewImage(urls[i]); };
              return <ReportPhotoGrid urls={urls} onOpen={openFullscreen} errorLabel={tR.imgError} />;
            })()}
          </div>
        </div>
      </div>
    );
  };

  // Executor REAL de cada evento (check-in/check-out independentes — em OS de
  // equipe quem chega pode não ser quem sai). checkIn/checkOutTechnicianInfo
  // só populam quando a OS tem autor rastreado (check_in_by/check_out_by ou,
  // no modo público, check_in_technician/check_out_technician). OS antiga sem
  // rastreio cai no `technicianInfo` legado — mesmo comportamento de hoje.
  const checkInExecutor = checkInTechnicianInfo ?? technicianInfo;
  const checkOutExecutor = checkOutTechnicianInfo ?? technicianInfo;

  return (
    <>
    <div className="space-y-4">
      {/* Report content.
          IMPORTANTE: o `reportRef` NÃO pode ter `overflow-hidden` — um ancestral
          com overflow:hidden vira o contêiner de recorte do `position: sticky` e
          quebra os cabeçalhos grudentos dos checklists (PMOC + personalizados). O
          arredondamento das pontas vem do `rounded-lg` (canto externo) + um
          wrapper de clip SÓ no cabeçalho colorido (sibling do conteúdo, não
          ancestral do sticky). PDF/Imprimir não dependem de sticky. */}
      {/* `generating` vira contexto: o grid de fotos lá no fundo do accordion do
          PMOC precisa saber que está sendo clonado pro PDF (o html2canvas não
          avalia `print:` e as media queries `md:` medem a JANELA, não o clone de
          794px). Sem isso, PDF gerado do celular sai sem nenhuma foto. */}
      <PdfModeProvider value={generating}>
      <div ref={reportRef} data-pdf-margins className="bg-white text-black rounded-lg print-report" style={{ fontFamily: "'Montserrat', sans-serif" }}>
        {/* Wrapper de clip do cabeçalho: arredonda só as pontas de cima sem criar
            um overflow-clip que alcance o conteúdo (sticky) abaixo. */}
        <div className="overflow-hidden rounded-t-lg">
          <ReportHeader
            company={company ? {
              ...company,
              icon_url: isWhiteLabel ? (company as any).white_label_icon_url : undefined,
              logo_url: isWhiteLabel ? (company.logo_url || (company as any).white_label_logo_url) : company.logo_url,
            } : null}
            orderNumber={formatOSNumberDigits(serviceOrder.order_number)}
            serviceLabel={tR.labelService}
            osType={getOsTypeLabel(
              { ...serviceOrder, contract: isPmoc ? { is_pmoc: true } : (serviceOrder as any).contract },
              MESSAGES[locale].app.os.typeFallback,
              { genericLabel: MESSAGES[locale].app.os.typeGeneric },
            )}
            checkOutTime={!partialReport && executionTimeline.checkOutAt ? formatDateTime(executionTimeline.checkOutAt, locale, timezone) : null}
            config={headerConfig}
          />
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
          {/* Client & Equipment */}
          <div className="grid grid-cols-1 gap-4 max-w-full overflow-hidden">
            <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" /> {tR.sectionClient}
              </h3>
              <div className="flex gap-3">
                {serviceOrder.customer?.photo_url && (
                  /* `data-pdf-gallery`: o renderer do PDF infla TODA <img> do clone
                     pra até 480x340 com `!important`. Aqui o pai é um quadrado fixo
                     com `overflow-hidden`, então em vez de transbordar ele RECORTA,
                     e a foto do cliente saía no PDF como um pedaço ampliado do canto
                     superior esquerdo. (A rede de segurança do renderer só desfaz a
                     ampliação quando o pai tem `overflow: visible`, de propósito.)
                     Com o marcador, o `enlargeThumb` PULA esta imagem e o
                     `object-cover` do próprio CSS enquadra certo. NÃO remover. */
                  <button
                    type="button"
                    data-pdf-gallery
                    className="w-24 h-24 sm:w-28 sm:h-28 overflow-hidden rounded-lg border border-slate-200 shrink-0 transition-opacity hover:opacity-80"
                    onClick={() => setPreviewImage(serviceOrder.customer.photo_url)}
                  >
                    <img
                      src={serviceOrder.customer.photo_url}
                      alt={serviceOrder.customer.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{serviceOrder.customer?.name}</p>
                  {serviceOrder.customer?.document && (
                    <p className="text-xs text-slate-500">{serviceOrder.customer.document}</p>
                  )}
                  {(serviceOrder.customer?.phone || serviceOrder.customer?.celular) && (
                    <p className="text-sm text-slate-600">{serviceOrder.customer.phone || serviceOrder.customer.celular}</p>
                  )}
                  {serviceOrder.customer?.address && (
                    <p className="text-sm text-slate-500 mt-1">
                      {serviceOrder.customer.address}
                      {serviceOrder.customer.city && `, ${serviceOrder.customer.city}`}
                      {serviceOrder.customer.state && ` - ${serviceOrder.customer.state}`}
                    </p>
                  )}
                </div>
              </div>
              {/* Subseção CONTRATO dentro do próprio card Cliente — só quando a OS
                  pertence a um contrato (ex.: PMOC). Sem moldura própria (bare):
                  divisor claro (border-slate-200, documento sempre claro/print) +
                  nome do contrato + nota da Lei 13.589 quando PMOC. Espelha o
                  padrão do preenchimento (tone 'app'), aqui com tone 'document'. */}
              {contractInfo && (
                <div className="mt-3 pt-3 border-t border-slate-200">
                  <ContractInfoCard
                    name={contractInfo.name}
                    isPmoc={isPmoc}
                    tone="document"
                    bare
                  />
                </div>
              )}
            </div>

            {/* Equipment(s) - show all from junction or fallback (dedupe equipment_id) */}
            {(() => {
              // Same equipment may appear in N rows with different templates;
              // collapse to a single visual card per equipment for this section.
              const uniqueEquipmentItems: EquipmentItem[] = [];
              const seenEqIds = new Set<string>();
              for (const item of equipmentItems) {
                if (!item.equipment_id || !item.equipment) continue;
                if (seenEqIds.has(item.equipment_id)) continue;
                seenEqIds.add(item.equipment_id);
                uniqueEquipmentItems.push(item);
              }
              return uniqueEquipmentItems.length > 0 ? (
                <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Wrench className="h-3.5 w-3.5" /> {tR.sectionEquipments}
                    <span className="ml-auto text-slate-400 font-normal">{uniqueEquipmentItems.length}</span>
                  </h3>
                  {(() => {
                    const renderEquipmentItem = (item: EquipmentItem) => item.equipment && (
                      <div key={item.equipment_id} className="flex items-start gap-3">
                        {item.equipment.photo_url && (
                          <img
                            src={item.equipment.photo_url}
                            alt={item.equipment.name}
                            className="h-14 w-14 rounded-lg object-cover border cursor-pointer shrink-0"
                            onClick={() => setPreviewImage(item.equipment!.photo_url)}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-900">{item.equipment.name}</p>
                            {item.equipment.category && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-white" style={{ backgroundColor: item.equipment.category.color }}>
                                {item.equipment.category.name}
                              </span>
                            )}
                          </div>
                          {item.equipment.brand && (
                            <p className="text-sm text-slate-600">{item.equipment.brand} {item.equipment.model}</p>
                          )}
                          {item.equipment.location && (
                            <p className="text-xs text-slate-400 mt-0.5">{item.equipment.location}</p>
                          )}
                        </div>
                      </div>
                    );

                    if (uniqueEquipmentItems.length > 3) {
                      return (
                        <Accordion type="single" collapsible className="w-full">
                          <AccordionItem value="equipments" className="border-0">
                            <AccordionTrigger className="hover:no-underline py-2 text-sm text-slate-600">
                              {tR.btnSeeEquipments.replace('{n}', String(uniqueEquipmentItems.length))}
                            </AccordionTrigger>
                            <AccordionContent>
                              <div className="space-y-3">
                                {uniqueEquipmentItems.map(renderEquipmentItem)}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>
                      );
                    }
                    return (
                      <div className="space-y-3">
                        {uniqueEquipmentItems.map(renderEquipmentItem)}
                      </div>
                    );
                  })()}
                </div>
              ) : !partialReport && serviceOrder.equipment && (
              <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Wrench className="h-3.5 w-3.5" /> {tR.sectionEquipments}
                </h3>
                <p className="font-semibold text-slate-900">{serviceOrder.equipment.name}</p>
                <p className="text-sm text-slate-600">
                  {serviceOrder.equipment.brand} {serviceOrder.equipment.model}
                </p>
                {serviceOrder.equipment.serial_number && (
                  <p className="text-xs text-slate-400 mt-1">{tR.labelSerialNumber} {serviceOrder.equipment.serial_number}</p>
                )}
                {serviceOrder.equipment.location && (
                  <p className="text-xs text-slate-400">{tR.labelLocalEquipment} {serviceOrder.equipment.location}</p>
                )}
              </div>
            );
            })()}
          </div>

          {/* Description */}
          {serviceOrder.status !== 'concluida' && serviceOrder.status !== 'cancelada' && (serviceOrder.description || (serviceOrder as any).service_type) && (
            <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{tR.sectionCallDescription}</h3>
              {(serviceOrder as any).service_type && (
                <p className="text-sm font-semibold text-slate-800 mb-1">{(serviceOrder as any).service_type.name}</p>
              )}
              {serviceOrder.description && (
                <p className="text-sm text-slate-700">{serviceOrder.description}</p>
              )}
            </div>
          )}

          {/* Check-in / Check-out */}
          {(executionTimeline.checkInAt || (!partialReport && executionTimeline.checkOutAt)) && (
            <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> {tR.sectionExecution}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {executionTimeline.checkInAt && (
                  <div className="flex items-start gap-3">
                    {executionTimeline.checkInSource === 'check_in' && checkInExecutor?.photo_url && (
                      /* `data-pdf-gallery`: mesmo caso da foto do cliente acima.
                         Pai redondo de 48px com `overflow-hidden`, a ampliação do
                         renderer virava um recorte ampliado do canto da foto. */
                      <button
                        type="button"
                        data-pdf-gallery
                        className="w-12 h-12 rounded-full overflow-hidden border border-slate-200 shrink-0 mt-0.5 transition-opacity hover:opacity-80"
                        onClick={() => setPreviewImage(checkInExecutor.photo_url!)}
                      >
                        <img
                          src={checkInExecutor.photo_url}
                          alt={checkInExecutor.full_name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </button>
                    )}
                    <div>
                      <p className="text-xs text-slate-400 font-semibold">
                        {executionTimeline.checkInSource === 'check_in' ? tR.labelCheckin : tR.labelExecutionStart}
                      </p>
                      {executionTimeline.checkInSource === 'check_in' && checkInExecutor && (
                        <p className="text-sm font-semibold text-slate-700">{checkInExecutor.full_name}</p>
                      )}
                      <p className="text-sm font-medium text-slate-800">
                        {formatDateTime(executionTimeline.checkInAt, locale, timezone)}
                      </p>
                      {executionTimeline.checkInSource === 'check_in' && checkInLoc && (
                        <div className="text-xs text-slate-400 mt-0.5">
                          {checkInLoc.address && (
                            <p className="flex items-start gap-0.5">
                              <MapPin className="h-3 w-3 shrink-0 mt-0.5" />
                              <span className="break-words">{checkInLoc.address}</span>
                            </p>
                          )}
                          <p className={checkInLoc.address ? 'opacity-70 pl-3.5 break-all' : 'flex items-center gap-0.5 break-all'}>
                            {!checkInLoc.address && <MapPin className="h-3 w-3 shrink-0" />}
                            {checkInLoc.lat.toFixed(6)}, {checkInLoc.lng.toFixed(6)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {!partialReport && executionTimeline.checkOutAt && (
                  <div className="flex items-start gap-3">
                    {executionTimeline.checkOutSource === 'check_out' && checkOutExecutor?.photo_url && (
                      /* `data-pdf-gallery`: mesmo caso da foto do cliente acima.
                         Pai redondo de 48px com `overflow-hidden`, a ampliação do
                         renderer virava um recorte ampliado do canto da foto. */
                      <button
                        type="button"
                        data-pdf-gallery
                        className="w-12 h-12 rounded-full overflow-hidden border border-slate-200 shrink-0 mt-0.5 transition-opacity hover:opacity-80"
                        onClick={() => setPreviewImage(checkOutExecutor.photo_url!)}
                      >
                        <img
                          src={checkOutExecutor.photo_url}
                          alt={checkOutExecutor.full_name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </button>
                    )}
                    <div>
                      <p className="text-xs text-slate-400 font-semibold">
                        {executionTimeline.checkOutSource === 'check_out' ? tR.labelCheckout : tR.labelExecutionEnd}
                      </p>
                      {executionTimeline.checkOutSource === 'check_out' && checkOutExecutor && (
                        <p className="text-sm font-semibold text-slate-700">{checkOutExecutor.full_name}</p>
                      )}
                      <p className="text-sm font-medium text-slate-800">
                        {formatDateTime(executionTimeline.checkOutAt, locale, timezone)}
                      </p>
                      {executionTimeline.checkOutSource === 'check_out' && checkOutLoc && (
                        <div className="text-xs text-slate-400 mt-0.5">
                          {checkOutLoc.address && (
                            <p className="flex items-start gap-0.5">
                              <MapPin className="h-3 w-3 shrink-0 mt-0.5" />
                              <span className="break-words">{checkOutLoc.address}</span>
                            </p>
                          )}
                          <p className={checkOutLoc.address ? 'opacity-70 pl-3.5 break-all' : 'flex items-center gap-0.5 break-all'}>
                            {!checkOutLoc.address && <MapPin className="h-3 w-3 shrink-0" />}
                            {checkOutLoc.lat.toFixed(6)}, {checkOutLoc.lng.toFixed(6)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {!partialReport && executionTimeline.durationMs !== null && (
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <p className="text-xs text-slate-500">
                    <strong>{tR.labelDuration}</strong>{' '}
                    {(() => {
                      const diff = executionTimeline.durationMs!;
                      const hours = Math.floor(diff / 3600000);
                      const minutes = Math.floor((diff % 3600000) / 60000);
                      return tR.durationFormat.replace('{h}', String(hours)).replace('{m}', String(minutes));
                    })()}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Photos */}
          {photos.length > 0 && (
            // Sem `data-pdf-section` (não-atômico): a galeria é ALTA e, se fosse
            // mantida inteira, era empurrada pra próxima página deixando um vão
            // branco enorme. Deixamos fluir entre páginas — cada <img> já é
            // protegida individualmente pelo renderer (nunca corta no meio).
            <div className="border border-slate-200 rounded-lg p-3 sm:p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5" /> {tR.sectionPhotos.replace('{n}', String(photos.length))}
              </h3>
              {[
                { label: tR.photoLabelBefore, items: beforePhotos },
                { label: tR.photoLabelDuring, items: duringPhotos },
                { label: tR.photoLabelAfter, items: afterPhotos },
              ].filter(g => g.items.length > 0).map(group => (
                <div key={group.label} className="mb-3 last:mb-0">
                  <p className="text-xs font-semibold text-slate-600 mb-2 uppercase">{group.label}</p>
                  <div data-pdf-gallery className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {group.items.map(photo => (
                      <img
                        key={photo.id}
                        src={photo.photo_url}
                        alt={photo.photo_type}
                        className="w-full aspect-square object-cover rounded-md border border-slate-200 cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => setPreviewImage(photo.photo_url)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Checklists por equipamento: cada equipamento é UM accordion com as
              seções de conformidade PMOC + a seção "Checklists Personalizados"
              (respostas do questionário daquele equipamento, agrupadas pelo nome
              real do template). Respostas sem equipamento caem no grupo
              "Geral / Local". Fotos abrem no viewer interno, nunca em nova aba. */}
          {(((pmocChecklistItems && pmocChecklistItems.length > 0) || personalizedByGroup.size > 0)) && (
            <ReportPmocChecklist
              isPmoc={isPmoc}
              items={pmocChecklistItems ?? []}
              groupOrder={reportGroupKeys}
              personalizedByGroup={personalizedByGroup}
              renderResponse={renderResponseItem}
              anchorIdForGroup={pmocAnchorIdForGroup}
              photoUrlForGroup={pmocPhotoUrlForGroup}
              environmentForGroup={environmentForGroup}
              categoryForGroup={categoryForGroup}
              stickyTopPx={stickyTopPx}
              forceAllSectionsOpen={forcedAllOpen}
              openKeys={
                forcedAllOpen
                  ? reportGroupKeys
                  : openReportKey
                    ? [openReportKey]
                    : []
              }
              onOpenChange={(keys) => {
                // Single-open unificado: a chave recém-aberta é a que não estava
                // antes; se nada, fechou tudo (null). Accordion `type="multiple"`
                // mas só passamos 0-1 chave — pegamos a última (a que abriu).
                const next = keys.find((k) => k !== openReportKey) ?? (keys.length ? keys[keys.length - 1] : null);
                handleReportUserOpen(next);
              }}
              onPreviewPhoto={(url, images, index) => {
                setGalleryImages(images && images.length > 1 ? images : []);
                setGalleryIndex(index ?? 0);
                setPreviewImage(url);
              }}
            />
          )}

          {/* Service Details */}
          {serviceOrder.status !== 'concluida' && serviceOrder.status !== 'cancelada' && (serviceOrder.diagnosis || serviceOrder.solution || serviceOrder.notes) && (
            <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <FileSignature className="h-3.5 w-3.5" /> {tR.sectionServiceDetails}
              </h3>
              <div className="space-y-3">
                {serviceOrder.diagnosis && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">{tR.labelDiagnosis}</p>
                    <p className="text-sm text-slate-700 mt-0.5 break-words">{serviceOrder.diagnosis}</p>
                  </div>
                )}
                {serviceOrder.solution && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">{tR.labelSolution}</p>
                    <p className="text-sm text-slate-700 mt-0.5 break-words">{serviceOrder.solution}</p>
                  </div>
                )}
                {serviceOrder.notes && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">{tR.labelNotes}</p>
                    <p className="text-sm text-slate-700 mt-0.5 break-words">{serviceOrder.notes}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Signatures */}
          {(signatureResponses.length > 0 || signatureFields.tech_signature || clientSignatureValue
            || awaitingRemote.length > 0 || openSignatureSlots.length > 0) && (
            <div
              data-pdf-section
              className={cn(
                'border border-slate-200 rounded-lg p-3 sm:p-4',
                // Só campos vazios (sem link): é ação do técnico, não entra no PDF.
                signatureResponses.every((r) => !hasValue(r.response_value))
                  && !signatureFields.tech_signature
                  && !clientSignatureValue
                  && awaitingRemote.length === 0
                  && 'print:hidden',
              )}
            >
              {/* Seção de assinaturas é centralizada de propósito (título + conteúdo) — decisão CEO. */}
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center justify-center text-center gap-1.5">
                <PenTool className="h-3.5 w-3.5" /> {tR.sectionSignatures}
              </h3>
              <div className="flex flex-wrap justify-center gap-4">
                {(serviceOrder as any).tech_signature && (() => {
                  // Carimbo SÓ com data/hora + LOCAL (sem nome — decisão CEO).
                  // Local prefere o endereço conciso e cai pra coordenada.
                  const loc = ((serviceOrder as any).tech_signed_location as { lat: number; lng: number; address?: string } | null)
                    ?? checkOutLoc ?? checkInLoc;
                  const stamp = formatSignatureStamp({
                    // OS antiga (sem tech_signature_at): cai pro check-out/check-in.
                    at: (serviceOrder as any).tech_signature_at
                      ?? serviceOrder.check_out_time
                      ?? serviceOrder.check_in_time,
                    geo: loc,
                    address: loc?.address,
                    timeZone: timezone,
                  });
                  return (
                    <div className="flex flex-col items-center text-center">
                      <img src={(serviceOrder as any).tech_signature} alt={tR.signatureTech} className="h-20 mx-auto border-b-2 border-slate-300 mb-1" />
                      <p className="text-xs text-slate-500 font-semibold">{tR.signatureTech}</p>
                      {stamp && <p className="text-[10px] leading-snug text-slate-500 break-words mt-0.5 max-w-[16rem]">{stamp}</p>}
                    </div>
                  );
                })()}
                {(serviceOrder as any).client_signature && (() => {
                  // Carimbo SÓ com data/hora + LOCAL (sem nome — decisão CEO).
                  const loc = ((serviceOrder as any).client_signed_location as { lat: number; lng: number; address?: string } | null)
                    ?? checkOutLoc ?? checkInLoc;
                  const stamp = formatSignatureStamp({
                    at: (serviceOrder as any).client_signature_at
                      ?? serviceOrder.check_out_time
                      ?? serviceOrder.check_in_time,
                    geo: loc,
                    address: loc?.address,
                    timeZone: timezone,
                  });
                  return (
                    <div className="flex flex-col items-center text-center">
                      <img src={(serviceOrder as any).client_signature} alt={tR.signatureClient} className="h-20 mx-auto border-b-2 border-slate-300 mb-1" />
                      <p className="text-xs text-slate-500 font-semibold">{tR.signatureClient}</p>
                      <SignatureOrigin tone="document" remoteRequest={clientRemoteRequest} localStamp={stamp} />
                    </div>
                  );
                })()}
                {signatureResponses.map(response => {
                  if (!response.response_value) return null;
                  // Carimbo das assinaturas vindas de perguntas (signature): só
                  // data/hora (responded_at) + geo. Nome de quem assinou NÃO é
                  // registrado nem exibido (decisão CEO).
                  // Sem responded_at não há o que carimbar de útil aqui.
                  const respLoc = checkOutLoc ?? checkInLoc;
                  const stamp = response.responded_at
                    ? formatSignatureStamp({
                        at: response.responded_at,
                        geo: respLoc,
                        address: respLoc?.address,
                        timeZone: timezone,
                      })
                    : null;
                  return (
                    <div key={response.id} className="flex flex-col items-center text-center">
                      <p className="text-sm font-medium text-slate-700 break-words mb-1.5">{response.question?.question}</p>
                      <img src={response.response_value} alt={response.question?.question} className="h-20 mx-auto border-b-2 border-slate-300 mb-1" />
                      <p className="text-xs text-slate-500 font-semibold">{tR.signatureFallback}</p>
                      <SignatureOrigin tone="document" remoteRequest={remoteRequestForResponse(response)} localStamp={stamp} />
                    </div>
                  );
                })}
                {/* Link enviado e ainda sem assinatura: aparece também no PDF. */}
                {awaitingRemote.map((request) => {
                  const context = remoteSlotContext(request);
                  return (
                    // Chave pelo CAMPO (não pelo pedido): reenviar cria pedido novo e
                    // não pode desmontar o bloco, senão a janela do link some.
                    <div
                      key={`${request.target}:${request.question_id ?? '-'}:${request.equipment_id ?? '-'}`}
                      className="flex flex-col items-center text-center max-w-[16rem]"
                    >
                      <p className="text-sm font-medium text-slate-700 break-words mb-1.5">{remoteSlotLabel(request)}</p>
                      {context && <p className="text-[11px] text-slate-500 -mt-1 mb-1.5 break-words">{context}</p>}
                      <div className="h-20 w-56 mx-auto border-b-2 border-dashed border-slate-300 mb-1 flex items-center justify-center px-2">
                        <span className="text-xs font-semibold text-slate-500">{tRemote.pendingReport}</span>
                      </div>
                      {remoteShare && !forceReadOnly && (
                        <div className="print:hidden">
                          <RemoteSignatureLinkControl
                            tone="document"
                            className="mt-2"
                            serviceOrderId={serviceOrder.id}
                            field={{ target: request.target, questionId: request.question_id, equipmentId: request.equipment_id }}
                            request={request}
                            share={remoteShare}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                {/* Campos de assinatura vazios: só para o técnico, fora do PDF. */}
                {openSignatureSlots.map((slot) => (
                  <div
                    key={`${slot.target}:${slot.question_id ?? '-'}:${slot.equipment_id ?? '-'}`}
                    className="flex flex-col items-center text-center max-w-[16rem] print:hidden"
                  >
                    <p className="text-sm font-medium text-slate-700 break-words mb-1.5">{remoteSlotLabel(slot)}</p>
                    {slot.equipment_name && <p className="text-[11px] text-slate-500 -mt-1 mb-1.5 break-words">{slot.equipment_name}</p>}
                    <div className="h-20 w-48 mx-auto border-b-2 border-dashed border-slate-300 mb-1 flex items-center justify-center">
                      <span className="text-xs font-semibold text-slate-400">{tRemote.openSlotReport}</span>
                    </div>
                    {remoteShare && (
                      <RemoteSignatureLinkControl
                        tone="document"
                        className="mt-2"
                        serviceOrderId={serviceOrder.id}
                        field={{ target: slot.target, questionId: slot.question_id, equipmentId: slot.equipment_id }}
                        request={null}
                        share={remoteShare}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NPS / Rating Section */}
          {ratingData && ratingData.rated_at && (
            <div data-pdf-section className="border border-slate-200 rounded-lg p-3 sm:p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5" /> {tR.sectionRating}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div>
                  <p className="text-2xl font-bold text-slate-800">{ratingData.nps_score}</p>
                  <p className="text-xs text-slate-500">{tR.ratingNpsLabel}</p>
                </div>
                <div>
                  <div className="flex justify-center gap-0.5">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} className={`h-4 w-4 ${s <= (ratingData.quality_rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{tR.ratingQuality}</p>
                </div>
                <div>
                  <div className="flex justify-center gap-0.5">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} className={`h-4 w-4 ${s <= (ratingData.punctuality_rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{tR.ratingPunctuality}</p>
                </div>
                <div>
                  <div className="flex justify-center gap-0.5">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} className={`h-4 w-4 ${s <= (ratingData.professionalism_rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{tR.ratingProfessionalism}</p>
                </div>
              </div>
              {ratingData.comment && (
                <div className="mt-3 p-2 bg-slate-50 rounded text-sm text-slate-700 italic">
                  "{ratingData.comment}"
                  {ratingData.rated_by_name && <span className="block text-xs text-slate-500 mt-1">— {ratingData.rated_by_name}</span>}
                </div>
              )}
            </div>
          )}

          {commercial.isPending && <p role="status" className="text-sm text-slate-500 print:hidden">Conferindo valores e recibo…</p>}
          {commercial.isError && <p role="alert" className="text-sm text-slate-600 print:hidden">Não foi possível carregar os valores. <button className="underline" onClick={() => void commercial.refetch()}>Tentar novamente</button></p>}
          {commercial.data?.summary && <OsCommercialSummary document summary={commercial.data.summary} />}

          {/* Footer */}
          <div data-pdf-section className="text-center text-xs text-slate-400 pt-4 border-t border-slate-200">
            <p>{tR.footerGeneratedAt.replace('{datetime}', formatDateTime(new Date(), locale, timezone))}</p>
            {company?.name && <p className="mt-0.5">{company.name}</p>}
            {/* Link do relatório online desta OS — clicável na tela (href) e no PDF
                (o renderer lê [data-pdf-link] e sobrepõe uma anotação clicável à
                imagem). Documento sempre claro/print → cores slate hardcoded. */}
            {shareUrl && (
              <p className="mt-1">
                <a
                  href={shareUrl}
                  data-pdf-link={shareUrl}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 underline decoration-slate-300 break-all"
                >
                  <LinkIcon className="h-3 w-3 shrink-0" />
                  {tR.viewReportOnline}
                </a>
              </p>
            )}
          </div>

        </div>
      </div>
      </PdfModeProvider>

      {/* Ações do relatório (mobile/tablet). Quando NÃO há rodapé fixo desktop
          ligado (uso fora da tela de OS), mantém os botões inline. Com o rodapé
          fixo ligado (tela de OS), o mobile usa o rodapé FIXO abaixo (lg:hidden
          aqui evita duplicar). */}
      {!desktopActionFooter && (
        <div className="flex flex-col sm:flex-row gap-2 print:hidden">
          <Button onClick={handleDownloadPDF} disabled={generating || commercial.isPending || commercial.isError} className="flex-1">
            <Download className="h-4 w-4 mr-2" />
            {generating ? tR.btnGeneratingPdf : tR.btnDownloadPdf}
          </Button>
          <Button variant="outline" onClick={handlePrint} disabled={commercial.isPending || commercial.isError}>
            <Printer className="h-4 w-4 mr-2" />
            {tR.btnPrint}
          </Button>
          {canShare && (
            <Button variant="outline" onClick={handleCopyLink}>
              <Link2 className="h-4 w-4 mr-2" />
              {tR.btnCopyLink}
            </Button>
          )}
          {commercialButtons}
          {canGeneratePmocDocs && (
            <Button variant="outline" onClick={() => setPmocDocumentsOpen(true)}>
              <Files className="h-4 w-4 mr-2" />
              Gerar documentos PMOC
            </Button>
          )}
        </div>
      )}

      {/* Rodapé FIXO MOBILE do relatório (faixa baixa, mesmo padrão do rodapé de
          execução): "Baixar PDF" em destaque verde + 3-pontinhos com Imprimir e
          Copiar Link. Via portal pra `position: fixed` não ancorar sob ancestral
          transformado. lg:hidden (no desktop vale o OsActionFooter). Sem ações de
          Finalizar/Pausar — relatório é só leitura, vale também no modo cliente. */}
      {desktopActionFooter && createPortal(
        <div
          className="fixed inset-x-0 bottom-0 z-30 lg:hidden text-white border-t border-white/10 shadow-[0_-4px_16px_rgba(0,0,0,0.25)] print:hidden overflow-hidden rounded-t-2xl"
          style={{ background: REPORT_HEADER_DARK_GRADIENT, paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="flex items-center gap-2 px-3 py-2.5">
            <Button
              className="flex-1 bg-success hover:bg-success/90 text-success-foreground"
              size="lg"
              onClick={handleDownloadPDF}
              disabled={generating || commercial.isPending || commercial.isError}
            >
              <Download className="h-4 w-4 mr-2" />
              {generating ? tR.btnGeneratingPdf : tR.btnDownloadPdf}
            </Button>
            {/* modal={false}: não trava o scroll do body (consistente com o rodapé
                de execução; evita qualquer salto de layout ao abrir). */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 h-11 w-11 text-white hover:bg-white/10 [&_svg]:size-6"
                  aria-label={tR.ariaMoreActions}
                >
                  <Menu className="h-6 w-6" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" className="mb-2 min-w-[12rem]">
                {canShare && (
                  <DropdownMenuItem onClick={handleCopyLink}>
                    <Link2 className="h-4 w-4 mr-2" />
                    {tR.btnCopyLink}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handlePrint}>
                  <Printer className="h-4 w-4 mr-2" />
                  {tR.btnPrint}
                </DropdownMenuItem>
                {commercial.data?.receipt && <DropdownMenuItem  onClick={() => void handleReceipt()}><Receipt className="mr-2 h-4 w-4" />Baixar recibo</DropdownMenuItem>}
                {!forceReadOnly && billing.canBill && <DropdownMenuItem onClick={() => void billing.open(serviceOrder)}><CreditCard className="mr-2 h-4 w-4" />Faturar OS</DropdownMenuItem>}
                {canGeneratePmocDocs && (
                  <DropdownMenuItem onClick={() => setPmocDocumentsOpen(true)}>
                    <Files className="h-4 w-4 mr-2" />
                    Gerar documentos PMOC
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>,
        document.body,
      )}

      {/* Rodapé de ações fixo (desktop) — MESMOS handlers, sem duplicar lógica. */}
      {desktopActionFooter && (
        <OsActionFooter>
          <Button onClick={handleDownloadPDF} disabled={generating || commercial.isPending || commercial.isError} className="flex-1">
            <Download className="h-4 w-4 mr-2" />
            {generating ? tR.btnGeneratingPdf : tR.btnDownloadPdf}
          </Button>
          <Button variant="outline" onClick={handlePrint} disabled={commercial.isPending || commercial.isError} className="flex-1">
            <Printer className="h-4 w-4 mr-2" />
            {tR.btnPrint}
          </Button>
          {canShare && (
            <Button variant="outline" onClick={handleCopyLink} className="flex-1">
              <Link2 className="h-4 w-4 mr-2" />
              {tR.btnCopyLink}
            </Button>
          )}
          {commercialButtons}
          {canGeneratePmocDocs && (
            <Button variant="outline" onClick={() => setPmocDocumentsOpen(true)} className="flex-1">
              <Files className="h-4 w-4 mr-2" />
              Gerar documentos PMOC
            </Button>
          )}
        </OsActionFooter>
      )}

      {/* Dominex branding (only when no white label) — outside report */}
      {!isWhiteLabel && (
        <div className="flex flex-col items-center gap-1 py-3 print:hidden">
          <img src={dominexLogoWhite} alt="Dominex" className="h-5 object-contain invert dark:invert-0" />
          <span className="text-[10px] text-muted-foreground/80 tracking-wide">www.dominex.app</span>
        </div>
      )}
    </div>

    <OsReceiptDialog osId={serviceOrder.id} publicMode={forceReadOnly} open={receiptOpen} onOpenChange={setReceiptOpen} />
      {!forceReadOnly && <OsBillingDialog open={billing.isOpen} onOpenChange={billing.setOpen} context={billing.context} onRevenueCreated={onRevenueCreated} />}
      <OsPmocDocumentsDialog
        open={pmocDocumentsOpen}
        onOpenChange={setPmocDocumentsOpen}
        serviceOrderId={serviceOrder.id}
      />

      <ImagePreviewModal
        src={previewImage || ''}
        open={!!previewImage}
        onClose={() => { setPreviewImage(null); setGalleryImages([]); }}
        images={galleryImages.length > 1 ? galleryImages : undefined}
        currentIndex={galleryIndex}
        onNavigate={(i) => { setGalleryIndex(i); setPreviewImage(galleryImages[i]); }}
      />
    </>
  );
}
