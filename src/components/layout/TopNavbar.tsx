import React, { memo, useState, type ComponentType } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Calendar,
  Users,
  Package,
  DollarSign,
  FileText,
  TicketPercent,
  Settings as SettingsIcon,
  User,
  TrendingUp,
  ListFilter,
  Wrench,
  ChevronDown,
  ChevronsUpDown,
  Briefcase,
  CreditCard,
  Gift,
  Building2,
  Map,
  Target,
  FolderOpen,
  Boxes,
  ScrollText,
  LogOut,
  Sun,
  Moon,
  HelpCircle,
  Clapperboard,
  Handshake,
  Video,
  Crown,
  FolderKanban,
  KanbanSquare,
  Store,
  ShoppingCart,
  History as HistoryIcon,
  BarChart3,
  Megaphone,
  ListOrdered,
  PackageCheck,
} from 'lucide-react';
import { AreaTecnicoIcon, OperacionalIcon } from '@/components/icons/MenuIcons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n';
import { localizeAppPath } from '@/lib/i18n/appRouteSlugs';
import { translateMenuLabel } from '@/components/layout/shellLabels';
import { useCompanyModules, type ModuleCode } from '@/hooks/useCompanyModules';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { useWhiteLabel } from '@/hooks/useWhiteLabel';
import { useLogoInk } from '@/hooks/useLogoInk';
import { getContrastingLogoSurfaceTone } from '@/utils/logoInk';
import { HelpCenterDrawer } from '@/components/layout/HelpCenterDrawer';
import { AccountSwitcherDropdown } from '@/components/account-switcher/AccountSwitcherDropdown';
import { NotificationsBell } from '@/components/notifications/NotificationsBell';
import { AdminNotificationBell } from '@/components/admin/AdminNotificationBell';
import { getCompanyWhatsAppNumber } from '@/components/landing/whatsappNumbers';
import { cn } from '@/lib/utils';
import { fiscalNavigationItem } from '@/config/fiscalNavigation';

interface MenuItem {
  title: string;
  icon: ComponentType<{ className?: string }>;
  path?: string;
  screenKey?: string;
  screenKeys?: string[];
  moduleKey?: ModuleCode;
  children?: { title: string; icon: ComponentType<{ className?: string }>; path: string; screenKey?: string; screenKeys?: string[]; moduleKey?: ModuleCode; requiresPdvCounter?: boolean }[];
}

const tenantMenuItems: MenuItem[] = [
  { title: 'Dashboard', icon: LayoutDashboard, path: '/dashboard', screenKey: 'screen:dashboard' },
  { title: 'Agenda', icon: Calendar, path: '/agenda', screenKey: 'screen:schedule' },
  {
    title: 'Operacional',
    icon: OperacionalIcon,
    children: [
      { title: 'Ordens de Serviço', icon: ClipboardList, path: '/ordens-servico', screenKey: 'screen:service_orders' },
      { title: 'Área do Técnico™', icon: AreaTecnicoIcon, path: '/area-tecnico', screenKey: 'screen:technician_tools' },
      { title: 'Mapa e Rastreamento', icon: Map, path: '/mapa-ao-vivo', screenKey: 'screen:tracking' },
    ],
  },
  { title: 'Orçamentos', icon: FileText, path: '/orcamentos', screenKey: 'screen:quotes' },
  {
    title: 'Gestão',
    icon: FolderOpen,
    children: [
      { title: 'Serviços', icon: Wrench, path: '/servicos', screenKey: 'screen:services' },
      { title: 'Clientes e Fornecedores', icon: Users, path: '/clientes', screenKey: 'screen:customers' },
      { title: 'Equipamentos', icon: Boxes, path: '/equipamentos', screenKey: 'screen:equipment' },
      { title: 'Contratos', icon: ScrollText, path: '/contratos', screenKey: 'screen:contracts' },
      { title: 'Funcionários', icon: Briefcase, path: '/funcionarios', screenKey: 'screen:employees', moduleKey: 'rh' },
      { title: 'Estoque', icon: Package, path: '/estoque', screenKey: 'screen:inventory' },
    ],
  },
  // ── PDV e Loja (add-on pago `pdv`) ──────────────────────────────────────────
  // ⚠️ ESPELHA o `tenantMenuItems` de `SidebarMenuContent.tsx`. Esta é a nav
  // HORIZONTAL (preferência do usuário em Configurações): item que só existe no
  // sidebar fica invisível pra quem escolheu a barra de cima.
  // Orçamentos e Expedição aparecem somente no modo balcão e respeitam
  // permissões próprias. "Caixa" (/pdv) é o PAINEL; a venda (/pdv/venda) é
  // sub-tela sem item de menu — ver o sidebar.
  {
    title: 'PDV (Loja)',
    icon: Store,
    moduleKey: 'pdv',
    children: [
      { title: 'Caixa', icon: ShoppingCart, path: '/pdv', screenKey: 'screen:pdv', moduleKey: 'pdv' },
      { title: 'Orçamentos', icon: ClipboardList, path: '/pdv/pre-pedidos', screenKeys: ['screen:pdv', 'screen:pdv_orders'], moduleKey: 'pdv', requiresPdvCounter: true },
      { title: 'Pedidos', icon: ListOrdered, path: '/pdv/pedidos', screenKey: 'screen:pdv_orders', moduleKey: 'pdv' },
      { title: 'Expedição', icon: PackageCheck, path: '/pdv/expedicao', screenKey: 'screen:pdv_dispatch', moduleKey: 'pdv', requiresPdvCounter: true },
      { title: 'Estoque da loja', icon: Package, path: '/pdv/estoque', screenKey: 'screen:inventory', moduleKey: 'pdv' },
      { title: 'Histórico de Caixa', icon: HistoryIcon, path: '/pdv/caixas', screenKey: 'screen:pdv_cash_history', moduleKey: 'pdv' },
      { title: 'Relatórios da Loja', icon: BarChart3, path: '/pdv/relatorios', screenKey: 'screen:pdv_reports', moduleKey: 'pdv' },
      { title: 'Cupons promocionais', icon: TicketPercent, path: '/pdv/cupons', screenKey: 'screen:pdv_settings', moduleKey: 'pdv' },
      { title: 'Configurações do PDV (Loja)', icon: SettingsIcon, path: '/pdv/configuracoes', screenKey: 'screen:pdv_settings', moduleKey: 'pdv' },
    ],
  },
  // Os dois são quadros Kanban e andam juntos (um projeto AGRUPA funis), mas
  // continuam telas separadas de propósito: `screen:projects` é permissão
  // própria, então dá pra liberar Projetos pro pessoal de obra sem abrir a
  // carteira comercial. O grupo só deixa o parentesco óbvio no menu.
  // Régua do CEO, 2026-10-17.
  {
    title: 'CRM e Projetos',
    icon: KanbanSquare,
    children: [
      { title: 'CRM/Kanban', icon: ListFilter, path: '/crm', screenKey: 'screen:crm', moduleKey: 'crm' },
      { title: 'Projetos', icon: FolderKanban, path: '/projetos', screenKey: 'screen:projects', moduleKey: 'crm' },
    ],
  },
  { title: 'Financeiro', icon: DollarSign, path: '/financeiro', screenKey: 'screen:finance' },
  fiscalNavigationItem,
];

const adminMenuItems: (MenuItem & { masterOnly?: boolean })[] = [
  { title: 'Dashboard', icon: LayoutDashboard, path: '/admin/dashboard', screenKey: 'admin_dashboard' },
  { title: 'CRM/Tarefas', icon: Target, path: '/admin/crm', screenKey: 'admin_crm' },
  { title: 'Empresas', icon: Building2, path: '/admin/empresas', screenKey: 'admin_empresas' },
  { title: 'Equipe', icon: Briefcase, path: '/admin/vendedores', screenKey: 'admin_vendedores' },
  { title: 'Afiliados', icon: Handshake, path: '/admin/afiliados', screenKey: 'admin_afiliados' },
  { title: 'Indicações', icon: Gift, path: '/admin/indicacoes', screenKey: 'admin_financeiro', masterOnly: true },
  { title: 'Financeiro', icon: DollarSign, path: '/admin/financeiro', screenKey: 'admin_financeiro' },
  { title: 'Avisos e NPS', icon: Megaphone, path: '/admin/avisos', screenKey: 'admin_avisos', masterOnly: true },
  { title: 'Domiflix', icon: Clapperboard, path: '/admin/domiflix', masterOnly: true },
];

// WhatsApp oficial único da Dominex.
const getWhatsAppSupportUrl = () => `https://wa.me/${getCompanyWhatsAppNumber()}`;

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

/**
 * Barra de navegação superior (modo alternativo do desktop).
 *
 * Diferente do Sidebar:
 * - Itens com submenu viram DropdownMenu na barra (hover-open).
 * - Logo full à esquerda, perfil + menu de conta à direita.
 * - O AccountSwitcher (multi-conta) aparece dentro do dropdown do perfil (não inline na barra).
 * - Visível em lg: (≥1024px). Abaixo disso, o header mobile entra em ação.
 */
export const TopNavbar = memo(() => {
  const { user, profile, roles, hasScreenAccess, hasAdminScreenAccess, isAdminUser, linkedAffiliateId, signOut } = useAuth();
  // Afiliado é parceiro externo: não é `isAdminUser`, mas também não tem tela
  // de tenant nenhuma. Renderiza o menu admin, que o filtro reduz a "Afiliados".
  const showAdminMenu = isAdminUser || !!linkedAffiliateId;
  const { hasModule, hasScreen } = useCompanyModules();
  const { locale } = useAppLocaleContext();
  const shellT = MESSAGES[locale].app.shell;
  const accountT = shellT.account;
  const tMenu = (title: string) => translateMenuLabel(title, shellT);
  const L = (path: string) => localizeAppPath(path, locale);
  const { logoUrl, defaultLogoDark, defaultLogoWhite, isLoading: logoLoading } = useWhiteLabel();
  // A mesma arte atende barra clara e escura; sua tinta define o contraste da
  // faixa inteira do menu, sem criar uma placa local ao redor da imagem.
  const logoInk = useLogoInk(logoUrl);
  const location = useLocation();
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });
  const logoSurfaceTone = logoUrl
    ? getContrastingLogoSurfaceTone(logoInk) ?? undefined
    : undefined;

  const applyTheme = (next: 'light' | 'dark') => {
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    localStorage.setItem('theme', next);
  };

  const isSuperAdmin = roles.includes('super_admin');
  const isCompanyAdmin = roles.includes('admin');

  const { settings } = useCompanySettings();
  const filterByAccess = <T extends { screenKey?: string; screenKeys?: string[]; moduleKey?: ModuleCode; requiresPdvCounter?: boolean }>(items: T[]): T[] => {
    return items.filter((item) => {
      if (item.screenKey && !hasScreenAccess(item.screenKey)) return false;
      if (item.screenKey && !hasScreen(item.screenKey)) return false;
      if (item.screenKeys && !item.screenKeys.some((key) => hasScreenAccess(key) && hasScreen(key))) return false;
      if (item.moduleKey && !hasModule(item.moduleKey)) return false;
      if (item.requiresPdvCounter && settings?.pdv_mode !== 'balcao') return false;
      return true;
    });
  };

  const filteredAdminMenu = isSuperAdmin
    ? adminMenuItems
    : adminMenuItems.filter((item) => !item.masterOnly && item.screenKey && hasAdminScreenAccess(item.screenKey));

  const visibleItems = showAdminMenu
    ? filteredAdminMenu
    : filterByAccess(tenantMenuItems)
        .map((item) => (item.children ? { ...item, children: filterByAccess(item.children) } : item))
        .filter((item) => !item.children || item.children.length > 0);

  const profileName = profile?.full_name?.trim() || user?.email?.split('@')[0] || shellT.defaultUserName;
  const initials = profileName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';

  const isSubmenuActive = (children?: MenuItem['children']) =>
    children?.some((c) => {
      if (!c.path) return false;
      const lp = localizeAppPath(c.path, locale);
      return location.pathname === lp || location.pathname.startsWith(lp + '/');
    }) ?? false;

  // Home do painel admin = Empresas (alinhado ao destino pós-login); cai no
  // primeiro item acessível se o usuário não tiver acesso a Empresas.
  const adminHomePath =
    filteredAdminMenu.find((m) => m.path === '/admin/empresas')?.path ??
    filteredAdminMenu[0]?.path ??
    '/admin/empresas';
  const logoTarget = showAdminMenu ? adminHomePath : L('/dashboard');

  return (
    <>
      <TooltipProvider delayDuration={200}>
        <header
          data-nav-surface
          data-tenant-logo-surface={logoSurfaceTone}
          className="tenant-logo-surface hidden lg:flex h-14 items-center justify-between border-b border-border bg-background px-4 text-foreground transition-colors duration-300"
        >
          <div className="flex items-center gap-6 min-w-0 flex-1">
            {logoLoading ? (
              <div className="h-7 w-28 rounded bg-muted animate-pulse shrink-0" />
            ) : logoUrl ? (
              <span className="flex shrink-0 items-center">
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="max-h-9 w-auto shrink-0 cursor-pointer object-contain"
                  onClick={() => navigate(logoTarget)}
                />
              </span>
            ) : (
              <>
                <img
                  src={defaultLogoDark}
                  alt="Dominex"
                  className="h-7 shrink-0 cursor-pointer dark:hidden"
                  onClick={() => navigate(logoTarget)}
                />
                <img
                  src={defaultLogoWhite}
                  alt="Dominex"
                  className="h-7 shrink-0 cursor-pointer hidden dark:block"
                  onClick={() => navigate(logoTarget)}
                />
              </>
            )}

            <nav className="flex items-center gap-1">
              {visibleItems.map((item) => {
                if (item.children) {
                  const visibleSubmenu = filterByAccess(item.children);
                  if (visibleSubmenu.length === 0) return null;
                  const hasActiveSubmenu = isSubmenuActive(visibleSubmenu);

                  return (
                    <DropdownMenu key={item.title}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className={cn(
                            'nav-indicator h-10 px-3 text-[13px] font-semibold gap-1.5 transition-colors group text-foreground',
                            hasActiveSubmenu && 'nav-indicator-active',
                            'hover:bg-primary hover:text-primary-foreground',
                            'data-[state=open]:bg-primary data-[state=open]:text-primary-foreground',
                            hasActiveSubmenu && 'bg-primary text-primary-foreground'
                          )}
                        >
                          <item.icon className="h-4 w-4" />
                          {tMenu(item.title)}
                          <ChevronDown className="h-3 w-3 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" sideOffset={8} data-nav-surface className="min-w-[200px]">
                        {visibleSubmenu.map((child) => (
                          <DropdownMenuItem
                            key={child.path}
                            onClick={() => navigate(L(child.path))}
                            className={cn(
                              'cursor-pointer flex items-center gap-2.5 px-3 py-2 text-[13px]',
                              'hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground',
                              location.pathname === L(child.path) && 'bg-primary/10 font-medium'
                            )}
                          >
                            <child.icon className="h-4 w-4 shrink-0" />
                            <span>{tMenu(child.title)}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  );
                }

                return (
                  <NavLink
                    key={item.path}
                    to={L(item.path!)}
                      end={item.path === '/pdv'}
                    className={({ isActive }) =>
                      cn(
                        'nav-indicator inline-flex items-center justify-center h-10 px-3 text-[13px] font-semibold rounded-md transition-colors gap-1.5 text-foreground',
                        isActive && 'nav-indicator-active',
                        'hover:bg-primary hover:text-primary-foreground',
                        isActive && 'bg-primary text-primary-foreground'
                      )
                    }
                  >
                    <item.icon className="h-4 w-4" />
                    {tMenu(item.title)}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* User Menu — padrão EcoSistema.
              Trigger = botão retangular (avatar + nome em 2xl + chevron).
              DENTRO do dropdown, AccountSwitcher no TOPO (card horizontal
              envolvido pelo wrapper inline) — click expande revelando outras
              contas. Botão Sair FORA do dropdown ao lado, com Tooltip. */}
          <div className="flex items-center gap-1 shrink-0">
            {isAdminUser ? <AdminNotificationBell /> : <NotificationsBell />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-nav-surface
                  className="flex items-center gap-2 rounded-xl border border-border/60 hover:bg-muted/60 transition-colors text-left px-2 py-1.5 2xl:max-w-[240px] text-foreground"
                  aria-label={accountT.accountMenuAria}
                >
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarImage src={profile?.avatar_url || undefined} alt={profileName} />
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  {/* Texto (nome + email) só aparece em telas ≥2xl (1536px).
                      Em notebooks típicos (1280-1440), trigger fica compacto
                      pra não colidir com os itens do menu central. */}
                  <div className="min-w-0 flex-1 overflow-hidden hidden 2xl:block">
                    <p className="text-[13px] font-semibold truncate text-foreground leading-tight">
                      {profileName.split(' ').slice(0, 2).join(' ')}
                    </p>
                    {user?.email && (
                      <p className="text-[10px] text-muted-foreground truncate leading-tight mt-0.5">
                        {user.email}
                      </p>
                    )}
                  </div>
                  <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} data-nav-surface className="w-80 z-50 p-1.5">
                {/* Card horizontal no TOPO — expansão INLINE via AccountSwitcherDropdown */}
                <AccountSwitcherDropdown>
                  <div
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 rounded-md transition-colors text-left cursor-pointer"
                    aria-label={accountT.switchAccountAria}
                  >
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarImage src={profile?.avatar_url || undefined} alt={profileName} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-[13px] font-semibold text-foreground truncate leading-tight">
                          {profileName.split(' ').slice(0, 2).join(' ')}
                        </p>
                        {isCompanyAdmin && !isSuperAdmin && (
                          <Badge className="bg-green-600 hover:bg-green-600 text-white font-semibold text-[10px] px-1.5 py-0 gap-1 inline-flex">
                            <Crown className="h-2.5 w-2.5" />
                            MASTER
                          </Badge>
                        )}
                        {isSuperAdmin && (
                          <Badge className="bg-red-600 hover:bg-red-600 text-white font-semibold text-[10px] px-1.5 py-0">
                            ADMIN
                          </Badge>
                        )}
                      </div>
                      {user?.email && (
                        <p className="text-[11px] text-muted-foreground truncate leading-tight mt-0.5">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </AccountSwitcherDropdown>

                <DropdownMenuSeparator />

                {!isAdminUser && (
                  <>
                    <DropdownMenuItem
                      onClick={() => navigate(L('/perfil'))}
                      className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground"
                    >
                      <User className="h-5 w-5 mr-3 shrink-0" />
                      {accountT.profile}
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => navigate(L('/assinatura'))}
                      className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground"
                    >
                      <CreditCard className="h-5 w-5 mr-3 shrink-0" />
                      {accountT.subscription}
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      data-testid="profile-menu-referral"
                      onClick={() => navigate(L('/indique-e-ganhe'))}
                      className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-emerald-600 focus:text-white hover:!bg-emerald-600 hover:!text-white"
                    >
                      <Gift className="h-5 w-5 mr-3 shrink-0" />
                      {accountT.referral}
                    </DropdownMenuItem>

                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground data-[state=open]:bg-primary data-[state=open]:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground">
                        {theme === 'dark' ? <Moon className="h-5 w-5 mr-3 shrink-0" /> : <Sun className="h-5 w-5 mr-3 shrink-0" />}
                        {accountT.theme}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                        <DropdownMenuSubContent className="w-40 p-1.5">
                          <DropdownMenuItem
                            onClick={() => applyTheme('light')}
                            className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground"
                          >
                            <Sun className="h-5 w-5 mr-3 shrink-0" />
                            {accountT.themeLight}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => applyTheme('dark')}
                            className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground"
                          >
                            <Moon className="h-5 w-5 mr-3 shrink-0" />
                            {accountT.themeDark}
                          </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                    </DropdownMenuSub>
                  </>
                )}

                <DropdownMenuItem
                  onClick={() => navigate(isAdminUser ? '/admin/configuracoes' : L('/configuracoes'))}
                  className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground"
                >
                  <SettingsIcon className="h-5 w-5 mr-3 shrink-0" />
                  {accountT.settings}
                </DropdownMenuItem>

                {!isAdminUser && (
                  <>
                    <DropdownMenuSeparator />

                    {/* Tutoriais Domiflix — hover vermelho Netflix HARDCODED. */}
                    <DropdownMenuItem
                      onClick={() => navigate('/domiflix')}
                      className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-[#E50914] focus:text-white hover:!bg-[#E50914] hover:!text-white"
                    >
                      <Video className="h-5 w-5 mr-3 shrink-0" />
                      {accountT.tutorials}
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => setHelpOpen(true)}
                      className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-primary focus:text-primary-foreground hover:!bg-primary hover:!text-primary-foreground"
                    >
                      <HelpCircle className="h-5 w-5 mr-3 shrink-0" />
                      {accountT.helpCenter}
                    </DropdownMenuItem>

                    {/* Falar com o Suporte — hover verde WhatsApp HARDCODED. */}
                    <DropdownMenuItem
                      onClick={() => window.open(getWhatsAppSupportUrl(), '_blank')}
                      className="cursor-pointer text-[13px] font-semibold tracking-[0.01em] text-sidebar-foreground rounded-lg py-2.5 px-3 focus:bg-[#25D366] focus:text-white hover:!bg-[#25D366] hover:!text-white"
                    >
                      <WhatsAppIcon className="h-5 w-5 mr-3 shrink-0 fill-current" />
                      {accountT.support}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={signOut}
                  aria-label={accountT.logout}
                  className="shrink-0 h-8 w-8 flex items-center justify-center rounded-lg text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{accountT.logout}</TooltipContent>
            </Tooltip>
          </div>
        </header>
      </TooltipProvider>

      <HelpCenterDrawer open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
});

TopNavbar.displayName = 'TopNavbar';
