import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobilePillTabs } from "@/components/mobile/MobilePillTabs";
import { hexToRgbTriplet, idealForeground } from "@/lib/colorContrast";

type AccentStyle = React.CSSProperties & {
  [variable: `--${string}`]: string | number | undefined;
};

export interface SettingsTab {
  value: string;
  label: string;
  icon: LucideIcon;
  group?: string;
  /** Texto menor abaixo do label (ex: saldo da conta). Desktop. */
  sublabel?: string;
  /** Versão compacta do sublabel pra pill no mobile (fallback: sublabel). */
  mobileSublabel?: string;
  /** Slot à direita da aba (ex: menu de 3 pontinhos). Só no desktop; aparece no hover/active. */
  rightElement?: React.ReactNode;
  /**
   * Cor própria da aba (ex: cor da conta financeira). Quando presente, o ativo
   * e o hover usam essa cor de forma SUTIL (fundo translúcido + texto/indicador
   * na cor) em vez do primary. Opt-in: abas sem `accentColor` seguem o padrão.
   */
  accentColor?: string;
  /**
   * Quando true (e com `accentColor`), o ativo/hover usa o estilo do EcoSistema:
   * fundo SATURADO na cor da conta + texto e ícone BRANCOS. Opt-in — sem isso,
   * `accentColor` mantém o estilo sutil e abas sem cor mantêm o primary.
   */
  useColorBackground?: boolean;
}

interface SettingsSidebarLayoutProps {
  tabs: SettingsTab[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  children: React.ReactNode;
  /** Ações da tela alinhadas à direita da navegação underline. Só no desktop. */
  actions?: React.ReactNode;
  /** Conteúdo fixo no rodapé do sidebar (ex: botões "Nova Conta"/"Novo Cartão"). Só no desktop. */
  sidebarFooter?: React.ReactNode;
  /**
   * Conteúdo renderizado logo ABAIXO do último item de um grupo (chave = nome do
   * grupo). Ex: botão "+ Nova Conta" ao fim do grupo "Contas Bancárias". Só no
   * desktop. Opt-in — grupos sem entrada aqui não mudam.
   */
  groupFooters?: Record<string, React.ReactNode>;
  /**
   * Nomes de grupos que devem aparecer SEMPRE no sidebar, mesmo sem nenhuma aba
   * (ex: o grupo "Cartões" precisa exibir seu rótulo + footer "+ Novo Cartão"
   * ainda que o tenant não tenha cartão). Grupos ausentes são anexados ao fim,
   * na ordem da prop, com `items` vazio (renderiza só o rótulo + groupFooters).
   * Só no desktop. Opt-in — sem a prop, o layout se comporta como antes.
   */
  placeholderGroups?: string[];
  /**
   * `underline` (padrão): barra horizontal no topo, com rolagem quando faltar
   * espaço. É a subnavegação canônica das telas de gestão.
   * `sidebar`: exceção explícita para navegação hierárquica que realmente
   * dependa de grupos, cores por item ou rodapés dentro do menu.
   */
  variant?: 'sidebar' | 'underline';
  /**
   * No mobile, usa apenas o gesto de rolagem horizontal e oculta os botões
   * laterais de navegação. Útil em modais estreitos, onde as setas roubariam
   * espaço dos rótulos das seções.
   */
  mobileNativeScroll?: boolean;
}

export function SettingsSidebarLayout({
  tabs,
  activeTab,
  onTabChange,
  children,
  actions,
  sidebarFooter,
  groupFooters,
  placeholderGroups,
  variant = 'underline',
  mobileNativeScroll = false,
}: SettingsSidebarLayoutProps) {
  const isMobile = useIsMobile();

  const groupedTabs = tabs.reduce<{ group: string; items: SettingsTab[] }[]>((acc, tab) => {
    const groupName = tab.group || '';
    const existing = acc.find(g => g.group === groupName);
    if (existing) {
      existing.items.push(tab);
    } else {
      acc.push({ group: groupName, items: [tab] });
    }
    return acc;
  }, []);

  // Grupos placeholder (opt-in): garante que rótulo + footer de um grupo apareçam
  // mesmo sem nenhuma aba. Anexa ao fim, na ordem da prop, só os ausentes.
  if (placeholderGroups) {
    for (const name of placeholderGroups) {
      if (!groupedTabs.some(g => g.group === name)) {
        groupedTabs.push({ group: name, items: [] });
      }
    }
  }

  if (isMobile) {
    // Mobile: segmented control via MobilePillTabs (grupos achatados).
    return (
      <div className="space-y-4">
        <MobilePillTabs
          variant="underline"
          level={variant === 'underline' ? 'screen' : 'section'}
          className={cn(
            variant === 'underline' && '[&_[aria-selected=true]]:font-bold',
            mobileNativeScroll && '[&>button]:hidden',
          )}
          tabs={tabs.map((t) => ({ value: t.value, label: t.label, icon: <t.icon className="h-4 w-4 shrink-0" />, sublabel: t.mobileSublabel ?? t.sublabel, accentColor: t.accentColor, useColorBackground: t.useColorBackground }))}
          activeTab={activeTab}
          onTabChange={onTabChange}
        />
        <div>{children}</div>
      </div>
    );
  }

  // Abas da TELA em barra horizontal: mesma navegação do resto do sistema.
  if (variant === 'underline') {
    return (
      <div className="space-y-6">
        <MobilePillTabs
          variant="underline"
          level="screen"
          className="mx-0 [&_[aria-selected=true]]:font-bold"
          tabs={tabs.map((tab) => {
            const Icon = tab.icon;
            return {
              value: tab.value,
              label: tab.label,
              icon: <Icon className="h-4 w-4 shrink-0" />,
              sublabel: isMobile ? tab.mobileSublabel ?? tab.sublabel : tab.sublabel,
            };
          })}
          activeTab={activeTab}
          onTabChange={onTabChange}
          actions={actions}
        />
        <div className="min-w-0">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex gap-6 min-h-[600px]">
      <nav className="w-56 flex-shrink-0">
        <div className="sticky top-6 space-y-4">
          {groupedTabs.map((group, gi) => (
            <div key={group.group || gi}>
              {group.group && (
                <p className="px-3 mb-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {group.group}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((tab) => {
                  const IconComponent = tab.icon;
                  const isActive = activeTab === tab.value;
                  const rgb = hexToRgbTriplet(tab.accentColor);
                  const accented = !!rgb;
                  // EcoSistema style (opt-in): ativo/hover = fundo SATURADO na cor
                  // da conta + texto/ícone BRANCOS. Sem `useColorBackground`,
                  // `accentColor` segue o estilo sutil de sempre.
                  const colorBg = accented && !!tab.useColorBackground;

                  // Estilo da aba acentuada:
                  // - colorBg (saturado): ativo = bg cheio + branco; hover via classes.
                  // - sutil: ativo = bg translúcido + texto na cor; hover bem leve.
                  // - sem cor: primary de sempre.
                  const accentStyle: AccentStyle = colorBg
                    ? {
                        '--tab-accent': `rgb(${rgb})`,
                        // Texto contrastante calculado pela luminância da cor da
                        // conta (evita branco-no-branco quando a cor é clara).
                        '--tab-accent-fg': idealForeground(tab.accentColor),
                        backgroundColor: isActive ? `rgb(${rgb})` : undefined,
                        color: isActive ? 'var(--tab-accent-fg)' : undefined,
                      }
                    : accented
                    ? {
                        '--tab-accent': `rgb(${rgb})`,
                        '--tab-accent-active-bg': `rgba(${rgb}, 0.16)`,
                        '--tab-accent-hover-bg': `rgba(${rgb}, 0.08)`,
                        backgroundColor: isActive ? `rgba(${rgb}, 0.16)` : undefined,
                        color: isActive ? `rgb(${rgb})` : undefined,
                      }
                    : {};

                  return (
                    <div
                      key={tab.value}
                      style={accentStyle}
                      className={cn(
                        "group/tab relative w-full flex items-center gap-3 px-3 py-2 text-[13px] font-normal rounded-lg transition-all duration-200 text-left cursor-pointer",
                        colorBg
                          ? isActive
                            ? "font-medium shadow-sm"
                            : "text-muted-foreground hover:font-medium hover:[background-color:var(--tab-accent)] hover:[color:var(--tab-accent-fg)]"
                          : accented
                          ? isActive
                            ? "font-medium shadow-sm"
                            : "text-muted-foreground hover:font-medium hover:[background-color:var(--tab-accent-hover-bg)] hover:[color:var(--tab-accent)]"
                          : isActive
                          ? "bg-primary text-primary-foreground shadow-sm font-medium"
                          // Hover usa o MESMO preenchimento cheio do ativo (padrão
                          // EcoSistema): fundo primary saturado + texto branco. Um
                          // hover dessaturado (ex: bg-primary/15) fica com baixo
                          // contraste e parece item desabilitado — decisão do CEO.
                          : "text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:font-medium"
                      )}
                      onClick={() => onTabChange(tab.value)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTabChange(tab.value); } }}
                    >
                      {/* Indicador vertical na cor da conta (só no estilo sutil). */}
                      {accented && !colorBg && isActive && (
                        <span
                          className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-full"
                          style={{ backgroundColor: `rgb(${rgb})` }}
                        />
                      )}
                      <IconComponent className="h-4 w-4 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <span className="block leading-tight">{tab.label}</span>
                        {tab.sublabel && (
                          <span
                            // No estilo colorBg, o sublabel herda a cor contrastante
                            // do pai (var --tab-accent-fg, setada no ativo e no hover)
                            // e só aplica opacidade — sem branco hardcoded.
                            style={colorBg && isActive ? { opacity: 0.85 } : undefined}
                            className={cn(
                              "block truncate text-[11px] leading-tight tabular-nums",
                              colorBg
                                ? isActive ? "" : "text-muted-foreground/80 group-hover/tab:[color:var(--tab-accent-fg)] group-hover/tab:opacity-85"
                                : accented
                                ? isActive ? "opacity-80" : "text-muted-foreground/80"
                                : isActive ? "text-primary-foreground/80" : "text-muted-foreground/80 group-hover/tab:text-primary-foreground/80"
                            )}
                          >
                            {tab.sublabel}
                          </span>
                        )}
                      </div>
                      {tab.rightElement && (
                        <div
                          className={cn(
                            "flex-shrink-0 transition-opacity",
                            isActive ? "opacity-100" : "opacity-0 group-hover/tab:opacity-100"
                          )}
                        >
                          {tab.rightElement}
                        </div>
                      )}
                    </div>
                  );
                })}
                {/* Footer do grupo (ex: "+ Nova Conta" ao fim das Contas Bancárias). */}
                {groupFooters?.[group.group] && (
                  <div className="pt-1">{groupFooters[group.group]}</div>
                )}
              </div>
            </div>
          ))}
          {sidebarFooter && <div className="pt-1">{sidebarFooter}</div>}
        </div>
      </nav>
      <div className="flex-1 min-w-0">
        {children}
      </div>
    </div>
  );
}
