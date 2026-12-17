// Pixel da Meta ("Dominex - site") — carregado SOB DEMANDA e SÓ no site público.
//
// Mesmo princípio da tag do Google Ads (src/lib/gtag.ts): o index.html é o shell
// de tudo, inclusive do app logado, e a navegação de cliente pagante dentro da
// plataforma não tem motivo nenhum pra sair daqui. O pixel é montado por
// <MetaPixel /> nos layouts públicos (PublicMarketingLayout e
// LocalizedMarketingLayout em App.tsx); o AppLayout nunca monta.
//
// Cuidados de SPA (o script continua na memória depois do login, porque a
// navegação até /dashboard é client-side):
//   • `disablePushState = true`: o fbevents.js, por padrão, dispara PageView
//     sozinho a cada history.pushState. Sem isso, toda tela do app logado
//     visitada depois do cadastro/login iria pra Meta.
//   • `autoConfig` desligado: sem coleta automática de cliques/metadados.
//   • PageView é disparado À MÃO, só em rota pública elegível (isMetaPixelRoute).
//
// Eventos:
//   • PageView — cada rota pública (troca de rota na SPA inclusive);
//   • CompleteRegistration — só depois que o servidor confirmou a empresa
//     criada (Registration.tsx onSuccess), uma vez por cadastro, com eventID
//     `cadastro_<empresaId>` (deduplicação futura com a API de Conversões);
//   • Contact — clique no float do WhatsApp.
//
// Silencioso por desenho: medição de anúncio nunca quebra o site nem o cadastro.

export const META_PIXEL_ID = '1496559592676165';

const SCRIPT_ID = 'meta-pixel-fbevents';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
  disablePushState?: boolean;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

/** Rotas públicas onde o pixel NÃO entra mesmo estando no layout público:
 *  login e redefinição de senha são porta de entrada de cliente que já paga. */
const EXCLUDED_PUBLIC_SEGMENTS = new Set(['login', 'reset-password']);
const LOCALE_PREFIXES = new Set(['en', 'es', 'fr']);

export function isMetaPixelRoute(pathname: string): boolean {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length && LOCALE_PREFIXES.has(parts[0])) parts.shift();
  return !(parts.length && EXCLUDED_PUBLIC_SEGMENTS.has(parts[0]));
}

/** Injeta o fbevents.js uma única vez (idempotente; no-op fora do browser/SSG). */
export function loadMetaPixel(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.fbq) return;

  // Equivalente ao snippet oficial, sem o PageView automático do snippet.
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;

  fbq.disablePushState = true;
  fbq('set', 'autoConfig', false, META_PIXEL_ID);
  fbq('init', META_PIXEL_ID);

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
  }
}

function call(...args: unknown[]): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    window.fbq(...args);
  } catch {
    // medição nunca atrapalha o fluxo do usuário
  }
}

export function trackMetaPageView(): void {
  call('track', 'PageView');
}

export function trackMetaContact(): void {
  call('track', 'Contact');
}

const sentRegistrationEvents = new Set<string>();

/** Telefone no formato da Meta (dígitos com DDI). Só Brasil: nos outros
 *  países o formulário não garante o DDI, e telefone errado só piora o match. */
function normalizePhoneForMatching(phone: string, countryCode: string): string | undefined {
  if (countryCode !== 'BR') return undefined;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) return digits;
  return undefined;
}

/**
 * Cadastro concluído (empresa criada no servidor). Uma vez por empresa.
 *
 * Correspondência avançada: só e-mail e telefone, normalizados. O fbevents.js
 * aplica SHA-256 no navegador antes de enviar; CNPJ, nome e empresa nunca vão.
 */
export function trackMetaCompleteRegistration(params: {
  companyId: string;
  email?: string;
  phone?: string;
  countryCode?: string;
}): void {
  const eventID = `cadastro_${params.companyId}`;
  if (!params.companyId || sentRegistrationEvents.has(eventID)) return;
  sentRegistrationEvents.add(eventID);

  const userData: Record<string, string> = {};
  const email = params.email?.trim().toLowerCase();
  if (email) userData.em = email;
  const phone = params.phone ? normalizePhoneForMatching(params.phone, params.countryCode ?? 'BR') : undefined;
  if (phone) userData.ph = phone;
  if (Object.keys(userData).length) call('init', META_PIXEL_ID, userData);

  call('track', 'CompleteRegistration', {}, { eventID });
}
