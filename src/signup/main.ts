// Página leve do /cadastro (entrada Vite separada: cadastro.html).
//
// Por quê: o /cadastro da SPA carregava o app inteiro (app-entry ~1,4 MB br)
// antes de mostrar o formulário; no navegador do Instagram em 4G a maioria
// desistia antes de ver a página. Aqui só entram o formulário, os pixels, a
// tag do Google e o float do WhatsApp. supabase-js só é baixado DEPOIS que a
// conta foi criada, para fazer o login e abrir o sistema.
//
// Fluxo curto (2 telas): nome, WhatsApp, e-mail, empresa → senha.
// Endereço, origem e segmento saíram do cadastro (origem vem da UTM; segmento
// e "como nos conheceu" são pedidos dentro do sistema no primeiro acesso).
// Links com condições comerciais (oferta, vendedor, plano, preço, Loja...)
// continuam no cadastro completo da SPA em /criar-conta.
import './signup.css';
import { captureAcquisitionAttribution, getAcquisitionAttribution } from '@/lib/acquisitionAttribution';
import { loadGoogleAdsTag, trackSignupConversion, trackWhatsAppLead } from '@/lib/gtag';
import {
  loadMetaPixel,
  trackMetaCompleteRegistration,
  trackMetaContact,
  trackMetaLead,
  trackMetaPageView,
  trackMetaSignupStep,
} from '@/lib/metaPixel';
import { resolveOriginKey } from '@/lib/originKey';
import { isPasswordStrong } from '@/lib/passwordStrength';
import { isValidBrazilianPhone } from '@/lib/phone-validation';
import { TERMS_VERSION } from '@/data/termsVersion';
import { hasLangCookie, detectLocale } from '@/lib/i18n/detectLocale';
import { DEFAULT_COUNTRY_CODE, getCountryDef, getCountryOptions, type CountryCode } from '@/lib/i18n/countries';
import { isLocaleCode, type LocaleCode } from '@/lib/i18n/locales';
import { COMPANY_WHATSAPP_NUMBER } from '@/components/landing/whatsappNumbers';
import { SIGNUP_COPY } from './i18n';
import {
  callFunction,
  clearLeadToken,
  createSellerReservation,
  currentUtm,
  isEmailTaken,
  leadToken,
  type SellerReservation,
} from './api';

// ── Rota, idioma e desvio para o cadastro completo ───────────────────────────
const parts = location.pathname.split('/').filter(Boolean);
const prefix = parts.length > 1 && isLocaleCode(parts[0]) ? parts[0] : null;
const locale: LocaleCode = prefix ?? 'pt-br';
const params = new URLSearchParams(location.search);

// Parâmetros de link comercial: quem chega com eles precisa das regras do
// cadastro completo (preço travado, plano, vendedor, oferta, Loja).
const FULL_FLOW_PARAMS = [
  'oferta', 'vendedor', 'tipo', 'plano', 'bloqueado', 'preco', 'ciclo',
  'dias', 'meses_promo', 'modulos', 'usuarios',
];
const nucleo = (params.get('nucleo') || '').toLowerCase();
const needsFullFlow = FULL_FLOW_PARAMS.some((key) => params.has(key))
  || (nucleo !== '' && !['services', 'servicos', 'serviços'].includes(nucleo));

function redirectTo(path: string): never {
  location.replace(path);
  throw new Error('redirect');
}

if (needsFullFlow) {
  redirectTo(`${prefix ? `/${prefix}` : ''}/criar-conta${location.search}`);
}

// Mesma régua do site: sem cookie de idioma, navegador en/es/fr vai para o
// /cadastro do idioma (pt-br fica sem prefixo).
if (!prefix && !hasLangCookie()) {
  const detected = detectLocale();
  if (detected !== 'pt-br') redirectTo(`/${detected}/cadastro${location.search}`);
}

const t = SIGNUP_COPY[locale];
document.title = t.pageTitle;
document.documentElement.lang = locale === 'pt-br' ? 'pt-BR' : locale;

// ── Medição ───────────────────────────────────────────────────────────────────
captureAcquisitionAttribution(location.search);
loadMetaPixel();
trackMetaPageView();
loadGoogleAdsTag();

const lastTouch = () => getAcquisitionAttribution()?.last_touch;
const originKey = () => resolveOriginKey(lastTouch()?.source ?? null, lastTouch()?.medium ?? null);

// ── Estado ────────────────────────────────────────────────────────────────────
const SIGNUP_SEGMENTS = new Set([
  'refrigeracao', 'eletrica', 'solar', 'telecom', 'cftv', 'construcao',
  'elevadores', 'limpeza', 'dedetizacao', 'ti_assistencia', 'outro',
]);
const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

let country: CountryCode = DEFAULT_COUNTRY_CODE;
let step: 1 | 2 = 1;
let submitting = false;
let leadId: string | null = null;
let leadSaving: Promise<void> | null = null;
let lastSavedSignature = '';
let seller: SellerReservation | null = null;
const reservation = createSellerReservation(true, (next) => { seller = next; });
reservation.restore();

// ── Markup (textos estáticos do dicionário; valores do usuário nunca viram HTML)
const loginHref = `${prefix ? `/${prefix}` : ''}/login`;
const privacyHref = `${prefix ? `/${prefix}` : ''}/privacidade`;
const termsHref = `${prefix ? `/${prefix}` : ''}/termos`;

const app = document.getElementById('app')!;
app.innerHTML = `
<main class="su-shell">
  <header class="su-brand">
    <img src="/logo-horizontal-verde.png" alt="Dominex" width="200" height="41" fetchpriority="high" />
    <p>${t.tagline}</p>
  </header>
  <section class="su-card" aria-labelledby="su-title">
    <h1 id="su-title">${t.title}</h1>
    <p class="su-sub">${t.subtitle}</p>
    <ol class="su-steps" aria-label="${t.stepData} / ${t.stepAccess}">
      <li data-step="1" class="is-active"><span>1</span>${t.stepData}</li>
      <li data-step="2"><span>2</span>${t.stepAccess}</li>
    </ol>
    <form id="su-form" novalidate>
      <div class="su-hp" aria-hidden="true">
        <label for="su-website">Website</label>
        <input id="su-website" name="website" tabindex="-1" autocomplete="off" />
      </div>
      <fieldset id="su-step1">
        <div class="su-field">
          <label for="su-name">${t.contactName}</label>
          <input id="su-name" name="contact_name" autocomplete="name" placeholder="${t.contactNamePlaceholder}" required />
          <p class="su-err" id="su-name-err" role="alert"></p>
        </div>
        <div class="su-field">
          <label for="su-phone">${t.whatsapp}</label>
          <input id="su-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="${t.whatsappPlaceholder}" required aria-describedby="su-phone-note" />
          <p class="su-note" id="su-phone-note">${t.whatsappNotice}</p>
          <p class="su-err" id="su-phone-err" role="alert"></p>
        </div>
        <div class="su-field">
          <label for="su-email">${t.email}</label>
          <input id="su-email" name="email" type="email" inputmode="email" autocomplete="email" placeholder="${t.emailPlaceholder}" required />
          <p class="su-err" id="su-email-err" role="alert"></p>
        </div>
        <div class="su-field">
          <label for="su-company">${t.companyName}</label>
          <input id="su-company" name="company_name" autocomplete="organization" placeholder="${t.companyNamePlaceholder}" required />
          <p class="su-err" id="su-company-err" role="alert"></p>
        </div>
        <button type="button" class="su-link" id="su-country-toggle">${t.otherCountry}</button>
        <div class="su-field" id="su-country-wrap" hidden>
          <label for="su-country">${t.country}</label>
          <select id="su-country" name="country"></select>
        </div>
      </fieldset>
      <fieldset id="su-step2" hidden>
        <div class="su-field">
          <label for="su-password">${t.password}</label>
          <div class="su-pass">
            <input id="su-password" name="password" type="password" autocomplete="new-password" required aria-describedby="su-pass-hint" />
            <button type="button" id="su-pass-toggle" aria-label="${t.showPassword}" aria-pressed="false">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 5c-5 0-9.3 3.1-11 7.5C2.7 16.9 7 20 12 20s9.3-3.1 11-7.5C21.3 8.1 17 5 12 5Zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/></svg>
            </button>
          </div>
          <p class="su-note" id="su-pass-hint">${t.passwordHint}</p>
          <p class="su-err" id="su-password-err" role="alert"></p>
        </div>
        <p class="su-perks">${t.trialPerks}</p>
        <p class="su-terms">${t.termsPrefix} <a href="${termsHref}" target="_blank" rel="noopener">${t.terms}</a> ${t.and} <a href="${privacyHref}" target="_blank" rel="noopener">${t.privacy}</a>.</p>
      </fieldset>
      <p class="su-err su-form-err" id="su-form-err" role="alert"></p>
      <div class="su-actions">
        <button type="button" class="su-back" id="su-back" hidden>${t.back}</button>
        <button type="submit" class="su-primary" id="su-submit">${t.continue}</button>
      </div>
    </form>
    <p class="su-login">${t.haveAccount} <a href="${loginHref}">${t.login}</a></p>
  </section>
</main>
<aside class="su-wa" aria-label="${t.whatsappRegionAria}">
  <span class="su-wa-pill"><i></i>${t.whatsappResponseTime}</span>
  <span class="su-wa-btn">
  <button type="button" id="su-wa" aria-label="${t.whatsappButtonAria}">
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9 3 3.3 8.7 3.3 15.7c0 2.3.6 4.5 1.8 6.4L3 29l7.1-2c1.8 1 3.9 1.5 5.9 1.5 7 0 12.7-5.7 12.7-12.7S23.1 3 16.04 3Zm0 23.2c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.2 1.2 1.1-4.1-.3-.4a10.5 10.5 0 1 1 9.2 5Zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.9 0 1.7 1.2 3.4 1.4 3.6.2.2 2.4 3.7 5.9 5.2.8.4 1.5.6 2 .7.8.3 1.6.2 2.2.1.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4Z"/></svg>
  </button>
  <span class="su-wa-badge" aria-hidden="true">1</span>
  </span>
</aside>`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>('su-form');
const nameInput = $<HTMLInputElement>('su-name');
const phoneInput = $<HTMLInputElement>('su-phone');
const emailInput = $<HTMLInputElement>('su-email');
const companyInput = $<HTMLInputElement>('su-company');
const passwordInput = $<HTMLInputElement>('su-password');
const honeypot = $<HTMLInputElement>('su-website');
const countrySelect = $<HTMLSelectElement>('su-country');
const submitBtn = $<HTMLButtonElement>('su-submit');
const backBtn = $<HTMLButtonElement>('su-back');

// ── Validação (só campo completo e válido é salvo) ───────────────────────────
const phoneDigits = () => phoneInput.value.replace(/\D/g, '');
const validName = () => /\p{L}.*\p{L}/u.test(nameInput.value.trim());
const validEmail = () => EMAIL_RE.test(emailInput.value.trim());
const validCompany = () => companyInput.value.trim().length >= 2;
const validPhone = () => {
  if (country === 'BR') return isValidBrazilianPhone(phoneDigits());
  const d = phoneDigits();
  return d.length >= 8 && d.length <= 15;
};

function maskBrPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function setError(id: string, message: string) {
  const el = $<HTMLElement>(id);
  el.textContent = message;
  const input = el.closest('.su-field')?.querySelector('input');
  if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

// ── Cadastro iniciado (lead) ──────────────────────────────────────────────────
function saveLead(stage: 'whatsapp' | 'senha' = 'whatsapp'): Promise<void> {
  if (!validPhone() || honeypot.value) return Promise.resolve();
  const payload = {
    token: leadToken(),
    phone: phoneDigits(),
    country_code: country,
    contact_name: validName() ? nameInput.value.trim() : null,
    email: validEmail() ? emailInput.value.trim().toLowerCase() : null,
    company_name: validCompany() ? companyInput.value.trim() : null,
    stage,
    utm: currentUtm(),
    reservation_token: seller?.token ?? null,
    website: honeypot.value,
  };
  const signature = JSON.stringify({ ...payload, utm: undefined });
  if (signature === lastSavedSignature) return leadSaving ?? Promise.resolve();
  lastSavedSignature = signature;
  const run = (async () => {
    // Vendedor reservado antes do 1º registro: o lead nasce com o mesmo dono.
    if (!payload.reservation_token) {
      const reserved = await reservation.reserve(false);
      payload.reservation_token = reserved?.token ?? null;
    }
    const { data } = await callFunction<{ status?: string; lead_id?: string; created?: boolean }>('signup-lead', payload);
    if (data?.status === 'saved' && data.lead_id) {
      leadId = data.lead_id;
      if (data.created) {
        trackMetaLead({ leadId: data.lead_id, email: payload.email ?? undefined, phone: payload.phone, countryCode: country });
      }
    }
  })();
  leadSaving = run.finally(() => { if (leadSaving === run) leadSaving = null; });
  return leadSaving;
}

// Primeira digitação = primeira intenção → reserva o vendedor (uma tentativa).
form.addEventListener('input', () => { void reservation.reserve(false); }, { once: true });

phoneInput.addEventListener('input', () => {
  if (country === 'BR') phoneInput.value = maskBrPhone(phoneInput.value);
  if ($<HTMLElement>('su-phone-err').textContent && validPhone()) setError('su-phone-err', '');
});
phoneInput.addEventListener('blur', () => {
  if (!phoneInput.value.trim()) return;
  if (validPhone()) { setError('su-phone-err', ''); void saveLead(); }
  else setError('su-phone-err', t.errWhatsapp);
});
for (const [input, valid, errId, msg] of [
  [nameInput, validName, 'su-name-err', t.errName],
  [emailInput, validEmail, 'su-email-err', t.errEmail],
  [companyInput, validCompany, 'su-company-err', t.errCompany],
] as const) {
  input.addEventListener('blur', () => {
    if (!input.value.trim()) return;
    if (valid()) {
      setError(errId, '');
      if (validPhone()) void saveLead();
    } else {
      setError(errId, msg);
    }
  });
}

// País (padrão Brasil; "outro país" abre a lista).
for (const option of getCountryOptions(locale)) {
  const el = document.createElement('option');
  el.value = option.value;
  el.textContent = `${option.icon} ${option.label}`;
  if (option.value === country) el.selected = true;
  countrySelect.appendChild(el);
}
$<HTMLButtonElement>('su-country-toggle').addEventListener('click', (event) => {
  (event.currentTarget as HTMLElement).hidden = true;
  $<HTMLElement>('su-country-wrap').hidden = false;
  countrySelect.focus();
});
countrySelect.addEventListener('change', () => {
  country = getCountryDef(countrySelect.value).code;
  if (country === 'BR') phoneInput.value = maskBrPhone(phoneInput.value);
});

// Mostrar/ocultar senha.
const passToggle = $<HTMLButtonElement>('su-pass-toggle');
passToggle.addEventListener('click', () => {
  const show = passwordInput.type === 'password';
  passwordInput.type = show ? 'text' : 'password';
  passToggle.setAttribute('aria-pressed', String(show));
  passToggle.setAttribute('aria-label', show ? t.hidePassword : t.showPassword);
});

// ── Navegação entre as telas ──────────────────────────────────────────────────
function showStep(next: 1 | 2) {
  step = next;
  $<HTMLElement>('su-step1').hidden = next !== 1;
  $<HTMLElement>('su-step2').hidden = next !== 2;
  backBtn.hidden = next !== 2;
  submitBtn.textContent = next === 2 ? t.createAccount : t.continue;
  document.querySelectorAll<HTMLElement>('.su-steps li').forEach((li) => {
    li.classList.toggle('is-active', Number(li.dataset.step) <= next);
  });
  (next === 2 ? passwordInput : nameInput).focus({ preventScroll: true });
  if (next === 2) {
    trackMetaSignupStep('senha');
    void saveLead('senha');
    // Pré-carrega o login para não atrasar a abertura do sistema no fim.
    void import('@/integrations/supabase/client');
  }
}

backBtn.addEventListener('click', () => showStep(1));

async function validateStep1(): Promise<boolean> {
  let ok = true;
  const checks: Array<[boolean, string, string]> = [
    [validName(), 'su-name-err', t.errName],
    [validPhone(), 'su-phone-err', t.errWhatsapp],
    [validEmail(), 'su-email-err', t.errEmail],
    [validCompany(), 'su-company-err', t.errCompany],
  ];
  for (const [valid, id, msg] of checks) {
    setError(id, valid ? '' : msg);
    if (!valid && ok) {
      ok = false;
      ($<HTMLElement>(id).closest('.su-field')?.querySelector('input') as HTMLInputElement | null)?.focus();
    }
  }
  if (!ok) return false;
  const taken = await isEmailTaken(emailInput.value.trim());
  if (taken === true) {
    setError('su-email-err', t.errEmailTaken);
    emailInput.focus();
    return false;
  }
  return true;
}

function setBusy(busy: boolean, label: string) {
  submitting = busy;
  submitBtn.disabled = busy;
  backBtn.disabled = busy;
  submitBtn.textContent = label;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitting) return;
  $<HTMLElement>('su-form-err').textContent = '';

  if (step === 1) {
    setBusy(true, t.continue);
    const ok = await validateStep1();
    setBusy(false, t.continue);
    if (ok) {
      void saveLead();
      showStep(2);
    }
    return;
  }

  if (!isPasswordStrong(passwordInput.value)) {
    setError('su-password-err', t.errPassword);
    passwordInput.focus();
    return;
  }
  setError('su-password-err', '');
  await createAccount();
});

// ── Criação da conta ──────────────────────────────────────────────────────────
async function createAccount() {
  setBusy(true, t.creating);
  const regional = getCountryDef(country);
  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  const phone = phoneInput.value.trim();
  const explicitOrigin = params.get('origem');
  const segment = (params.get('segmento') || '').toLowerCase();

  // Envio também é "primeira intenção": garante reserva (máx. 4 s).
  const reserved = await Promise.race([
    reservation.reserve(),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
  ]);
  if (leadSaving) await Promise.race([leadSaving, new Promise((r) => setTimeout(r, 2000))]);

  const { status, data } = await callFunction<{ success?: boolean; error?: string; company?: { id?: string } }>(
    'self-register',
    {
      business_core: 'services',
      company_name: companyInput.value.trim(),
      company_email: email,
      company_phone: phone,
      contact_name: nameInput.value.trim(),
      password,
      terms_version: TERMS_VERSION,
      origin: explicitOrigin && explicitOrigin !== 'Site' ? explicitOrigin : null,
      origin_utm_key: originKey(),
      acquisition_attribution: getAcquisitionAttribution(),
      segment: SIGNUP_SEGMENTS.has(segment) ? segment : null,
      locale,
      country_code: country,
      language: regional.language,
      currency: regional.currency,
      timezone: regional.timezone,
      user_language: locale,
      affiliate_id: params.get('afiliado') || null,
      customer_referral_code: params.get('ref') || null,
      salesperson_reservation_token: reserved?.token ?? seller?.token ?? null,
      signup_lead_token: leadToken(),
    },
    30000,
  );

  if (!data?.success) {
    const message = data?.error || '';
    const lower = message.toLowerCase();
    if (/já está cadastrado|already registered|ya está|déjà/.test(lower)) {
      setBusy(false, t.createAccount);
      showStep(1);
      setError('su-email-err', t.errEmailTaken);
      emailInput.focus();
      return;
    }
    $<HTMLElement>('su-form-err').textContent = status === 429 ? t.errRateLimited : (message || t.errGeneric);
    setBusy(false, t.createAccount);
    return;
  }

  // Conversões só depois da empresa confirmada no servidor.
  trackSignupConversion();
  if (data.company?.id) {
    trackMetaCompleteRegistration({ companyId: data.company.id, email, phone, countryCode: country });
  }
  clearLeadToken();
  submitBtn.textContent = t.successRedirect;

  // Dá tempo dos pixels saírem antes de trocar de página.
  const pause = new Promise((resolve) => setTimeout(resolve, 600));
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    await pause;
    location.assign(error ? loginHref : '/dashboard');
  } catch {
    await pause;
    location.assign(loginHref);
  }
}

// ── Float do WhatsApp (vendedor reservado, mesmo visual do site) ─────────────
function whatsappUrl(current: SellerReservation | null): string {
  if (!current) {
    return `https://wa.me/${COMPANY_WHATSAPP_NUMBER}?text=${encodeURIComponent(t.whatsappDefaultMessage)}`;
  }
  const text = current.ref ? t.whatsappMessage.replace('{ref}', current.ref) : t.whatsappDefaultMessage;
  return `https://wa.me/${current.whatsapp}?text=${encodeURIComponent(text)}`;
}

$<HTMLButtonElement>('su-wa').addEventListener('click', () => {
  trackWhatsAppLead({
    pagePath: location.pathname,
    locale,
    placement: 'floating_button',
    acquisitionChannel: originKey() ?? 'direct',
  });
  trackMetaContact();
  if (seller) {
    window.open(whatsappUrl(seller), '_blank', 'noopener,noreferrer');
    return;
  }
  // Aba aberta já no clique (sem bloqueador de pop-up); recebe o link depois.
  const pending = window.open('', '_blank');
  void reservation.reserve().then((current) => {
    const url = whatsappUrl(current);
    if (!pending) location.href = url;
    else if (!pending.closed) {
      pending.opener = null;
      pending.location.href = url;
    }
  });
});
