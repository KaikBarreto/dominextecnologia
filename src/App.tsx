import GoodsAssessment from '@/pages/GoodsAssessment';
import EstruturaFiscal from '@/pages/EstruturaFiscal';
import { ProposalAccessGate } from "@/components/proposal/ProposalAccessGate";
import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation, useNavigate, Outlet } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppLocaleProvider } from "@/contexts/AppLocaleContext";
import { useForcedLogout } from "@/hooks/useForcedLogout";
import { useCompanyModules, type ModuleCode } from "@/hooks/useCompanyModules";
import { useCompanySettings } from "@/hooks/useCompanySettings";
import { segmentsHaveTechTools } from "@/config/technicianArea";
import { companyHasSegment, normalizeCompanySegments } from "@/utils/companySegments";
import { ModuleGateModal, MODULE_INFO } from "@/components/ModuleGateModal";
import { trackUsage } from "@/lib/trackUsage";
import { podeAcessarDomiflixAdmin } from "@/lib/adminDomiflixAccess";
import { getSanitizedErrorDiagnostic } from "@/utils/errorMessages";
import {
  autoHealStaleBundleIfNeeded,
  clearCachesAndReload,
} from "@/lib/pwa";

import { usePageTitle } from "@/hooks/usePageTitle";
import { useMarketingViewport } from "@/hooks/useMarketingViewport";
import { localizedSegmentModuleRoutes } from "@/utils/localizedMarketingRoutes";
import { useToast } from "@/hooks/use-toast";
import { SubscriptionGate } from "@/components/SubscriptionGate";
import { OverlayCoordinatorProvider } from "@/contexts/OverlayCoordinatorContext";
import { FiscalExportProvider } from "@/contexts/FiscalExportContext";
import { FiscalExportProgressBar } from "@/components/fiscal/export/FiscalExportProgressBar";

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", {
      ...getSanitizedErrorDiagnostic(error),
      componentStack: info.componentStack?.split("\n").slice(0, 8).join("\n"),
    });
    // Erro de BUNDLE VELHO após deploy (ex: React.lazy lendo `.default` de
    // undefined → "Cannot read properties of undefined (reading 'default')").
    // Esse throw sobe pro render e escapa da rede de chunk-fetch. Se for esse
    // caso e ainda houver tentativa de auto-heal disponível, dispara a limpeza
    // forte (SW + cache) e recarrega — fire-and-forget, a função recarrega a
    // página no fim. Mantemos o estado de erro: a página vai recarregar de
    // qualquer jeito. Se o teto (1x/sessão) já estourou, retorna false e a tela
    // de erro aparece com o botão manual (que também limpa tudo).
    autoHealStaleBundleIfNeeded(error?.message ?? "");
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <div className="text-center max-w-md space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-destructive">
              Algo deu errado
            </p>
            <h1 className="text-2xl font-bold">Não foi possível abrir esta tela</h1>
            <p className="text-muted-foreground text-sm">
              Atualize o aplicativo para tentar novamente. Se continuar, volte ao início e abra a tela outra vez.
            </p>
            <button
              onClick={() => { void clearCachesAndReload(); }}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Atualizar aplicativo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import { OfflineIndicator } from "@/components/pwa/OfflineIndicator";
import { PwaRootEntry } from "@/components/pwa/PwaRootEntry";
import { SwipeBackProvider } from "@/components/SwipeBack";
import { StrayDropGuard } from "@/components/StrayDropGuard";
import { TermsOfServiceWrapper } from "@/components/TermsOfServiceWrapper";
// i18n do SITE PÚBLICO (Fase 1: só liga a máquina de roteamento por idioma).
import { isLocaleCode } from "@/lib/i18n";
import { localizedTemplatesFor } from "@/lib/i18n/appRouteSlugs";
import { LocaleAutoRedirect } from "@/lib/i18n/LocaleAutoRedirect";
import { GoogleAdsTag } from "@/components/GoogleAdsTag";
import { MetaPixel } from "@/components/MetaPixel";
import { LightSignupRedirect } from "@/components/registration/LightSignupRedirect";
import { HtmlLangManager } from "@/lib/i18n/HtmlLangManager";

// Pages
import Landing from "./pages/Landing";
// Landings de segmento (SEO) — públicas, sem redirect. Data-driven em src/pages/segmentos.
import SistemaParaRefrigeracao from "./pages/segmentos/SistemaParaRefrigeracao";
import SistemaParaEletricistas from "./pages/segmentos/SistemaParaEletricistas";
import SistemaParaEnergiaSolar from "./pages/segmentos/SistemaParaEnergiaSolar";
import SistemaParaProvedores from "./pages/segmentos/SistemaParaProvedores";
import SistemaParaCftv from "./pages/segmentos/SistemaParaCftv";
import SistemaParaConstrucaoCivil from "./pages/segmentos/SistemaParaConstrucaoCivil";
import SistemaParaElevadores from "./pages/segmentos/SistemaParaElevadores";
import SistemaParaLimpezaConservacao from "./pages/segmentos/SistemaParaLimpezaConservacao";
import SistemaParaDedetizacao from "./pages/segmentos/SistemaParaDedetizacao";
import SistemaParaAssistenciaTecnica from "./pages/segmentos/SistemaParaAssistenciaTecnica";
// Landings de módulo (aba "Soluções", SEO) — públicas, sem redirect. Data-driven
// em src/pages/modulos. Uma rota por slug de modulesData; o prerender captura.
import OsDigital from "./pages/modulos/OsDigital";
import SistemaPmoc from "./pages/modulos/SistemaPmoc";
import CrmModulo from "./pages/modulos/CrmModulo";
import ControleFinanceiro from "./pages/modulos/ControleFinanceiro";
import PontoEFolha from "./pages/modulos/PontoEFolha";
import EmissaoDeNfse from "./pages/modulos/EmissaoDeNfse";
import PortalDoCliente from "./pages/modulos/PortalDoCliente";
import ControleDeEstoque from "./pages/modulos/ControleDeEstoque";
import Orcamentos from "./pages/modulos/Orcamentos";
import ContratosModulo from "./pages/modulos/Contratos";
import AreaDoTecnico from "./pages/modulos/AreaDoTecnico";
import IntegracaoWhatsapp from "./pages/modulos/IntegracaoWhatsapp";
import CobrancasAutomaticas from "./pages/modulos/CobrancasAutomaticas";
import PdvELoja from "./pages/modulos/PdvELoja";
// Páginas legais públicas — pequenas, mantidas EAGER (linkadas no rodapé da landing).
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfUse from "./pages/TermsOfUse";
import QuemSomos from "./pages/QuemSomos";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";

// ─────────────────────────────────────────────────────────────────────────────
// CODE-SPLITTING POR ROTA — performance da landing pública.
//
// As páginas de MARKETING (Landing, /sistema-para-*, /os-digital, etc. acima) e
// as legais ficam EAGER: precisam estar no caminho mais curto do primeiro paint
// e o prerender (scripts/prerender.mjs) exige que o H1 real já esteja no DOM.
//
// Todo o resto — app autenticado (dashboard, OS, financeiro, admin, Domiflix),
// auth e rotas públicas pontuais (portal, orçamento, ponto) — vira React.lazy:
// o visitante da landing NÃO baixa mais o app inteiro no entry chunk. O fallback
// de Suspense é leve (<PageLoading/>) e nunca aparece no prerender porque o
// prerender só visita rotas de marketing (todas eager).
// ─────────────────────────────────────────────────────────────────────────────
const Auth = React.lazy(() => import("./pages/Auth"));
const DeveloperDocs = React.lazy(() => import("./pages/docs/DeveloperDocs"));
// Retorno do OAuth (Google). Fora do auth wall e sem AppLayout: o usuário chega
// com a sessão ainda sendo estabelecida; a própria página decide acesso/destino.
const AuthCallback = React.lazy(() => import("./pages/AuthCallback"));
const Registration = React.lazy(() => import("./pages/Registration"));
const ResetPassword = React.lazy(() => import("./pages/ResetPassword"));
const Dashboard = React.lazy(() => import("./pages/Dashboard"));
const ServiceOrders = React.lazy(() => import("./pages/ServiceOrders"));
const ServicesPage = React.lazy(() => import("./pages/Services"));
const ChecklistDetail = React.lazy(() => import("./pages/ChecklistDetail"));
const Schedule = React.lazy(() => import("./pages/Schedule"));
// /clientes e /clientes/:id compartilham o MESMO componente de rota de
// propósito: sem isso o React desmonta a tela ao abrir um cadastro (pisca a
// tela inteira e a busca da coluna se perde). Ver CustomersRoute.
const CustomersRoute = React.lazy(() => import("./pages/CustomersRoute"));
// Mesmo motivo do CustomersRoute: /equipamentos e /equipamentos/:id dividem o
// componente de rota pra abrir um aparelho não remontar a tela.
const EquipmentRoute = React.lazy(() => import("./pages/EquipmentRoute"));
const CRM = React.lazy(() => import("./pages/CRM"));
const Projects = React.lazy(() => import("./pages/Projects"));
const ProjectDetail = React.lazy(() => import("./pages/ProjectDetail"));
const Inventory = React.lazy(() => import("./pages/Inventory"));
// PDV e Loja (add-on pago `pdv`). No modo balcão, Orçamentos, Pedidos e
// Expedição aparecem separadamente conforme a permissão do usuário.
// `PdvCaixa` é o PAINEL (a raiz /pdv); `Pdv` é a tela de VENDA (o carrinho), hoje
// sub-tela em /pdv/venda — ver o bloco de rotas do PDV lá embaixo.
const PdvCaixa = React.lazy(() => import("./pages/PdvCaixa"));
const Pdv = React.lazy(() => import("./pages/Pdv"));
const PdvPurchase = React.lazy(() => import("./pages/PdvPurchase"));
const PdvPreorders = React.lazy(() => import("./pages/PdvPreorders"));
const PdvOrders = React.lazy(() => import("./pages/PdvOrders"));
const PdvDispatch = React.lazy(() => import("./pages/PdvDispatch"));
const PdvCashHistory = React.lazy(() => import("./pages/PdvCashHistory"));
const PdvReports = React.lazy(() => import("./pages/PdvReports"));
const PdvSettings = React.lazy(() => import("./pages/PdvSettings"));
const PdvCoupons = React.lazy(() => import("./pages/PdvCoupons"));
// Laboratório visual isolado do PDV. A rota só existe no dev server e o
// conteúdo usa fixtures locais: não consulta dados reais nem passa pelos gates.
const PdvUiReview = import.meta.env.DEV
  ? React.lazy(() => import("./pages/dev/PdvUiReview"))
  : null;
const PdvLiveDemoReview = import.meta.env.DEV
  ? React.lazy(() => import("./pages/dev/PdvLiveDemoReview"))
  : null;
const PmocContractDocsUiReview = import.meta.env.DEV
  ? React.lazy(() => import("./pages/dev/PmocContractDocsUiReview"))
  : null;
const Finance = React.lazy(() => import("./pages/Finance"));
const FiscalSettings = React.lazy(() => import("./pages/FiscalSettings"));
const NotasFiscais = React.lazy(() => import("./pages/NotasFiscais"));
const PMOC = React.lazy(() => import("./pages/PMOC"));
const Contracts = React.lazy(() => import("./pages/Contracts"));
const ContractDetail = React.lazy(() => import("./pages/ContractDetail"));
const ContractSettings = React.lazy(() => import("./pages/ContractSettings"));
const Users = React.lazy(() => import("./pages/Users"));
const SettingsDomiLinkRoute = React.lazy(() => import('@/components/settings/domilink/SettingsDomiLinkRoute').then(module => ({ default: module.SettingsDomiLinkRoute })));
const Settings = React.lazy(() => import("./pages/Settings"));
const Profile = React.lazy(() => import("./pages/Profile"));
const TechnicianArea = React.lazy(() => import("./pages/TechnicianArea"));
// Lazy: TechnicianOS importa o anonClient. Carregando sob demanda,
// o bundle do /login fica livre de inicializar dois GoTrueClient na mesma aba.
const TechnicianOS = React.lazy(() => import("./pages/TechnicianOS"));
const NotFound = React.lazy(() => import("./pages/NotFound"));
const Changelog = React.lazy(() => import("./pages/Changelog"));
const Employees = React.lazy(() => import("./pages/Employees"));
const PontoPublico = React.lazy(() => import("./pages/PontoPublico"));
const PontoKiosk = React.lazy(() => import("./pages/PontoKiosk"));
const FaceEnrollment = React.lazy(() => import("./pages/FaceEnrollment"));
const Billing = React.lazy(() => import("./pages/Billing"));
const IndiqueGanhe = React.lazy(() => import("./pages/IndiqueGanhe"));
const AdminReferrals = React.lazy(() => import("./pages/admin/AdminReferrals"));
const LiveMap = React.lazy(() => import("./pages/LiveMap"));
const Checkout = React.lazy(() => import("./pages/Checkout"));
const Quotes = React.lazy(() => import("./pages/Quotes"));
const QuotePublic = React.lazy(() => import("./pages/QuotePublic"));
// Checkout público do cliente final (/pagar/:code) — sem auth (público).
const PublicCheckout = React.lazy(() => import("./pages/PublicCheckout"));
// Consentimento público de assinatura/Pix Automático — sem auth.
const PublicSubscriptionCheckout = React.lazy(() => import("./pages/PublicSubscriptionCheckout"));
const ProposalPublic = React.lazy(() => import("./pages/ProposalPublic"));
const ProposalSimulator = React.lazy(() => import("./pages/ProposalSimulator"));
const CustomerPortal = React.lazy(() => import("./pages/CustomerPortal"));
// Tela pública do Perfil Comportamental (DISC) — link /avaliacao/:token, sem auth.
const DiscAssessmentPublic = React.lazy(() => import("./pages/DiscAssessmentPublic"));
// Assinatura do cliente por link (responsável ausente) — pública, sem auth.
const RemoteSignaturePublic = React.lazy(() => import("./pages/RemoteSignaturePublic"));
// Formulário público de captação de cliente — link compartilhável, sem auth.
const PublicLeadCapture = React.lazy(() => import("./pages/PublicLeadCapture"));
const SalesKnowledgePublic = React.lazy(() => import("./pages/SalesKnowledgePublic"));
// Portal PMOC público (Onda B — v1.9.1). Lazy: rota pública sem auth,
// só carrega quando o cliente final escaneia o QR Code.
const PmocPublicPortal = React.lazy(() => import("./pages/public/PmocPublicPortal"));
const PmocCertificateValidation = React.lazy(() => import("./pages/PmocCertificateValidation"));

const FormulariosUiReview = import.meta.env.DEV
  ? React.lazy(() => import("./pages/dev/FormulariosUiReview"))
  : null;

const AdminCompanies = React.lazy(() => import("./pages/admin/AdminCompanies"));
const AdminCompanyDetail = React.lazy(() => import("./pages/admin/AdminCompanyDetail"));
const AdminHealthScore = React.lazy(() => import("./pages/admin/AdminHealthScore"));
// AdminMonitoramento não é mais rota própria: virou a aba "Banco de dados"
// dentro de AdminEstatisticas (que o importa direto). /admin/monitoramento
// continua existindo como redirect logo abaixo.
const AdminEstatisticas = React.lazy(() => import("./pages/admin/AdminEstatisticas"));
const AdminDashboard = React.lazy(() => import("./pages/admin/AdminDashboard"));
const AdminBlog = React.lazy(() => import("./pages/admin/AdminBlog"));
const AdminBlogEditor = React.lazy(() => import("./pages/admin/AdminBlogEditor"));
const AdminFinancial = React.lazy(() => import("./pages/admin/AdminFinancial"));
const AdminCRM = React.lazy(() => import("./pages/admin/AdminCRM"));
const AdminSettings = React.lazy(() => import("./pages/admin/AdminSettings"));
const AdminSalespersonDetail = React.lazy(() => import("./pages/admin/AdminSalespersonDetail"));
const AdminAffiliates = React.lazy(() => import("./pages/admin/AdminAffiliates"));
const AdminAffiliateDetail = React.lazy(() => import("./pages/admin/AdminAffiliateDetail"));
const AdminDomiflix = React.lazy(() => import("./pages/admin/AdminDomiflix"));
const AdminCobrancas = React.lazy(() => import("./pages/admin/AdminCobrancas"));
const AdminNotices = React.lazy(() => import("./pages/admin/AdminNotices"));

// Domiflix — fullscreen, fora do caminho da landing → tudo lazy.
const DomiflixLayout = React.lazy(() =>
  import("@/components/domiflix/DomiflixLayout").then((m) => ({ default: m.DomiflixLayout }))
);
const DomiflixHome = React.lazy(() => import("./pages/Domiflix"));
const DomiflixTitle = React.lazy(() => import("./pages/DomiflixTitle"));
const DomiflixWatch = React.lazy(() => import("./pages/DomiflixWatch"));
const DomiflixMinhaLista = React.lazy(() => import("./pages/DomiflixMinhaLista"));
const DomiflixAvatarPicker = React.lazy(() => import("./pages/DomiflixAvatarPicker"));
const DomiflixIntroGate = React.lazy(() =>
  import("@/components/domiflix/DomiflixIntroGate").then((m) => ({ default: m.DomiflixIntroGate }))
);

// Layout — só carrega quando entra numa rota autenticada (lazy).
const AppLayout = React.lazy(() =>
  import("@/components/layout/AppLayout").then((m) => ({ default: m.AppLayout }))
);
import { PageLoading } from "@/components/ui/page-loading";

const queryClient = new QueryClient();

const LoadingSpinner = () => <PageLoading />;

// Determine the default authenticated route based on permissions
function useDefaultRoute() {
  const { hasScreenAccess, isAdminUser, hasAdminScreenAccess, roles, linkedAffiliateId } = useAuth();
  const { hasScreen, businessCore } = useCompanyModules();

  // Afiliado externo: roteado ANTES de qualquer checagem de tenant (espelha o
  // `landingRoute.ts` do EcoSistema). Ele não é admin, não tem company_id e
  // nenhuma tela do app — sem isto cairia no fallback /perfil. Admin que por
  // acaso também tenha ficha de afiliado segue no painel normal.
  if (linkedAffiliateId && !isAdminUser) {
    return '/admin/afiliados';
  }

  // Admin panel users (master + vendedores) land on the admin panel.
  if (isAdminUser) {
    const adminCandidates: Array<[string, string]> = [
      ['admin_empresas', '/admin/empresas'],
      ['admin_dashboard', '/admin/dashboard'],
      ['admin_crm', '/admin/crm'],
      ['admin_vendedores', '/admin/vendedores'],
      // Sem esta linha, um admin do painel com SÓ `admin_afiliados` cairia no
      // fallback /admin/empresas, seria redirecionado de volta pro defaultRoute
      // e entraria em loop de redirect (incidente `default_route_permission_loop`).
      ['admin_afiliados', '/admin/afiliados'],
      ['admin_financeiro', '/admin/financeiro'],
      ['admin_configuracoes', '/admin/configuracoes'],
    ];
    for (const [key, path] of adminCandidates) {
      if (hasAdminScreenAccess(key)) return path;
    }
    return '/admin/empresas';
  }

  // Usuários do app (técnico, gestor restrito, etc.): o destino padrão é a
  // PRIMEIRA tela que o usuário REALMENTE acessa. Nunca devolver um path fixo
  // (ex: /agenda) sem checar permissão — senão, ao desabilitar a tela de destino
  // de um técnico, o PermissionRoute redireciona pra uma rota negada e entra em
  // loop de redirect / tela branca (incidente Domper). A agenda fica primeiro na
  // lista por ser o destino histórico do técnico, mas é só uma preferência de
  // ordem; se ela estiver negada, cai pra próxima tela permitida.
  const appCandidates: Array<[string, string]> = [
    ...(businessCore==='retail' ? [['screen:pdv','/pdv'],['screen:pdv_orders','/pdv/pedidos']] as Array<[string,string]> : []),
    ['screen:schedule', '/agenda'],
    ['screen:service_orders', '/ordens-servico'],
    ['screen:customers', '/clientes'],
    ['screen:equipment', '/equipamentos'],
    ['screen:dashboard', '/dashboard'],
    // Operador de caixa (balconista) costuma ter SÓ as telas do PDV liberadas.
    // Sem esta linha ele cairia no fallback /perfil ao entrar. Fica por ÚLTIMO
    // de propósito: quem tem agenda/OS/clientes continua caindo onde caía.
    // '/pdv' é o PAINEL do caixa (não o carrinho), que é o destino certo: ele
    // abre o caixa antes de vender, e um carrinho vazio sem caixa aberto não
    // teria o que fazer.
    ['screen:pdv', '/pdv'],
    ['screen:pdv_orders', '/pdv/pedidos'],
    ['screen:pdv_dispatch', '/pdv/expedicao'],
  ];
  for (const [key, path] of appCandidates) {
    if (hasScreenAccess(key) && hasScreen(key)) return path;
  }

  // Fallback seguro: /perfil renderiza <Profile /> direto, fora de qualquer
  // PermissionRoute/ModuleRoute — sempre acessível a qualquer usuário logado.
  // Garante que NUNCA há loop de redirect, mesmo sem nenhuma tela liberada.
  return '/perfil';
}

// Protected Route wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, profile, roles, signOut } = useAuth();
  const { toast } = useToast();
  useForcedLogout();

  // Bloqueio de conta desativada (profiles.is_active = false). A coluna tem
  // default true no banco, então usuários existentes nunca caem aqui. Só
  // bloqueamos quando o profile JÁ carregou e veio explicitamente false —
  // `is_active` undefined/null (estado parcial) é tratado como ativo.
  // super_admin nunca é bloqueado.
  const isSuperAdmin = roles.includes('super_admin');
  const isDeactivated =
    !!user && !!profile && profile.is_active === false && !isSuperAdmin;

  React.useEffect(() => {
    if (isDeactivated) {
      toast({
        variant: 'destructive',
        title: 'Conta desativada',
        description:
          'Sua conta foi desativada. Fale com o administrador da empresa.',
      });
      signOut();
    }
  }, [isDeactivated, signOut, toast]);

  if (loading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  // Enquanto o signOut da conta desativada não conclui, não renderiza o app.
  if (isDeactivated) return <Navigate to="/login" replace />;

  return <>{children}</>;
}

// Rotas autenticadas do produto passam pelo mesmo gate. Checkout usa somente
// ProtectedRoute; admins são liberados pelo hook antes de consultar o tenant.
function SubscriptionProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <SubscriptionGate>{children}</SubscriptionGate>
    </ProtectedRoute>
  );
}

// Permission-gated route — redirects to default route if no access
function PermissionRoute({ screenKey, children }: { screenKey: string | string[]; children: React.ReactNode }) {
  const {
    hasScreenAccess, loading, user, roles, permissions, adminPermissions,
    hasPermissionRecord, profileLoading, linkedAffiliateId, affiliateLoading,
  } = useAuth();
  const { hasScreen, isLoading: modulesLoading } = useCompanyModules();
  const defaultRoute = useDefaultRoute();

  if (loading || profileLoading || modulesLoading) return <LoadingSpinner />;
  // Espera a detecção de vínculo de afiliado: sem isto o `defaultRoute` do
  // afiliado ainda não existe e ele seria mandado pro fallback /perfil.
  if (user && affiliateLoading) return <LoadingSpinner />;
  // If user is authenticated but permissions/roles haven't loaded yet, show spinner instead of redirecting
  // ⚠️ Não vale pro afiliado externo (sem role / user_permissions /
  // admin_permissions por definição): ele ficaria preso no spinner em vez de
  // ser redirecionado pro painel de afiliados. O login manda todo usuário sem
  // empresa pra /dashboard (Auth.tsx), então ESTE é o caminho que o afiliado
  // percorre logo depois de entrar.
  if (
    user
    && !profileLoading
    && !hasPermissionRecord
    && !linkedAffiliateId
    && roles.length === 0
    && permissions.length === 0
    && adminPermissions.length === 0
  ) return <Navigate to={defaultRoute} replace />;
  const acceptedScreens = Array.isArray(screenKey) ? screenKey : [screenKey];
  if (!acceptedScreens.some((key) => hasScreenAccess(key) && hasScreen(key))) return <Navigate to={defaultRoute} replace />;

  return <>{children}</>;
}

// Segment-gated route — só libera a rota quando o segmento da empresa bate.
// Enquanto settings carrega, não decide (null) pra não redirecionar à toa.
function SegmentRoute({ segment, children }: { segment: string; children: React.ReactNode }) {
  const { settings, isLoading } = useCompanySettings();

  if (isLoading) return null;
  if (!companyHasSegment(settings?.segments, segment, settings?.segment)) return <Navigate to="/" replace />;

  return <>{children}</>;
}

// A expedição só existe no fluxo balcão de três etapas. Este guard protege a
// rota e falha fechado enquanto a configuração ainda não foi confirmada.
function PdvDispatchModeRoute({ children }: { children: React.ReactNode }) {
  const { settings, isLoading } = useCompanySettings();

  if (isLoading) return <LoadingSpinner />;
  if (settings?.pdv_mode !== 'balcao' || settings.pdv_fulfillment_mode !== 'dispatch') {
    return <Navigate to="/pdv/pre-pedidos" replace />;
  }

  return <>{children}</>;
}

// Orçamentos do balcão não existem no modo de venda direta. O menu já os
// esconde; este guard aplica a mesma regra ao acesso por endereço/atalho.
function PdvCounterModeRoute({ children }: { children: React.ReactNode }) {
  const { settings, isLoading } = useCompanySettings();

  if (isLoading) return <LoadingSpinner />;
  if (settings?.pdv_mode !== 'balcao') return <Navigate to="/pdv" replace />;

  return <>{children}</>;
}

// Área do Técnico™ — libera quando o segmento da empresa tem ferramentas
// no registro (`@/config/technicianArea`). Hoje só refrigeração → comportamento
// idêntico ao SegmentRoute("refrigeracao"); ao adicionar um segmento ao registro,
// a rota passa a liberar sozinha.
function TechnicianAreaRoute({ children }: { children: React.ReactNode }) {
  const { settings, isLoading } = useCompanySettings();

  if (isLoading) return null;
  if (!segmentsHaveTechTools(normalizeCompanySegments(settings?.segments, settings?.segment))) return <Navigate to="/" replace />;

  return <>{children}</>;
}

// Retrocompat: a rota antiga era `/ferramentas-tecnico` (renomeada para
// `/area-tecnico` na "Área do Técnico™"). Links/deep-links antigos
// (catálogo, gás, modelo) continuam funcionando: preserva subpath + query.
// A tela "Processos" virou "Fluxograma" e mudou de endereço. Isto mantém vivo o
// link antigo (/funcionarios/processos[/:param], nos 4 idiomas): o último
// segmento — slug do nome + public_short_code — passa intacto pro endereço novo.
function LegacyProcessesRedirect() {
  const location = useLocation();
  const segs = location.pathname.replace(/^\/+|\/+$/g, '').split('/');
  // ['funcionarios','processos'] = lista; com 3º segmento = detalhe.
  const param = segs.length > 2 ? segs[segs.length - 1] : '';
  const to = `/funcionarios/fluxogramas${param ? `/${param}` : ''}${location.search}`;
  return <Navigate to={to} replace />;
}

function LegacyTechnicianToolsRedirect() {
  const location = useLocation();
  const rest = location.pathname.replace(/^\/ferramentas-tecnico/, '');
  return <Navigate to={`/area-tecnico${rest}${location.search}`} replace />;
}

// Admin-screen-gated route — protege rotas /admin/* via admin_permissions.
// super_admin sempre passa (hasAdminScreenAccess retorna true). Vendedor admin
// só passa se a screenKey estiver listada em admin_permissions.
//
// Exceção única: o AFILIADO vinculado (`affiliates.user_id = auth.uid()`). Ele
// é parceiro externo e NÃO é admin — `hasAdminScreenAccess` o libera APENAS em
// `admin_afiliados` (ver AuthContext). Qualquer outra rota /admin/* continua
// caindo no redirect pro `defaultRoute`, que pra ele é /admin/afiliados.
function AdminScreenRoute({
  screenKey,
  masterOnly = false,
  children,
}: {
  screenKey: string;
  /**
   * `true` = só `super_admin`, ponto. Vendedor-admin NÃO entra nem com a
   * screenKey gravada em `admin_permissions`.
   * ⚠️ `hasAdminScreenAccess` sozinho não serve pra isso: ele é
   * `isMaster || adminPermissions.includes(key)`, mesma semântica de
   * `is_admin_user()` no SQL, que inclui vendedor-admin. Telas de estatística
   * e infra são master-only por decisão do CEO (2026-09-24).
   */
  masterOnly?: boolean;
  children: React.ReactNode;
}) {
  const {
    hasAdminScreenAccess, loading, user, roles, permissions, adminPermissions,
    linkedAffiliateId, affiliateLoading,
  } = useAuth();
  const defaultRoute = useDefaultRoute();

  if (loading) return <LoadingSpinner />;
  // Espera a detecção de vínculo de afiliado antes de decidir qualquer redirect.
  if (user && affiliateLoading) return <LoadingSpinner />;
  // Espera permissions/roles carregarem antes de decidir redirect (evita flicker e race).
  // ⚠️ A heurística "tudo vazio = ainda hidratando" NÃO vale pro afiliado
  // externo: ele não tem role, nem `user_permissions`, nem `admin_permissions`
  // — ficaria preso neste spinner pra sempre. Com o vínculo já resolvido
  // (linha acima), um afiliado confirmado passa direto pro gate de tela.
  if (user && !linkedAffiliateId && roles.length === 0 && permissions.length === 0 && adminPermissions.length === 0) return <LoadingSpinner />;
  if (masterOnly && !roles.includes("super_admin")) return <Navigate to={defaultRoute} replace />;
  if (!hasAdminScreenAccess(screenKey)) return <Navigate to={defaultRoute} replace />;

  // TODO temporário: curadoria Domiflix restrita a um e-mail enquanto o conteúdo é montado.
  // Esconde inclusive de master/admins com a permissão. Defesa de UI/rota (UX), NÃO de dados —
  // a segurança real do conteúdo é o RLS das tabelas domiflix_*.
  if (screenKey === 'admin_domiflix' && !podeAcessarDomiflixAdmin(user?.email)) {
    return <Navigate to={defaultRoute} replace />;
  }

  return <>{children}</>;
}

// Module-gated route — shows gate modal if module not available
// ⚠️ NÃO reintroduza `<Navigate>` ao lado do `<ModuleGateModal>` aqui. Era assim
// que estava até 18/10/2026, e o convite de upgrade NUNCA aparecia: o `<Navigate>`
// troca a location no primeiro effect, o elemento da rota desmonta, e o portal do
// Radix vai junto. O modal vivia cerca de um frame. Quem não tinha o add-on era
// bloqueado corretamente, mas nunca recebia a oferta (valia pro `nfe` também).
//
// O redirect agora é IMPERATIVO, no fechamento do modal, e isso não é estilo, é o
// que elimina uma corrida: o CTA do modal faz `onOpenChange(false)` e DEPOIS
// `navigate('/assinatura?addModule=...')`. Com `<Navigate>` em tempo de renderização,
// os dois disputavam e o usuário podia cair no dashboard em vez da assinatura. Com
// duas chamadas imperativas na mesma pilha, a ORDEM é determinística e a última
// vence, que é a da assinatura.
//
// A tela fica vazia atrás do modal de propósito: esta rota é filha do `<AppLayout />`,
// então o usuário continua vendo o shell do app (menu e cabeçalho), não uma página
// branca.
function ModuleRoute({ moduleKey, children }: { moduleKey: ModuleCode; children: React.ReactNode }) {
  const { hasModule, isLoading } = useCompanyModules();
  const defaultRoute = useDefaultRoute();
  const navigate = useNavigate();
  const info = MODULE_INFO[moduleKey];

  if (isLoading) return <LoadingSpinner />;
  if (!hasModule(moduleKey)) {
    return (
      <ModuleGateModal
        open
        onOpenChange={(open) => { if (!open) navigate(defaultRoute, { replace: true }); }}
        moduleName={info?.name || moduleKey}
        moduleDescription={info?.description}
        moduleCode={moduleKey}
      />
    );
  }
  return <>{children}</>;
}

// Public Route wrapper (redirects authenticated users)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, affiliateLoading } = useAuth();
  const defaultRoute = useDefaultRoute();

  if (loading) return <LoadingSpinner />;
  // `affiliateLoading` é sempre false sem usuário logado, então o cadastro
  // público (único consumidor deste wrapper) não fica esperando nada. Só o
  // usuário JÁ logado espera, pra não ser mandado pro destino errado.
  if (user && affiliateLoading) return <LoadingSpinner />;
  if (user) return <Navigate to={defaultRoute} replace />;
  
  return <>{children}</>;
}

const PageTitleUpdater = () => { usePageTitle(); return null; };

// Alterna a meta viewport por rota: zoom liberado no site de marketing (a11y),
// fixo no app logado (sensação de app nativo). Fica dentro do BrowserRouter.
const ViewportManager = () => { useMarketingViewport(); return null; };

// Instrumentação MVP — page views.
// Só dispara quando há user autenticado (evita request em landing/login/cadastro).
// trackUsage internamente também checa user, mas pular o getUser() aqui economiza chamadas.
const UsageTracker = () => {
  const location = useLocation();
  const { user } = useAuth();
  React.useEffect(() => {
    if (!user) return;
    trackUsage('page_view', { path: location.pathname });
  }, [location.pathname, user]);
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// ROTAS PÚBLICAS DE MARKETING (i18n) — fonte ÚNICA, montada 2x:
//   1) sem prefixo   → pt-br (URLs canônicas atuais, INTOCADAS);
//   2) sob /en, /es, /fr → mesmas rotas, idioma prefixado (Fase 1 = mesmo
//      conteúdo pt-br, só prova o roteamento).
// Renderizamos o mesmo array de <Route> nos dois contextos. As rotas do APP
// AUTENTICADO NÃO entram aqui e continuam SÓ sem prefixo (ficam intocadas).
// ─────────────────────────────────────────────────────────────────────────────
{/* Rotas de MARKETING que NÃO são segmento/módulo (home + institucional +
    blog). Compartilhadas pelos dois blocos (pt-br sem prefixo e /:lang). Os
    slugs de segmento/módulo entram por FORA: fixos pt-br no bloco pt-br,
    localizados (via slugRegistry) no bloco /:lang. */}
const sharedMarketingRoutes = () => (
  <>
    {/* No navegador, `/` continua sendo a landing. Em modo instalado, alguns
        Safari/iOS persistem a URL atual em vez do start_url do manifesto; nesse
        caso a raiz funciona como entrada do sistema e segue para /dashboard. */}
    <Route index element={<PwaRootEntry><Landing /></PwaRootEntry>} />

    {/* Páginas institucionais / legais públicas — linkadas no rodapé. */}
    <Route path="quem-somos" element={<QuemSomos />} />
    <Route path="blog" element={<Blog />} />
    <Route path="blog/:slug" element={<BlogPost />} />
    <Route path="privacidade" element={<PrivacyPolicy />} />
    <Route path="termos" element={<TermsOfUse />} />
  </>
);

// Bloco pt-br (SEM prefixo): slugs pt-br FIXOS e canônicos (URLs atuais,
// INTOCADAS — preservam ranking). NÃO derivar do registro aqui: o bloco pt-br é a
// fonte da verdade das URLs canônicas do português.
const publicMarketingRoutes = () => (
  <>
    {sharedMarketingRoutes()}

    {/* Landings de segmento (SEO) — uma rota por slug pt-br de segmentsData. */}
    <Route path="sistema-para-refrigeracao" element={<SistemaParaRefrigeracao />} />
    <Route path="sistema-para-eletricistas" element={<SistemaParaEletricistas />} />
    <Route path="sistema-para-energia-solar" element={<SistemaParaEnergiaSolar />} />
    <Route path="sistema-para-provedores" element={<SistemaParaProvedores />} />
    <Route path="sistema-para-cftv" element={<SistemaParaCftv />} />
    <Route path="sistema-para-construcao-civil" element={<SistemaParaConstrucaoCivil />} />
    <Route path="sistema-para-elevadores" element={<SistemaParaElevadores />} />
    <Route path="sistema-para-limpeza-conservacao" element={<SistemaParaLimpezaConservacao />} />
    <Route path="sistema-para-dedetizacao" element={<SistemaParaDedetizacao />} />
    <Route path="sistema-para-assistencia-tecnica" element={<SistemaParaAssistenciaTecnica />} />

    {/* Landings de módulo (aba "Soluções", SEO) — uma rota por slug pt-br.
        NOTA: o slug do módulo CRM é /sistema-crm porque /crm já é a tela
        AUTENTICADA do CRM (bloco protegido abaixo). */}
    <Route path="os-digital" element={<OsDigital />} />
    <Route path="sistema-pmoc" element={<SistemaPmoc />} />
    <Route path="sistema-crm" element={<CrmModulo />} />
    <Route path="controle-financeiro" element={<ControleFinanceiro />} />
    <Route path="ponto-e-folha" element={<PontoEFolha />} />
    <Route path="emissao-de-nota-fiscal" element={<EmissaoDeNfse />} />
    <Route path="emissao-de-nfse" element={<Navigate to="/emissao-de-nota-fiscal" replace />} />
    <Route path="portal-do-cliente" element={<PortalDoCliente />} />
    <Route path="controle-de-estoque" element={<ControleDeEstoque />} />
    <Route path="sistema-de-orcamentos" element={<Orcamentos />} />
    <Route path="gestao-de-contratos" element={<ContratosModulo />} />
    <Route path="orcamentos-e-contratos" element={<Navigate to="/sistema-de-orcamentos" replace />} />
    <Route path="rastreamento-de-equipes" element={<Navigate to="/os-digital" replace />} />
    <Route path="area-do-tecnico" element={<AreaDoTecnico />} />
    <Route path="integracao-whatsapp" element={<IntegracaoWhatsapp />} />
    <Route path="cobrancas-automaticas" element={<CobrancasAutomaticas />} />
    <Route path="pdv-e-loja" element={<PdvELoja />} />
  </>
);

// Bloco /:lang (COM prefixo): home/institucional/blog compartilhados + segmentos/
// módulos com o slug DAQUELE idioma, gerados do slugRegistry
// (localizedSegmentModuleRoutes). Hoje os slugs traduzidos não existem → caem no
// slug pt-br (fallback) e o resultado é idêntico ao bloco pt-br, só prefixado.
const localizedMarketingRoutes = () => (
  <>
    {sharedMarketingRoutes()}
    {localizedSegmentModuleRoutes()}
  </>
);

// Layout (pathless) das rotas públicas SEM prefixo. Monta a auto-detecção de
// idioma (client-side, só humano) e renderiza a rota filha via <Outlet />.
function PublicMarketingLayout() {
  return (
    <>
      <LocaleAutoRedirect />
      <GoogleAdsTag />
      <MetaPixel />
      <Outlet />
    </>
  );
}

// Sob /en, /es, /fr: valida o prefixo e renderiza as MESMAS rotas de marketing
// como ROTAS FILHAS via <Outlet /> (mesmo padrão do bloco pt-br). Rota aninhada
// (não <Routes> interno) faz o `index` casar no root do idioma (/en). Prefixo
// inválido → NotFound. Fase 1: conteúdo é o pt-br (ainda não traduzido).
function LocalizedMarketingLayout() {
  const { lang } = useParams();
  if (!isLocaleCode(lang) || lang === 'pt-br') {
    return <NotFound />;
  }
  return (
    <>
      <GoogleAdsTag />
      <MetaPixel />
      <Outlet />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROTAS DO APP LOGADO traduzidas por idioma (sem prefixo — o slug é traduzido).
//
// `localizedAppRoutes(key, element)` registra o MESMO elemento sob TODOS os slugs
// de idioma da tela (ex.: /configuracoes E /settings E /configuraciones E
// /parametres). Assim a tela responde em qualquer idioma e bookmarks pt-br nunca
// quebram. O redirect canônico (useCanonicalAppRoute no AppLayout) leva o usuário
// pro slug do idioma dele. A KEY vem de `appRouteSlugs.ts` (fonte única).
//
// Uso em <Route> aninhado: espalha o array retornado ({...localizedAppRoutes(...)}
// não funciona pra Route; retornamos fragmentos com key estável por template).
// ─────────────────────────────────────────────────────────────────────────────
function localizedAppRoutes(key: string, element: React.ReactNode): React.ReactElement[] {
  return localizedTemplatesFor(key).map((tpl) => (
    <Route key={`${key}:${tpl}`} path={tpl} element={element} />
  ));
}

const AppRoutes = () => (
  <React.Suspense fallback={<LoadingSpinner />}>
  <Routes>
    {PdvUiReview && (
      <Route path="/__dev/pdv-ui-review/*" element={<PdvUiReview />} />
    )}
    {PdvLiveDemoReview && (
      <Route path="/__dev/pdv-live-demo" element={<PdvLiveDemoReview />} />
    )}
    {PmocContractDocsUiReview && (
      <Route path="/__dev/pmoc-contract-docs-review" element={<PmocContractDocsUiReview />} />
    )}
    {FormulariosUiReview && (
      <Route path="/__dev/formularios-ui-review" element={<FormulariosUiReview />} />
    )}
    {/* Rotas públicas de marketing SEM prefixo = pt-br (canônicas). O layout
        monta a auto-detecção client-side (só para humano) que, sem cookie e com
        navigator.language en/es/fr, redireciona pro idioma detectado. */}
    <Route element={<PublicMarketingLayout />}>{publicMarketingRoutes()}</Route>

    {/* Mesmas rotas sob /en, /es, /fr (idiomas novos, Fase 1 = conteúdo pt-br).
        Rotas FILHAS via <Outlet /> — o `index` casa em /en (não usa <Routes>
        aninhado, que não resolvia o root do idioma). As rotas de AUTH localizadas
        (login/cadastro/reset-password) entram AQUI como filhas: renderizam os
        MESMOS componentes das versões sem prefixo (Auth/Registration/ResetPassword).
        pt-br continua sem prefixo (bloco de auth abaixo); /auth/callback fica
        sempre sem prefixo. O catch-all fica por ÚLTIMO pra não engolir as rotas
        estáticas acima. */}
    <Route path="/:lang" element={<LocalizedMarketingLayout />}>
      {localizedMarketingRoutes()}
      <Route path="login" element={<Auth />} />
      {/* Cadastro leve: página estática (cadastro.html). Aqui só cai link
          interno/SW; troca para a página leve com navegação real. */}
      <Route
        path="cadastro"
        element={
          <PublicRoute>
            <LightSignupRedirect fallback={<Registration />} />
          </PublicRoute>
        }
      />
      {/* Cadastro completo (links com oferta, vendedor, plano, Loja...). */}
      <Route
        path="criar-conta"
        element={
          <PublicRoute>
            <Registration />
          </PublicRoute>
        }
      />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route path="*" element={<NotFound />} />
    </Route>

    {/* Auth routes (pt-br, SEM prefixo). Envoltas no PublicMarketingLayout pra
       herdar a auto-detecção de idioma client-side (só humano): sem cookie e com
       navigator.language en/es/fr, /cadastro redireciona pra /en/cadastro (as
       versões prefixadas ficam no bloco /:lang acima). /auth/callback e /auth
       ficam FORA disso (nunca prefixados, sem redirect). */}
    <Route element={<PublicMarketingLayout />}>
      <Route path="/login" element={<Auth />} />
      <Route
        path="/cadastro"
        element={
          <PublicRoute>
            <LightSignupRedirect fallback={<Registration />} />
          </PublicRoute>
        }
      />
      <Route
        path="/criar-conta"
        element={
          <PublicRoute>
            <Registration />
          </PublicRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPassword />} />
    </Route>
    {/* Retorno do OAuth (Google) — público, sem AppLayout. A página espera a
       sessão se estabelecer e decide acesso/destino (sem auto-cadastro). */}
    <Route path="/auth/callback" element={<AuthCallback />} />
    {/* Legacy /auth redirect */}
    <Route path="/auth" element={<Navigate to="/login" replace />} />

    {/* Documentação pública da API — sem autenticação e fora do shell do app. */}
    <Route path="/docs/*" element={<DeveloperDocs />} />
    <Route path="/v1/docs" element={<Navigate to="/docs" replace />} />
    
    {/* Technician OS - Public route with OS ID */}
    <Route path="/os-tecnico/:id" element={<TechnicianOS />} />
    {/* Formulário público de captação de cliente — link amigável /cadastro/<slug-code> */}
    <Route path="/cadastro/:code" element={<PublicLeadCapture />} />
    <Route path="/formularios/:code" element={<PublicLeadCapture />} />
    <Route path="/avaliacao-comercial/:code" element={<SalesKnowledgePublic />} />
    {/* Ponto eletrônico por link público — anônimo, fora do AppLayout. O
       funcionário bate o ponto deslogado; tudo passa pela edge time-clock-portal. */}
    <Route path="/ponto/:slug" element={<PontoPublico />} />
    {/* Ponto em grupo — tablet fixo da empresa, quiosque com a grade de crachás
       do time. Mesma tela de batida do link pessoal, mesma edge, anônimo. */}
    <Route path="/ponto/empresa/:kioskSlug" element={<PontoKiosk />} />
    {/* Cadastro biométrico por capability individual de uso único. A câmera e
       os modelos só carregam depois que o funcionário inicia o fluxo. */}
    <Route path="/ativar-ponto/:token" element={<FaceEnrollment />} />
    {/* Alias legado para links de cadastro facial já emitidos. */}
    <Route path="/cadastro-facial/:token" element={<FaceEnrollment />} />
    {/* Perfil Comportamental (DISC) por link público — anônimo, fora do AppLayout.
       O funcionário responde deslogado; tudo passa pelas RPCs get_disc_public /
       submit_disc_assessment (SECURITY DEFINER). */}
    <Route path="/avaliacao/:token" element={<DiscAssessmentPublic />} />
    {/* Assinatura do cliente por link — anônima; tudo passa pelas RPCs
       get_os_remote_signature_request / submit_os_remote_signature. */}
    <Route path="/assinar-os/:token" element={<RemoteSignaturePublic />} />
    {/* Public quote page */}
    <Route path="/orcamento/:token" element={<QuotePublic />} />
    {/* Checkout público do cliente final (pagamento via Asaas) — SEM auth/PermissionRoute */}
    <Route path="/pagar/:code" element={<PublicCheckout />} />
    {/* Autorização pública de assinatura/Pix Automático — SEM auth/PermissionRoute */}
    <Route path="/assinar/:code" element={<PublicSubscriptionCheckout />} />
    <Route path="/proposta" element={<ProposalAccessGate><ProposalSimulator /></ProposalAccessGate>} />
    <Route path="/proposta/:token" element={<ProposalPublic />} />
    {/* Public customer portal */}
    <Route path="/portal/:token" element={<CustomerPortal />} />
    {/* Portal PMOC público (Onda B v1.9.1) — fora do auth wall, indexável pelo Google */}
    <Route path="/contrato/unidade/:token" element={<PmocPublicPortal />} />
    {/* Alias legado: QR Codes físicos já impressos apontam pro caminho antigo */}
    <Route path="/pmoc/unidade/:token" element={<PmocPublicPortal />} />
    {/* Validação pública impressa e clicável nos certificados PMOC. */}
    <Route path="/c/:token" element={<PmocCertificateValidation />} />

    {/* Checkout - full screen, no layout */}
    <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />

    <Route path="/ESTRUTURAFISCAL" element={<ProtectedRoute><PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><EstruturaFiscal /></ModuleRoute></PermissionRoute></ProtectedRoute>} />

    {/* Protected Routes */}
    <Route
      element={
        <SubscriptionProtectedRoute>
          <AppLayout />
        </SubscriptionProtectedRoute>
      }
    >
      {/* Telas do app — cada uma responde em TODOS os slugs de idioma (pt-br +
         en/es/fr), gerados de `appRouteSlugs.ts`. Bookmark pt-br nunca quebra; o
         redirect canônico (AppLayout) leva pro slug do idioma do usuário. */}
      {localizedAppRoutes('dashboard', <PermissionRoute screenKey="screen:dashboard"><Dashboard /></PermissionRoute>)}
      {localizedAppRoutes('serviceOrders', <PermissionRoute screenKey="screen:service_orders"><ServiceOrders /></PermissionRoute>)}
      {localizedAppRoutes('services', <PermissionRoute screenKey="screen:services"><ServicesPage /></PermissionRoute>)}
      <Route path="/checklists" element={<Navigate to="/servicos" replace />} />
      {localizedAppRoutes('checklistDetail', <PermissionRoute screenKey="screen:services"><ChecklistDetail /></PermissionRoute>)}
      {/* Back-compat: rotas antigas /questionarios redirecionam para as novas /checklists */}
      <Route path="/questionarios" element={<Navigate to="/checklists" replace />} />
      <Route path="/questionarios/:id" element={<RedirectQuestionariosToChecklists />} />
      {localizedAppRoutes('schedule', <PermissionRoute screenKey="screen:schedule"><Schedule /></PermissionRoute>)}
      {localizedAppRoutes('customers', <PermissionRoute screenKey="screen:customers"><CustomersRoute /></PermissionRoute>)}
      {localizedAppRoutes('customerDetail', <PermissionRoute screenKey="screen:customers"><CustomersRoute /></PermissionRoute>)}
      {localizedAppRoutes('equipment', <PermissionRoute screenKey="screen:equipment"><EquipmentRoute /></PermissionRoute>)}
      {localizedAppRoutes('equipmentDetail', <PermissionRoute screenKey="screen:equipment"><EquipmentRoute /></PermissionRoute>)}
      {localizedAppRoutes('crm', <PermissionRoute screenKey="screen:crm"><ModuleRoute moduleKey="crm"><CRM /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('projects', <PermissionRoute screenKey="screen:projects"><ModuleRoute moduleKey="crm"><Projects /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('projectDetail', <PermissionRoute screenKey="screen:projects"><ModuleRoute moduleKey="crm"><ProjectDetail /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('quotes', <PermissionRoute screenKey="screen:quotes"><Quotes /></PermissionRoute>)}
      {localizedAppRoutes('inventory', <PermissionRoute screenKey="screen:inventory"><Inventory /></PermissionRoute>)}
      {/* PDV e Loja (add-on pago `pdv`).
          ⚠️ ORDEM DOS GUARDS: aqui o `ModuleRoute` fica POR FORA do
          `PermissionRoute`, invertido em relação a CRM/Contratos/RH. Motivo: as
          telas do PDV estão em SCREEN_TO_MODULE_MAP, então `hasScreen` já devolve
          false sem o módulo e o `PermissionRoute` redirecionaria ANTES do
          `ModuleRoute` rodar — o convite de upgrade (ModuleGateModal com CTA
          /assinatura?addModule=pdv) nunca seria alcançado. Com o módulo primeiro,
          quem não contratou vê a oferta; quem contratou segue pro gate de
          permissão por usuário. O bloqueio é o mesmo nos dois casos.

          ⚠️ A RAIZ /pdv É O PAINEL DO CAIXA (`PdvCaixa`), não o carrinho
          (mudança pedida pelo CEO em 18/10/2026). A tela de VENDA (`Pdv`) é
          sub-tela em /pdv/venda, aberta pelo botão "Nova venda" do painel; ela
          NÃO tem item de menu de propósito.

          ⚠️ SCREENKEY COMPARTILHADA: painel e venda usam a MESMA
          `screen:pdv`. Quem pode operar o caixa pode vender — a venda é o ato
          central do caixa, não uma tela de gestão separada. Uma `screen:pdv_sale`
          própria obrigaria o admin a marcar DUAS permissões pra uma coisa só, e o
          erro mais provável (marcar o painel e esquecer a venda) entregaria um
          caixa que não vende. Também evitaria menos do que parece: a key nova
          precisaria entrar em SCREEN_TO_MODULE_MAP pra não nascer liberada por
          default (ver useCompanyModules.pdv.test.ts). Se um dia existir o papel
          "confere o caixa mas não vende", a key nasce então — hoje seria
          permissão especulativa. */}
      {localizedAppRoutes('pdv', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv"><PdvCaixa /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvSale', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv"><Pdv /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvPurchase', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv"><PdvPurchase /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvPreorders', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey={['screen:pdv', 'screen:pdv_orders']}><PdvCounterModeRoute><PdvPreorders /></PdvCounterModeRoute></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvOrders', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv_orders"><PdvOrders /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvDispatch', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv_dispatch"><PdvDispatchModeRoute><PdvDispatch /></PdvDispatchModeRoute></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvCashHistory', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv_cash_history"><PdvCashHistory /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvReports', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv_reports"><PdvReports /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvCoupons', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv_settings"><PdvCoupons /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvStock', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:inventory"><Inventory context="store" /></PermissionRoute></ModuleRoute>)}
      {localizedAppRoutes('pdvSettings', <ModuleRoute moduleKey="pdv"><PermissionRoute screenKey="screen:pdv_settings"><PdvSettings /></PermissionRoute></ModuleRoute>)}
      {/* "Financeiro" é um grupo de telas orientadas por tarefa; cada rota tem
          no máximo uma alternância local entre conteúdos irmãos. */}
      {localizedTemplatesFor('finance').map((tpl) => (
        <Route key={`finance-redirect:${tpl}`} path={tpl} element={<Navigate to="/financeiro/relatorio" replace />} />
      ))}
      {localizedAppRoutes('financeReport', <PermissionRoute screenKey="screen:finance"><Finance /></PermissionRoute>)}
      {localizedAppRoutes('financeMovements', <PermissionRoute screenKey="screen:finance"><Finance /></PermissionRoute>)}
      {localizedAppRoutes('financeAccounts', <PermissionRoute screenKey="screen:finance"><Finance /></PermissionRoute>)}
      {localizedAppRoutes('financeCharges', <PermissionRoute screenKey="screen:finance"><Finance /></PermissionRoute>)}
      {localizedAppRoutes('financeReports', <PermissionRoute screenKey="screen:finance"><Finance /></PermissionRoute>)}
      {localizedAppRoutes('financeSettings', <PermissionRoute screenKey="screen:finance"><Finance /></PermissionRoute>)}
      {/* URLs antigas → redirecionam pra não dar 404. */}
      <Route path="/financeiro/dre" element={<Navigate to="/financeiro/relatorios?tab=dre" replace />} />
      <Route path="/financeiro/caixas-bancos" element={<Navigate to="/financeiro/movimentacoes" replace />} />
      <Route path="/financeiro/categorias" element={<Navigate to="/financeiro/configuracoes-financeiras?tab=categorias" replace />} />
      <Route path="/financeiro/configuracoes" element={<Navigate to="/financeiro/configuracoes-financeiras" replace />} />
      <Route path="/financeiro/centro-de-custo" element={<Navigate to="/financeiro/configuracoes-financeiras?tab=centro-de-custo" replace />} />
      {/* Fiscal: áreas próprias, gateadas pelo mesmo módulo e permissão. */}
      {localizedTemplatesFor('fiscalNotes').map((tpl) => (
        <Route key={`fiscal-redirect:${tpl}`} path={tpl} element={<Navigate to="/notas-fiscais/nfe" replace />} />
      ))}
      {localizedAppRoutes('fiscalAssessment', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><GoodsAssessment /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('fiscalNfe', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><NotasFiscais /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('fiscalNfce', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><NotasFiscais /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('fiscalNfse', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><NotasFiscais /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('fiscalInventory', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><NotasFiscais /></ModuleRoute></PermissionRoute>)}
      {localizedTemplatesFor('fiscalReports').map((tpl) => (
        <Route key={`fiscal-reports-redirect:${tpl}`} path={tpl} element={<Navigate to="/notas-fiscais/estoque-fiscal" replace />} />
      ))}
      {localizedAppRoutes('fiscalScenarios', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><FiscalSettings /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('fiscalSettings', <PermissionRoute screenKey="screen:fiscal_notes"><ModuleRoute moduleKey="nfe"><FiscalSettings /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('pmoc', <PMOC />)}
      {localizedAppRoutes('contracts', <PermissionRoute screenKey="screen:contracts"><ModuleRoute moduleKey="contracts"><Contracts /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('contractDetail', <PermissionRoute screenKey="screen:contracts"><ModuleRoute moduleKey="contracts"><ContractDetail /></ModuleRoute></PermissionRoute>)}
      {/* Path estático (não /contratos/configuracoes) pra não colidir com /contratos/:id do ContractDetail. */}
      {localizedAppRoutes('contractSettings', <PermissionRoute screenKey="screen:contracts"><ModuleRoute moduleKey="contracts"><ContractSettings /></ModuleRoute></PermissionRoute>)}
      {/* Rota antiga: redireciona direto pra aba RT da nova tela (mantém bookmarks/links). */}
      <Route path="/responsaveis-tecnicos" element={<Navigate to="/configuracoes-contrato?tab=rt" replace />} />
      <Route path="/usuarios" element={<Navigate to="/configuracoes?tab=usuarios" replace />} />
      {/* Preferências pessoais de notificações vivem em Configurações, mas não
          podem exigir acesso administrativo à tela inteira. O próprio Settings
          mostra somente a aba pessoal quando `screen:settings` não foi liberada;
          regras da empresa seguem gate visual + RLS por `fn:manage_settings`. */}
      {localizedAppRoutes('settings', <SettingsDomiLinkRoute><Settings /></SettingsDomiLinkRoute>)}
      {localizedAppRoutes('profile', <Profile />)}
      <Route path="/equipes" element={<Navigate to="/funcionarios" replace />} />
      {localizedAppRoutes('employees', <PermissionRoute screenKey="screen:employees"><ModuleRoute moduleKey="rh"><Employees /></ModuleRoute></PermissionRoute>)}
      {/* Deep-link amigável do Perfil Comportamental (DISC): mesma tela Employees,
         que lê o :param, resolve o funcionário e abre o detalhe in-place. */}
      {localizedAppRoutes('employeeProfile', <PermissionRoute screenKey="screen:employees"><ModuleRoute moduleKey="rh"><Employees /></ModuleRoute></PermissionRoute>)}
      {/* Organograma deep-link amigável: mesma tela Employees. A LISTA abre a aba
         organograma; o DETALHE (/:param) abre o organograma resolvido pelo código. */}
      {localizedAppRoutes('orgChart', <PermissionRoute screenKey="screen:employees"><ModuleRoute moduleKey="rh"><Employees /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('orgChartDetail', <PermissionRoute screenKey="screen:employees"><ModuleRoute moduleKey="rh"><Employees /></ModuleRoute></PermissionRoute>)}
      {/* Fluxograma deep-link amigável: mesma tela Employees. A LISTA abre a aba
         fluxograma; o DETALHE (/:param) abre o fluxograma resolvido pelo código. */}
      {localizedAppRoutes('flowcharts', <PermissionRoute screenKey="screen:employees"><ModuleRoute moduleKey="rh"><Employees /></ModuleRoute></PermissionRoute>)}
      {localizedAppRoutes('flowchartDetail', <PermissionRoute screenKey="screen:employees"><ModuleRoute moduleKey="rh"><Employees /></ModuleRoute></PermissionRoute>)}
      {/* Endereço antigo (/funcionarios/processos) → redirect pro novo. */}
      {localizedAppRoutes('processes', <LegacyProcessesRedirect />)}
      {localizedAppRoutes('processDetail', <LegacyProcessesRedirect />)}
<Route path="/rastreamento" element={<Navigate to="/mapa-ao-vivo" replace />} />
      {localizedAppRoutes('liveMap', <PermissionRoute screenKey="screen:tracking"><LiveMap /></PermissionRoute>)}
      {/* Área do Técnico™ — hub client-side/offline. Sub-rotas internas
         via <Routes> dentro da página, então registra com /* (wildcard). */}
      {localizedAppRoutes('technicianArea', <PermissionRoute screenKey="screen:technician_tools"><TechnicianAreaRoute><TechnicianArea /></TechnicianAreaRoute></PermissionRoute>)}
      {/* Retrocompat da rota antiga → preserva subpath/query. */}
      <Route path="/ferramentas-tecnico/*" element={<LegacyTechnicianToolsRedirect />} />
      {localizedAppRoutes('billing', <Billing />)}
      {localizedAppRoutes('referrals', <IndiqueGanhe />)}
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin/dashboard" element={<AdminScreenRoute screenKey="admin_dashboard"><AdminDashboard /></AdminScreenRoute>} />
      <Route path="/admin/blog" element={<AdminScreenRoute screenKey="admin_blog"><AdminBlog /></AdminScreenRoute>} />
      <Route path="/admin/blog/novo" element={<AdminScreenRoute screenKey="admin_blog"><AdminBlogEditor /></AdminScreenRoute>} />
      <Route path="/admin/blog/:id" element={<AdminScreenRoute screenKey="admin_blog"><AdminBlogEditor /></AdminScreenRoute>} />
      <Route path="/admin/empresas" element={<AdminScreenRoute screenKey="admin_empresas"><AdminCompanies /></AdminScreenRoute>} />
      <Route path="/admin/empresas/:id" element={<AdminScreenRoute screenKey="admin_empresas"><AdminCompanyDetail /></AdminScreenRoute>} />
      <Route path="/admin/health-score" element={<AdminScreenRoute screenKey="admin_health_score"><AdminHealthScore /></AdminScreenRoute>} />
      <Route path="/admin/financeiro" element={<AdminScreenRoute screenKey="admin_financeiro"><AdminFinancial /></AdminScreenRoute>} />
      <Route path="/admin/crm" element={<AdminScreenRoute screenKey="admin_crm"><AdminCRM /></AdminScreenRoute>} />
      <Route path="/admin/vendedores" element={<AdminScreenRoute screenKey="admin_vendedores"><AdminSalespersonDetail /></AdminScreenRoute>} />
      <Route path="/admin/vendedores/:id" element={<AdminScreenRoute screenKey="admin_vendedores"><AdminSalespersonDetail /></AdminScreenRoute>} />
      {/* Programa de Afiliados. Única tela do painel que também abre pra um
          usuário NÃO-admin: o afiliado vinculado (ver AdminScreenRoute). */}
      <Route path="/admin/afiliados" element={<AdminScreenRoute screenKey="admin_afiliados"><AdminAffiliates /></AdminScreenRoute>} />
      <Route path="/admin/afiliados/:id" element={<AdminScreenRoute screenKey="admin_afiliados"><AdminAffiliateDetail /></AdminScreenRoute>} />
      <Route path="/admin/indicacoes" element={<AdminScreenRoute screenKey="admin_financeiro"><AdminReferrals /></AdminScreenRoute>} />
      <Route path="/admin/configuracoes" element={<AdminScreenRoute screenKey="admin_configuracoes"><AdminSettings /></AdminScreenRoute>} />
      <Route path="/admin/domiflix" element={<AdminScreenRoute screenKey="admin_domiflix"><AdminDomiflix /></AdminScreenRoute>} />
      <Route path="/admin/cobrancas" element={<AdminScreenRoute screenKey="admin_cobrancas"><AdminCobrancas /></AdminScreenRoute>} />
      {/* Avisos do sistema: super_admin publica faixa de aviso dentro do app do
          cliente (uma empresa ou a base toda). masterOnly: nao e delegavel a
          vendedor-admin hoje. A RLS ja aceita delegar pela permissao
          `admin_avisos` quando o CEO quiser. */}
      <Route path="/admin/avisos" element={<AdminScreenRoute screenKey="admin_avisos" masterOnly><AdminNotices /></AdminScreenRoute>} />
      <Route path="/admin/estatisticas" element={<AdminScreenRoute screenKey="admin_estatisticas" masterOnly><AdminEstatisticas /></AdminScreenRoute>} />
      {/* A tela de monitoramento do banco virou a aba "Banco de dados" de
          /admin/estatisticas. A rota antiga continua VIVA como redirect (não
          como segunda cópia da tela): links e favoritos do CEO não quebram, e
          não ficam duas telas iguais divergindo com o tempo. */}
      <Route path="/admin/monitoramento" element={<Navigate to="/admin/estatisticas?aba=banco" replace />} />
      {localizedAppRoutes('changelog', <Changelog />)}
      <Route path="/tutoriais" element={<Navigate to="/domiflix" replace />} />
      <Route path="/tutoriais/:titleId" element={<Navigate to="/domiflix" replace />} />
      <Route path="/tutorials" element={<Navigate to="/domiflix" replace />} />
    </Route>

    {/* Domiflix — fullscreen layout próprio */}
    <Route
      element={
        <SubscriptionProtectedRoute>
          <div className="domiflix-app min-h-screen">
            <DomiflixLayout />
          </div>
        </SubscriptionProtectedRoute>
      }
    >
      <Route path="/domiflix" element={<DomiflixHome />} />
      <Route path="/domiflix/minha-lista" element={<DomiflixMinhaLista />} />
      <Route path="/domiflix/perfil" element={<DomiflixAvatarPicker />} />
      <Route path="/domiflix/:titleSlug" element={<DomiflixTitle />} />
    </Route>

    {/* Domiflix Player — rota dedicada tela cheia, sem layout (sem navbar /
        bottom nav / footer) para imersão total no vídeo. */}
    <Route
      path="/domiflix/assistir/:titleSlug/:episodeNumber"
      element={<SubscriptionProtectedRoute><DomiflixIntroGate /><DomiflixWatch /></SubscriptionProtectedRoute>}
    />
    <Route
      path="/domiflix/assistir/:titleSlug/:episodeNumber/:startSeconds"
      element={<SubscriptionProtectedRoute><DomiflixIntroGate /><DomiflixWatch /></SubscriptionProtectedRoute>}
    />

    {/* Legacy OS share link: /:uuid -> /os-tecnico/:uuid?modo=cliente */}
    <Route path="/:osId" element={<OSRedirect />} />

    {/* Catch-all */}
    <Route path="*" element={<NotFound />} />
  </Routes>
  </React.Suspense>
);

// Redirect legacy OS share links (/:uuid) to /os-tecnico/:uuid?modo=cliente
function OSRedirect() {
  const { osId } = useParams();
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(osId || '');
  if (isUUID) {
    return <Navigate to={`/os-tecnico/${osId}?modo=cliente`} replace />;
  }
  return <NotFound />;
}

// Back-compat: link antigo /questionarios/:id redireciona pro novo /checklists/:id preservando o id.
function RedirectQuestionariosToChecklists() {
  const { id } = useParams();
  return <Navigate to={`/checklists/${id}`} replace />;
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />


        <BrowserRouter>
          <OfflineIndicator />
          <PageTitleUpdater />
          <HtmlLangManager />
          <ViewportManager />
          <StrayDropGuard />
          <AuthProvider>
            <AppLocaleProvider>
              <UsageTracker />
              <SwipeBackProvider>
                <OverlayCoordinatorProvider>
                  <FiscalExportProvider>
                  <TermsOfServiceWrapper>
                  <AppRoutes />
                  </TermsOfServiceWrapper>
                  <FiscalExportProgressBar />
                  </FiscalExportProvider>
                </OverlayCoordinatorProvider>
              </SwipeBackProvider>
            </AppLocaleProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
