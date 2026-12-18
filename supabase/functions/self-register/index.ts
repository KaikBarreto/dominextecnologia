import { sanitizeAcquisitionAttribution } from '../_shared/acquisition-attribution.ts';
import { resolveBusinessCore, corePlanCode, coreCommercialModules, applyRegistrationCoreOffer } from '../_shared/business-core.ts';
import { loadBusinessCoreBasePrice, requiredCustomModulesForCore, customCommercialModulesForCore } from '../_shared/business-core-pricing.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';
import { provisionAsaasCustomer } from '../_shared/asaas-customer.ts';
import { isValidBrazilianPhone } from '../_shared/phone-validation.ts';
import { canonicalizeCompanyOrigin } from '../_shared/company-origin.ts';
import { resolveAffiliateId, resolveAffiliateOriginName } from '../_shared/affiliate-resolver.ts';
import { resolveFirstPaidWhatsappTier } from '../_shared/whatsapp-pricing.ts';
import { ensureDefaultFinancialAccounts } from '../_shared/default-financial-accounts.ts';
import { hashReservationToken, reservationTokenHashFromBody } from '../_shared/signup-salesperson-reservation.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const trim = (v: unknown, max = 255) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const RATE_LIMIT_RETRY_AFTER_SECONDS = 60 * 60;

const isValidInternationalPhone = (phone: string): boolean => {
  // Fora do Brasil aceitamos uma representacao internacional legivel, mas
  // rejeitamos letras/outros caracteres e respeitamos o teto de 15 digitos do
  // E.164. A formatacao original e preservada no cadastro.
  if (!/^[+\d\s().-]+$/.test(phone)) return false;
  const sanitized = phone.replace(/[\s().-]/g, '');
  if (!/^\+?\d+$/.test(sanitized)) return false;
  const digits = sanitized.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
};

const readClientIp = (req: Request): string | null => {
  const candidates = [
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
    req.headers.get('cf-connecting-ip')?.trim(),
    req.headers.get('x-real-ip')?.trim(),
  ];
  const ip = candidates.find((candidate) => candidate && candidate.length <= 64) ?? '';
  return ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null;
};

const hashRateLimitValue = async (kind: 'ip' | 'email', value: string): Promise<string> => {
  const salt = Deno.env.get('SELF_REGISTER_RATE_LIMIT_SALT')
    ?? Deno.env.get('LEAD_CAPTURE_IP_SALT')
    ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    ?? '';
  if (!salt) throw new Error('rate_limit_salt_unavailable');
  const bytes = new TextEncoder().encode(`${salt}\0${kind}\0${value}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

// ── i18n das mensagens de erro voltadas ao usuário ────────────────────────────
// Idiomas suportados; o frontend manda `locale` no body do POST. Default 'pt-br'
// (backward-compat: cadastro antigo sem `locale` continua respondendo em pt-br).
// As traduções são GENERALIZADAS (sem menção a lei/Brasil). Não confundir com os
// dados semeados (categorias, contas "Caixa"/"Conta Principal"), que permanecem
// em pt-br de propósito. Só as STRINGS de erro passam por aqui.
type Locale = 'pt-br' | 'en' | 'es' | 'fr';
const SUPPORTED_LOCALES: Locale[] = ['pt-br', 'en', 'es', 'fr'];
const DEFAULT_LOCALE: Locale = 'pt-br';

// Mensagens que dependem de um detalhe dinâmico (mensagem do erro do Supabase)
// recebem o texto por parâmetro; as demais são estáticas.
const MESSAGES: Record<Locale, {
  methodNotAllowed: string;
  invalidJson: string;
  requiredFields: string;
  invalidEmail: string;
  invalidPhone: string;
  invalidPassword: string;
  rateLimited: string;
  emailAlreadyRegistered: string;
  companyCreateError: (detail: string) => string;
  userCreateError: (detail: string) => string;
  internalError: string;
}> = {
  'pt-br': {
    methodNotAllowed: 'Método não permitido',
    invalidJson: 'JSON inválido',
    requiredFields: 'Campos obrigatórios: nome da empresa, contato, e-mail, telefone e senha',
    invalidEmail: 'E-mail inválido',
    invalidPhone: 'Informe um telefone válido com código de país e DDD',
    invalidPassword: 'Senha deve ter entre 8 e 128 caracteres',
    rateLimited: 'Muitas tentativas de cadastro. Aguarde e tente novamente.',
    emailAlreadyRegistered: 'Este email já está cadastrado. Faça login ou use outro email.',
    companyCreateError: (d) => `Erro ao criar empresa: ${d}`,
    userCreateError: (d) => `Erro ao criar usuário: ${d}`,
    internalError: 'Erro interno',
  },
  en: {
    methodNotAllowed: 'Method not allowed',
    invalidJson: 'Invalid JSON',
    requiredFields: 'Required fields: company name, contact, email, phone and password',
    invalidEmail: 'Invalid email',
    invalidPhone: 'Enter a valid phone number with country and area code',
    invalidPassword: 'Password must be between 8 and 128 characters',
    rateLimited: 'Too many registration attempts. Wait and try again.',
    emailAlreadyRegistered: 'This email is already registered. Log in or use another email.',
    companyCreateError: (d) => `Error creating company: ${d}`,
    userCreateError: (d) => `Error creating user: ${d}`,
    internalError: 'Internal error',
  },
  es: {
    methodNotAllowed: 'Método no permitido',
    invalidJson: 'JSON inválido',
    requiredFields: 'Campos obligatorios: nombre de la empresa, contacto, correo electrónico, teléfono y contraseña',
    invalidEmail: 'Correo electrónico inválido',
    invalidPhone: 'Introduce un teléfono válido con código de país y área',
    invalidPassword: 'La contraseña debe tener entre 8 y 128 caracteres',
    rateLimited: 'Demasiados intentos de registro. Espera e inténtalo de nuevo.',
    emailAlreadyRegistered: 'Este correo electrónico ya está registrado. Inicia sesión o usa otro correo.',
    companyCreateError: (d) => `Error al crear la empresa: ${d}`,
    userCreateError: (d) => `Error al crear el usuario: ${d}`,
    internalError: 'Error interno',
  },
  fr: {
    methodNotAllowed: 'Méthode non autorisée',
    invalidJson: 'JSON invalide',
    requiredFields: 'Champs obligatoires : nom de l\'entreprise, contact, e-mail, téléphone et mot de passe',
    invalidEmail: 'E-mail invalide',
    invalidPhone: 'Saisissez un numéro valide avec indicatif pays et régional',
    invalidPassword: 'Le mot de passe doit contenir entre 8 et 128 caractères',
    rateLimited: 'Trop de tentatives d’inscription. Patientez puis réessayez.',
    emailAlreadyRegistered: 'Cet e-mail est déjà enregistré. Connectez-vous ou utilisez un autre e-mail.',
    companyCreateError: (d) => `Erreur lors de la création de l'entreprise : ${d}`,
    userCreateError: (d) => `Erreur lors de la création de l'utilisateur : ${d}`,
    internalError: 'Erreur interne',
  },
};

// Normaliza qualquer entrada pra um Locale suportado; cai no default se ausente,
// não-string ou desconhecido. Aceita variações comuns (case-insensitive, 'pt'/'pt_BR').
const resolveLocale = (v: unknown): Locale => {
  if (typeof v !== 'string') return DEFAULT_LOCALE;
  const norm = v.trim().toLowerCase().replace('_', '-');
  if (SUPPORTED_LOCALES.includes(norm as Locale)) return norm as Locale;
  if (norm === 'pt' || norm.startsWith('pt-')) return 'pt-br';
  const base = norm.split('-')[0];
  if (SUPPORTED_LOCALES.includes(base as Locale)) return base as Locale;
  return DEFAULT_LOCALE;
};

type RegionalDefaults = {
  language: Locale;
  currency: string;
  timezone: string;
};

const DEFAULT_COUNTRY_CODE = 'BR';

// Mercados lusofonos prioritarios + paises ja inferidos pelo catalogo regional
// do frontend. Sao apenas defaults: campos regionais explicitos e validos do
// cliente continuam tendo precedencia.
const COUNTRY_REGIONAL_DEFAULTS: Record<string, RegionalDefaults> = {
  BR: { language: 'pt-br', currency: 'BRL', timezone: 'America/Sao_Paulo' },
  CV: { language: 'pt-br', currency: 'CVE', timezone: 'Atlantic/Cape_Verde' },
  PT: { language: 'pt-br', currency: 'EUR', timezone: 'Europe/Lisbon' },
  AO: { language: 'pt-br', currency: 'AOA', timezone: 'Africa/Luanda' },
  MZ: { language: 'pt-br', currency: 'MZN', timezone: 'Africa/Maputo' },
  ST: { language: 'pt-br', currency: 'STN', timezone: 'Africa/Sao_Tome' },
  GW: { language: 'pt-br', currency: 'XOF', timezone: 'Africa/Bissau' },
  TL: { language: 'pt-br', currency: 'USD', timezone: 'Asia/Dili' },
  US: { language: 'en', currency: 'USD', timezone: 'America/New_York' },
  GB: { language: 'en', currency: 'GBP', timezone: 'Europe/London' },
  CA: { language: 'en', currency: 'CAD', timezone: 'America/Toronto' },
  AU: { language: 'en', currency: 'AUD', timezone: 'Australia/Sydney' },
  ES: { language: 'es', currency: 'EUR', timezone: 'Europe/Madrid' },
  MX: { language: 'es', currency: 'MXN', timezone: 'America/Mexico_City' },
  AR: { language: 'es', currency: 'ARS', timezone: 'America/Argentina/Buenos_Aires' },
  CL: { language: 'es', currency: 'CLP', timezone: 'America/Santiago' },
  CO: { language: 'es', currency: 'COP', timezone: 'America/Bogota' },
  PE: { language: 'es', currency: 'PEN', timezone: 'America/Lima' },
  UY: { language: 'es', currency: 'UYU', timezone: 'America/Montevideo' },
  PY: { language: 'es', currency: 'PYG', timezone: 'America/Asuncion' },
  BO: { language: 'es', currency: 'BOB', timezone: 'America/La_Paz' },
  FR: { language: 'fr', currency: 'EUR', timezone: 'Europe/Paris' },
  BE: { language: 'fr', currency: 'EUR', timezone: 'Europe/Brussels' },
  CH: { language: 'fr', currency: 'CHF', timezone: 'Europe/Zurich' },
  DE: { language: 'en', currency: 'EUR', timezone: 'Europe/Berlin' },
  IT: { language: 'en', currency: 'EUR', timezone: 'Europe/Rome' },
  JP: { language: 'en', currency: 'JPY', timezone: 'Asia/Tokyo' },
};

const resolveCountryCode = (v: unknown): string => {
  const normalized = typeof v === 'string' ? v.trim().toUpperCase() : '';
  return /^[A-Z]{2}$/.test(normalized) && COUNTRY_REGIONAL_DEFAULTS[normalized]
    ? normalized
    : DEFAULT_COUNTRY_CODE;
};

const resolveOptionalLocale = (v: unknown): Locale | null => {
  if (typeof v !== 'string' || !v.trim()) return null;
  const normalized = v.trim().toLowerCase().replace('_', '-');
  if (SUPPORTED_LOCALES.includes(normalized as Locale)) return normalized as Locale;
  if (normalized === 'pt' || normalized.startsWith('pt-')) return 'pt-br';
  const base = normalized.split('-')[0];
  return SUPPORTED_LOCALES.includes(base as Locale) ? base as Locale : null;
};

// ÚLTIMO fallback de specs de plano — a fonte da verdade é subscription_plans
// (lida via service role logo abaixo). Só usado se a query ao catálogo falhar.
// PREÇOS SINCRONIZADOS com o catálogo real: Essencial(start) R$197 /
// Pro(avancado) R$547 / Business(master) R$847. A base inclui 5 usuários;
// Pro inclui 5 adicionais e Business, 10, a R$20 cada.
// IMPORTANTE: fallback defasado subcobrava (incidente: avancado cobrado como R$197).
// Mantê-lo em dia é obrigatório; num link de VENDA a query ao catálogo é EXIGIDA
// (fail-closed abaixo) pra nunca subcobrar silenciosamente com um default velho.
const PLAN_DEFAULTS: Record<string, { price: number; max_users: number; name: string }> = {
  excecao: { price: 97, max_users: 3, name: 'EXCEÇÃO' },
  start: { price: 197, max_users: 5, name: 'Essencial' },
  starter: { price: 197, max_users: 5, name: 'Essencial' },
  avancado: { price: 547, max_users: 10, name: 'Pro' },
  pro: { price: 547, max_users: 10, name: 'Pro' },
  master: { price: 847, max_users: 15, name: 'Business' },
  enterprise: { price: 847, max_users: 15, name: 'Business' },
};

// Aliases legados aceitos em links antigos → código real em subscription_plans.
const PLAN_CODE_ALIASES: Record<string, string> = {
  starter: 'start',
  pro: 'avancado',
  enterprise: 'master',
};

const FREE_BASE_MODULE_CODES = [
  'customer_portal',
  'finance_advanced',
  'pricing_advanced',
  'video_questions',
] as const;
const REQUIRED_PERSONALIZED_MODULE_CODES = ['basic', ...FREE_BASE_MODULE_CODES] as const;
const EXTRA_USER_MODULE_CODE = 'extra_user';
const CUSTOM_PLAN_INCLUDED_USERS = 5;

Deno.serve(async (req) => {
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;
  const corsHeaders = getCorsHeaders(req);

  if (req.method !== 'POST') {
    // Sem POST não há body confiável; tenta o locale da query string (?locale=),
    // senão cai no default pt-br.
    let queryLocale: Locale = DEFAULT_LOCALE;
    try { queryLocale = resolveLocale(new URL(req.url).searchParams.get('locale')); } catch { /* url inválida → default */ }
    return new Response(JSON.stringify({ error: MESSAGES[queryLocale].methodNotAllowed }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Dicionário ativo desta requisição. Nasce em pt-br (default/backward-compat)
  // e é reatribuído pro locale do body assim que o JSON é lido. Fica no escopo do
  // handler pra que o catch final (500) também responda no idioma do usuário.
  let t = MESSAGES[DEFAULT_LOCALE];

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    let raw: Record<string, unknown>;
    try {
      const parsedBody: unknown = await req.json();
      if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
        throw new Error('invalid_json_object');
      }
      raw = parsedBody as Record<string, unknown>;
    } catch {
      // Body ilegível → não dá pra ler locale do body; tenta a query string.
      let queryLocale: Locale = DEFAULT_LOCALE;
      try { queryLocale = resolveLocale(new URL(req.url).searchParams.get('locale')); } catch { /* url inválida → default */ }
      return new Response(JSON.stringify({ error: MESSAGES[queryLocale].invalidJson }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const offerToken = typeof raw.registration_offer_token === 'string' ? raw.registration_offer_token.trim() : '';
    if (raw.registration_offer_token != null && !offerToken) {
      return new Response(JSON.stringify({error:'Este link não está mais disponível. Peça um novo link.'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});
    }
    if (offerToken) {
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(offerToken)) {
        return new Response(JSON.stringify({error:'Este link não está mais disponível. Peça um novo link.'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});
      }
      const {data:offer,error:offerError}=await supabaseAdmin.rpc('get_public_registration_core_offer_v1',{p_token:offerToken});
      if(offerError) return new Response(JSON.stringify({error:'Não foi possível conferir o link. Tente novamente.'}),{status:503,headers:{...corsHeaders,'Content-Type':'application/json'}});
      if(!offer) return new Response(JSON.stringify({error:'Este link não está mais disponível. Peça um novo link.'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});
      raw=applyRegistrationCoreOffer(raw,offer);
    } else {
      // Compatibilidade de plano/origem do link antigo; preço promocional e
      // prazo de teste exigem condições persistidas, nunca query manipulável.
      raw={...raw,locked_price:null,promo_months:null,trial_days:null};
    }
    let businessCore;
    try { businessCore=resolveBusinessCore(raw.business_core); }
    catch { return new Response(JSON.stringify({error:'Escolha Loja ou Serviços para continuar.'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}}); }
    if(businessCore==='retail' && raw.link_type==='venda' && !offerToken) {
      return new Response(JSON.stringify({error:'Peça um novo link de contratação da Loja.'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});
    }

    // Locale do body (fonte de verdade a partir daqui); default pt-br garante
    // backward-compat com o frontend antigo que não manda `locale`.
    const locale = resolveLocale(raw.locale);
    t = MESSAGES[locale];

    const company_name = trim(raw.company_name, 200);
    const company_cnpj = trim(raw.company_cnpj, 20);
    const company_email = trim(raw.company_email, 255).toLowerCase();
    const company_phone = trim(raw.company_phone, 30);
    const contact_name = trim(raw.contact_name, 200);
    const password = typeof raw.password === 'string' ? raw.password : '';
    // Ausente ou fora do formato ISO alpha-2 cai em BR, preservando clientes
    // antigos. O mesmo valor dirige a validacao de telefone e os defaults
    // regionais, e depois e persistido em company_settings.
    const countryCode = resolveCountryCode(raw.country_code);
    // Origem de captação — texto CRU vindo do client (o cadastro público lê do
    // `?origem=` da URL). NÃO é o que vai pro banco: logo antes do insert ele
    // passa por canonicalizeCompanyOrigin (catálogo `company_origins`), que
    // devolve a grafia oficial, 'Outros' pro que não casa e null pro ausente.
    // Use `canonicalOrigin` daqui pra baixo, nunca `origin`.
    const origin = trim(raw.origin, 100);
    const acquisitionAttribution = sanitizeAcquisitionAttribution(raw.acquisition_attribution);
    // Segmento de atuação — OPCIONAL na edge (backward-compat). Persistido em
    // companies.segment; o trigger espelha pro company_settings.segment (que o
    // app de campo lê pra gatear ferramentas). A obrigatoriedade fica no
    // FRONTEND novo (formulário de cadastro); a edge NÃO pode barrar quem não
    // manda o campo, senão quebra o frontend antigo que ainda está em produção
    // (incidente: edge nova rejeitava 400 cadastros do site sem segment).
    const segment = trim(raw.segment, 50);
    // Endereço da empresa — OPCIONAL (string já formatada pelo frontend).
    // Backward-compat: ausente/vazio grava null, não barra ninguém.
    const company_address = trim(raw.company_address, 500);
    // Versão dos Termos de Uso aceita no formulário de cadastro. OPCIONAL;
    // default '1.0' (backward-compat com frontend antigo que não manda o campo).
    // Usada abaixo pra carimbar a evidência de aceite (LGPD) em consent_records.
    const terms_version = trim(raw.terms_version, 20) || '1.0';

    // ── Seed REGIONAL do tenant (pais/idioma/moeda/fuso) ───────────────────────
    // OPCIONAL e NÃO-FATAL. Vive em company_settings (as colunas regionais NÃO
    // existem em companies) + user_preferences.language do 1º usuário. Nada aqui
    // toca em plano/cobrança/comissão/vencimento. Backward-compat: cadastro antigo
    // sem estes campos cai em BR e, portanto, pt-br/BRL/America/Sao_Paulo.
    // Campos regionais explicitos e validos ganham dos defaults por pais.
    const countryRegionalDefaults = COUNTRY_REGIONAL_DEFAULTS[countryCode]
      ?? COUNTRY_REGIONAL_DEFAULTS[DEFAULT_COUNTRY_CODE];
    const regionalLanguage: Locale = resolveOptionalLocale(raw.language)
      ?? countryRegionalDefaults.language;
    const regionalCurrency = (() => {
      const c = trim(raw.currency, 10).toUpperCase();
      return c && /^[A-Z]{3}$/.test(c) ? c : countryRegionalDefaults.currency;
    })();
    const regionalTimezone = (() => {
      const tz = trim(raw.timezone, 64);
      // Validacao leve: nome IANA plausivel (Regiao/Cidade). Senao, default do pais.
      return tz && /^[A-Za-z_]+\/[A-Za-z0-9_+\-/]+$/.test(tz) ? tz : countryRegionalDefaults.timezone;
    })();
    // Preferencia pessoal separada do default da empresa. Frontends antigos nao
    // mandam user_language e continuam herdando regionalLanguage.
    const hasExplicitUserLanguage = typeof raw.user_language === 'string'
      && raw.user_language.trim().length > 0;
    const userLanguage: Locale = hasExplicitUserLanguage
      ? resolveLocale(raw.user_language)
      : regionalLanguage;

    // Affiliate/sales link params
    const linkType = trim(raw.link_type, 20); // 'teste' | 'venda'
    const lockedPlanRaw = trim(raw.locked_plan, 30).toLowerCase().replace(/^retail_/, '');
    const isPersonalizado = lockedPlanRaw === 'personalizado';
    const lockedPlan = isPersonalizado
      ? 'personalizado'
      : (lockedPlanRaw && PLAN_DEFAULTS[lockedPlanRaw] ? lockedPlanRaw : null);
    const isLocked = !!raw.is_locked;
    // Plano personalizado: módulos à la carte + máx. usuários vindos do link
    const requestedModules: string[] = coreCommercialModules(businessCore, Array.isArray(raw.modules)
      ? raw.modules.filter((m: unknown) => typeof m === 'string').map((m: string) => m.trim().slice(0, 50)).filter(Boolean)
      : []);
    const maxUsersOverride = typeof raw.max_users === 'number' && raw.max_users > 0 && raw.max_users <= 999
      ? Math.floor(raw.max_users)
      : null;
    const lockedPrice = typeof raw.locked_price === 'number' && raw.locked_price > 0 ? raw.locked_price : null;
    const billingCycle = (raw.billing_cycle === 'yearly' ? 'yearly' : 'monthly') as 'monthly' | 'yearly';
    const promoMonths = typeof raw.promo_months === 'number' && raw.promo_months > 0 ? raw.promo_months : null;
    const trialDaysOverride = typeof raw.trial_days === 'number' && raw.trial_days > 0 ? raw.trial_days : null;
    const referralCode = trim(raw.referral_code, 50); // vendedor que fechou
    // Indique e Ganhe: código da EMPRESA cliente que indicou (`?ref=` da URL).
    // Diferente do referral_code acima, que é do VENDEDOR.
    const customerReferralCode = trim(raw.customer_referral_code, 20)?.toUpperCase() ?? null;
    // Afiliado (Programa de Afiliados): slug OU uuid cru vindo do `?afiliado=`
    // da URL (propagado por Registration.tsx). Resolvido mais abaixo, depois
    // da validação dos campos obrigatórios — nunca confiamos neste valor cru.
    const affiliateRef = trim(raw.affiliate_id, 100);
    // Campo "SDR" descontinuado em 2026-10-14 por decisão do CEO (simplificação
    // Closer+SDR → só "Vendedor"). A coluna companies.sdr_id segue no banco pelo
    // histórico, mas não é mais preenchida. Leitura tolerante: se um link antigo
    // ainda mandar sdr_referral_code, só ignora (não quebra o cadastro).
    if (raw.sdr_referral_code) {
      console.log('[self-register] sdr_referral_code recebido e ignorado (campo descontinuado).');
    }

    if (!company_name || !contact_name || !company_email || !company_phone || !password) {
      return new Response(
        JSON.stringify({ error: t.requiredFields }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    // segment é opcional na edge (ver nota acima): se vier vazio/ausente,
    // grava null (linha do insert: `segment: segment || null`) e segue normal.
    if (!EMAIL_RE.test(company_email)) {
      return new Response(JSON.stringify({ error: t.invalidEmail }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const isPhoneValid = countryCode === 'BR'
      ? isValidBrazilianPhone(company_phone)
      : isValidInternationalPhone(company_phone);
    if (!isPhoneValid) {
      return new Response(JSON.stringify({ error: t.invalidPhone }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (password.length < 8 || password.length > 128) {
      return new Response(JSON.stringify({ error: t.invalidPassword }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Rate limit persistente e atomico ANTES de qualquer operacao privilegiada.
    // O banco recebe somente hashes SHA-256; IP/e-mail em claro nunca entram no
    // log de tentativas. Erro no mecanismo falha fechado para nao abrir bypass.
    const clientIp = readClientIp(req);
    const ipHash = clientIp ? await hashRateLimitValue('ip', clientIp) : null;
    const emailHash = await hashRateLimitValue('email', company_email);
    const { data: registrationAllowed, error: rateLimitError } = await supabaseAdmin.rpc(
      'register_self_registration_attempt',
      { p_ip_hash: ipHash, p_email_hash: emailHash },
    );

    if (rateLimitError) {
      console.error('[self-register] Falha no rate limit persistente:', rateLimitError.message);
      return new Response(JSON.stringify({ error: t.internalError }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (registrationAllowed !== true) {
      return new Response(JSON.stringify({ error: t.rateLimited }), {
        status: 429,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Retry-After': String(RATE_LIMIT_RETRY_AFTER_SECONDS),
        },
      });
    }

    // Check if email already exists
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(
      (u) => u.email?.toLowerCase() === company_email.toLowerCase()
    );

    if (existingUser) {
      return new Response(
        JSON.stringify({ error: t.emailAlreadyRegistered }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Resolve plan/price/status from link params
    const planCode = corePlanCode(businessCore, lockedPlan || 'start');

    const isSale = linkType === 'venda';

    // Specs do plano (price/max_users/name): fonte da verdade é subscription_plans.
    // PLAN_DEFAULTS hardcoded só entra se a query ao catálogo falhar/retornar vazio.
    // planFromCatalog=true quando o preço veio de fato do catálogo (não do fallback).
    let planDefaults = PLAN_DEFAULTS[lockedPlan || 'start'] || PLAN_DEFAULTS.start;
    if(businessCore==='retail') planDefaults={...planDefaults,price:0};
    let planFromCatalog = false;
    if (!isPersonalizado) {
      try {
        const canonicalCode = PLAN_CODE_ALIASES[planCode] || planCode;
        const { data: planRow, error: planRowError } = await supabaseAdmin
          .from('subscription_plans')
          .select('price, max_users, name, business_core')
          .eq('code', canonicalCode)
          .eq('business_core', businessCore)
          .eq('is_active', true)
          .maybeSingle();
        if (planRowError) {
          console.error('[self-register] Falha ao ler subscription_plans (usando fallback hardcoded):', planRowError);
        } else if (planRow && Number(planRow.price) > 0 && Number(planRow.max_users) > 0) {
          planDefaults = {
            price: Number(planRow.price),
            max_users: Number(planRow.max_users),
            name: planRow.name || planDefaults.name,
          };
          planFromCatalog = true;
        } else {
          console.error(`[self-register] Plano '${canonicalCode}' não encontrado/inválido em subscription_plans (usando fallback hardcoded)`);
        }
      } catch (planLookupErr) {
        console.error('[self-register] Exceção ao ler subscription_plans (usando fallback hardcoded):', planLookupErr);
      }
    }

    // FAIL-CLOSED (venda paga): num link de VENDA sem preço explícito no link
    // (lockedPrice), o valor gravado vira o que a Asaas vai cobrar. Se NÃO
    // conseguimos ler o preço do catálogo, NÃO caímos num default hardcoded
    // possivelmente defasado (isso subcobrava). Rejeitamos e pedimos retry — melhor
    // falhar o cadastro do que criar uma assinatura com valor errado. Teste (trial)
    // e personalizado não entram aqui (não há cobrança/valor de catálogo em jogo).
    if(businessCore==='retail' && !isPersonalizado && (isSale||isLocked) && !planFromCatalog) {
      return new Response(JSON.stringify({error:'O plano da Loja ainda não está disponível para contratação. Peça ajuda à equipe comercial.'}),{status:409,headers:{...corsHeaders,'Content-Type':'application/json'}});
    }
    const lockedPriceEarly = typeof raw.locked_price === 'number' && raw.locked_price > 0 ? raw.locked_price : null;
    if (isSale && !isPersonalizado && !planFromCatalog && lockedPriceEarly === null) {
      console.error(`[self-register] VENDA sem preço confiável (catálogo indisponível, sem lockedPrice) p/ plano '${planCode}'. Rejeitando (fail-closed).`);
      return new Response(
        JSON.stringify({ error: t.internalError }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const subscription_status = isSale ? 'pending_payment' : 'testing';

    // Plano personalizado: preço = soma dos módulos ativos do catálogo. Basic
    // Portal do Cliente, Precificação Avançada e Perguntas em Vídeo são
    // obrigatórios mesmo quando um link antigo os omite.
    // Não confiamos no payload para preço nem para conceder módulo inexistente.
    let personalizadoModules: { code: string; price: number | null }[] = [];
    let personalizadoExtraUserPrice = 0;
    let personalizadoWhatsappTier = 1;
    if (isPersonalizado) {
      const requiredCoreModules=requiredCustomModulesForCore(businessCore,requestedModules);
      const requested=customCommercialModulesForCore(businessCore,requestedModules);
      const { data: catalog, error: catalogError } = await supabaseAdmin
        .from('subscription_modules')
        .select('code, price')
        .eq('is_active', true)
        .in('code', [...requested, EXTRA_USER_MODULE_CODE]);

      if (catalogError) {
        console.error('[self-register] Falha ao validar módulos do plano personalizado:', catalogError.message);
        return new Response(
          JSON.stringify({ error: t.internalError }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      let activeCatalog = catalog || [];
      if(businessCore==='retail') {
        const base=await loadBusinessCoreBasePrice(supabaseAdmin,businessCore);
        if(base===null && (isSale||isLocked)) return new Response(JSON.stringify({error:'O preço da Loja ainda não foi configurado. Peça ajuda à equipe comercial.'}),{status:409,headers:{...corsHeaders,'Content-Type':'application/json'}});
        activeCatalog=activeCatalog.map(module=>module.code==='basic'?{...module,price:base??0}:module);
      }
      if (requested.includes('whatsapp')) {
        try {
          const whatsappOffer = await resolveFirstPaidWhatsappTier(supabaseAdmin);
          if (!whatsappOffer) throw new Error('nível pago ausente');
          personalizadoWhatsappTier = whatsappOffer.tier;
          activeCatalog = activeCatalog.map((module) => module.code === 'whatsapp'
            ? { ...module, price: whatsappOffer.price }
            : module);
        } catch (whatsappError) {
          console.error('[self-register] Falha ao resolver preço do WhatsApp:', whatsappError);
          return new Response(
            JSON.stringify({ error: t.internalError }),
            { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
      personalizadoModules = activeCatalog.filter((module) => module.code !== EXTRA_USER_MODULE_CODE);
      const catalogCodes = new Set(personalizadoModules.map((module) => module.code));
      const missingRequired = requiredCoreModules.filter((code) => !catalogCodes.has(code));
      if (missingRequired.length > 0) {
        console.error(
          `[self-register] Catálogo incompleto para plano personalizado: ${missingRequired.join(', ')}. Rejeitando cadastro${isSale ? ' de venda' : ''} (fail-closed).`,
        );
        return new Response(
          JSON.stringify({ error: t.internalError }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const invalidPriceModules = activeCatalog.filter((module) => {
        if (module.price === null) return true;
        const price = Number(module.price);
        if (!Number.isFinite(price) || price < 0) return true;
        if (module.code === 'basic') return businessCore==='retail' && !isSale && !isLocked ? price<0 : price<=0;
        if (FREE_BASE_MODULE_CODES.some((code) => code === module.code)) return price !== 0;
        if (module.code === EXTRA_USER_MODULE_CODE) return price <= 0;
        return false;
      });
      const hasExtraUserPrice = activeCatalog.some((module) => module.code === EXTRA_USER_MODULE_CODE);
      if (invalidPriceModules.length > 0 || !hasExtraUserPrice) {
        console.error(
          `[self-register] Preços inválidos no catálogo do plano personalizado: ${invalidPriceModules.map((module) => module.code).join(', ') || EXTRA_USER_MODULE_CODE}. Rejeitando cadastro (fail-closed).`,
        );
        return new Response(
          JSON.stringify({ error: t.internalError }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      personalizadoExtraUserPrice = Number(
        activeCatalog.find((module) => module.code === EXTRA_USER_MODULE_CODE)?.price,
      );
    }
    const personalizedUsers = isPersonalizado ? (maxUsersOverride ?? CUSTOM_PLAN_INCLUDED_USERS) : 0;
    const personalizedExtraUsers = Math.max(0, personalizedUsers - CUSTOM_PLAN_INCLUDED_USERS);
    const personalizadoSum = personalizadoModules.reduce((acc, module) => acc + Number(module.price), 0)
      + personalizedExtraUsers * personalizadoExtraUserPrice;

    const planPrice = isPersonalizado ? personalizadoSum : planDefaults.price;
    const finalPrice = lockedPrice ?? planPrice;
    const finalMaxUsers = isPersonalizado ? personalizedUsers : planDefaults.max_users;

    // Vencimento inicial (subscription_expires_at).
    //
    // VENDA: a ÂNCORA de renovação é HOJE (data do cadastro/fechamento). NÃO somamos
    // dias aqui. Na confirmação do pagamento o webhook faz
    // compute_next_expiration(subscription_expires_at, ciclo), então HOJE + 1 mês
    // (mensal) ou HOJE + 1 ano (anual) — exato. ANTES somávamos +3 dias como "janela
    // de pagamento", mas esses 3 dias contaminavam a âncora e o webhook virava
    // HOJE+3+1mês (incidente: 17/07 → 20/08 em vez de 17/08). A janela de pagamento
    // do PIX NÃO precisa morar aqui: o create-asaas-payment já empurra o dueDate pra
    // amanhã quando subscription_expires_at está no passado/hoje (janela de 1 dia),
    // sem tocar na âncora de renovação.
    //
    // TESTE: expira em HOJE + trialDays (janela real do teste grátis).
    const expirationDate = new Date();
    if (!isSale) {
      const trialDays = trialDaysOverride || 7;
      expirationDate.setDate(expirationDate.getDate() + trialDays);
    }

    // Lookup do CLOSER (salesperson_id) via referral_code
    let salespersonId: string | null = null;
    let salespersonName = '';
    if (referralCode) {
      const { data: sp } = await supabaseAdmin
        .from('salespeople')
        .select('id, name')
        .eq('referral_code', referralCode)
        .eq('is_active', true)
        .eq('can_receive_sales', true)
        .maybeSingle();
      if (sp?.id) {
        salespersonId = sp.id;
        salespersonName = sp.name || '';
      }
    }

    // ── Rodízio de leads (self-service) ──────────────────────────────────────────
    // Quando o cadastro chega SEM vendedor no link (nenhum closer resolvido via
    // referral_code), o lead é "self-service": marcamos a company com is_self_service
    // e distribuímos o closer pelo rodízio round-robin justo (RPC SECURITY DEFINER
    // assign_next_lead_salesperson, que só considera pessoas ativas, comerciais, em rodízio e
    // com telefone, e carimba last_lead_assigned_at). Se o link JÁ trouxe vendedor,
    // NÃO mexemos: is_self_service fica false e usa-se o vendedor do link.
    //
    // FALLBACK SEGURO: se a RPC retornar NULL (ninguém elegível) ou der erro, o
    // cadastro NÃO quebra — a company é criada sem salesperson (salespersonId null),
    // exatamente como antes. O rodízio é um "bônus", nunca um bloqueio.
    let isSelfService = false;
    // Reserva do /cadastro (float do WhatsApp): o visitante já ficou preso a um
    // vendedor do rodízio na primeira intenção. Ordem sem link de vendedor:
    //   1. dono atual (empresa/oportunidade com mesmo e-mail, telefone ou CNPJ);
    //   2. vendedor da reserva válida do token;
    //   3. rodízio normal.
    // Tudo decidido aqui (service role); o cliente só manda o token opaco.
    // Falha na resolução nunca derruba o cadastro: cai no rodízio normal.
    let reservationId: string | null = null;
    let reservationRef: string | null = null;
    if (!salespersonId) {
      isSelfService = true; // veio sem link de vendedor
      try {
        const reservationTokenHash = await reservationTokenHashFromBody(raw.salesperson_reservation_token);
        const { data: resolved, error: resolveErr } = await supabaseAdmin.rpc('resolve_signup_salesperson', {
          p_token_hash: reservationTokenHash,
          p_email: company_email,
          p_phone: company_phone,
          p_cnpj: company_cnpj || null,
        });
        if (resolveErr) {
          console.error('[self-register] Falha ao resolver dono/reserva (segue rodízio):', resolveErr.message);
        } else if (resolved && typeof resolved === 'object') {
          const r = resolved as Record<string, unknown>;
          reservationId = typeof r.reservation_id === 'string' ? r.reservation_id : null;
          reservationRef = typeof r.ref_code === 'string' ? r.ref_code : null;
          if (typeof r.salesperson_id === 'string') {
            salespersonId = r.salesperson_id;
            console.log(`[self-register] Vendedor definido por ${r.source === 'existing_owner' ? 'dono atual' : 'reserva do /cadastro'}:`, salespersonId);
          }
        }
      } catch (resolveException) {
        console.error('[self-register] Exceção ao resolver dono/reserva (segue rodízio):', resolveException instanceof Error ? resolveException.message : 'desconhecido');
      }
    }
    if (!salespersonId) {
      try {
        const { data: rotationId, error: rotErr } = await supabaseAdmin.rpc('assign_next_lead_salesperson');
        if (rotErr) {
          console.error('[self-register] Falha no rodízio (assign_next_lead_salesperson) — segue sem vendedor (não-fatal):', rotErr.message);
        } else if (rotationId) {
          salespersonId = rotationId as string;
          console.log('[self-register] Lead self-service atribuído por rodízio ao vendedor:', salespersonId);
        } else {
          console.log('[self-register] Nenhum vendedor elegível no rodízio — company criada sem vendedor.');
        }
      } catch (rotationErr) {
        console.error('[self-register] Exceção no rodízio de leads — segue sem vendedor (não-fatal):', rotationErr);
      }
    }

    // Observação automática de valor personalizado: quando o link trouxe um
    // preço diferente do preço do plano, registra quem deu a promoção.
    // Quem deu = vendedor do link (referral) > 'Link de cadastro'.
    let promoNote: string | null = null;
    if (lockedPrice !== null && lockedPrice !== planPrice) {
      const formattedPrice = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(lockedPrice);
      let endDateText = '';
      if (promoMonths) {
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + promoMonths);
        const dateStr = new Intl.DateTimeFormat('pt-BR', {
          timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
        }).format(endDate);
        endDateText = ` até ${dateStr}`;
      }
      const promoterName = salespersonName || 'Link de cadastro';
      promoNote = `Este cliente pagará ${formattedPrice}${endDateText} por conta de uma promoção dada por: ${promoterName}`;
    }

    // ── Origem de captação: canonizada contra o catálogo ─────────────────────────
    // O `?origem=` da URL é público: qualquer pessoa digita qualquer coisa, e
    // links de campanha antigos já publicados mandam valores que nunca existiram
    // no catálogo (foi assim que entraram as empresas com "Site", rótulo que não
    // é origem nenhuma e suja o relatório de atribuição do painel master).
    // A validação só consegue fechar AQUI: a edge tem service role e vê as 12
    // origens, enquanto o client só recebe 9 pela RPC `get_signup_origins` —
    // BNI, Parceiro e Prospecção Ativa chegam apenas por link de vendedor e têm
    // que continuar passando. Regras e decisão do caso de falha do catálogo
    // estão documentadas em _shared/company-origin.ts.
    // Cadastro curto (/cadastro leve) manda só a CHAVE estável da origem
    // (`company_origins.utm_key`, calculada da UTM). O nome é resolvido aqui,
    // contra o catálogo, para nunca gravar texto do cliente.
    let originInput = origin;
    const originUtmKey = trim(raw.origin_utm_key, 20);
    if (!originInput && /^(paid|search|ai|social|video|messaging|other)$/.test(originUtmKey)) {
      const { data: originRow, error: originKeyErr } = await supabaseAdmin
        .from('company_origins')
        .select('name')
        .eq('utm_key', originUtmKey)
        .maybeSingle();
      if (originKeyErr) console.error('[self-register] Falha ao resolver origem por utm_key (segue sem origem):', originKeyErr.message);
      else if (originRow?.name) originInput = originRow.name as string;
    }
    const canonicalOrigin = await canonicalizeCompanyOrigin(supabaseAdmin, originInput, '[self-register]');
    if (originInput && canonicalOrigin !== originInput) {
      // Texto cru é do client: quebras de linha viram espaço pra ninguém
      // conseguir forjar linha de log.
      const safeOrigin = originInput.replace(/[\r\n\t]+/g, ' ');
      console.log(`[self-register] Origem "${safeOrigin}" canonizada para ${canonicalOrigin === null ? 'null' : `"${canonicalOrigin}"`}.`);
    }

    // ── Afiliado (Programa de Afiliados) ─────────────────────────────────────────
    // `affiliateRef` é PÚBLICO (slug ou uuid da URL): resolve contra `affiliates`
    // exigindo `is_active = true` — nunca grava um id sem confirmar que existe e
    // segue ativo. Não resolveu (link torto, afiliado desativado) → null, logado,
    // NUNCA quebra o cadastro.
    const resolvedAffiliateId = await resolveAffiliateId(supabaseAdmin, affiliateRef, '[self-register]');
    // Quando o afiliado resolveu, a origem gravada é SEMPRE a de afiliado — a
    // fonte autoritativa é este lookup por `utm_key` (service role, vê as 12
    // origens), não o `?origem=` que o client mandou (pode vir desatualizado
    // de um link antigo gerado antes de uma renomeação no catálogo).
    const finalOrigin = resolvedAffiliateId
      ? await resolveAffiliateOriginName(supabaseAdmin, '[self-register]')
      : canonicalOrigin;

    // Create company
    const { data: company, error: companyError } = await supabaseAdmin
      .from('companies')
      .insert({
        name: company_name,
        business_core: businessCore,
        cnpj: company_cnpj || null,
        email: company_email,
        phone: company_phone || null,
        contact_name,
        origin: finalOrigin,
        affiliate_id: resolvedAffiliateId,
        acquisition_attribution: acquisitionAttribution,
        segment: segment || null,
        address: company_address || null,
        subscription_status,
        subscription_plan: planCode,
        subscription_value: finalPrice,
        // A query string só transporta a intenção. Depois do cadastro, esta
        // coluna é a fonte de verdade para impedir troca de plano no checkout.
        plan_locked: isLocked && !!lockedPlan,
        subscription_expires_at: expirationDate.toISOString(),
        billing_cycle: billingCycle,
        max_users: finalMaxUsers,
        trial_days: isSale ? 0 : (trialDaysOverride || 7),
        salesperson_id: salespersonId,
        sdr_id: null, // campo descontinuado (2026-10-14) — nunca mais preenchido, histórico preservado
        // Lead que se cadastrou sozinho (sem vendedor no link), distribuído por rodízio.
        // false quando o link trouxe vendedor (comportamento anterior preservado).
        is_self_service: isSelfService,
        custom_price: lockedPrice && lockedPrice !== planPrice ? lockedPrice : null,
        custom_price_permanent: lockedPrice && lockedPrice !== planPrice ? !promoMonths : false,
        custom_price_months: promoMonths || null,
        whatsapp_tier: personalizadoWhatsappTier,
        notes: promoNote,
      })
      .select()
      .single();

    if (companyError) {
      return new Response(
        JSON.stringify({ error: t.companyCreateError(companyError.message) }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Os módulos obrigatórios fazem parte do contrato do Personalizado. Se a
    // gravação falhar, desfaz a empresa antes de criar usuário ou recurso externo.
    if (isPersonalizado) {
      const { error: modulesError } = await supabaseAdmin
        .from('company_modules')
        .insert(personalizadoModules.map((module) => ({ company_id: company.id, module_code: module.code })));
      if (modulesError) {
        console.error('[self-register] Falha ao gravar módulos obrigatórios do plano personalizado:', modulesError.message);
        const { error: rollbackError } = await supabaseAdmin.from('companies').delete().eq('id', company.id);
        if (rollbackError) {
          console.error('[self-register] Falha ao desfazer empresa após erro de módulos:', rollbackError.message);
        }
        return new Response(
          JSON.stringify({ error: t.internalError }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Cadastro iniciado (/cadastro curto): liga o registro do contato à empresa
    // e marca como convertido (token do navegador + mesmo WhatsApp/e-mail).
    // Best-effort: nunca derruba o cadastro.
    try {
      const leadTokenHash = typeof raw.signup_lead_token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(raw.signup_lead_token)
        ? await hashReservationToken(raw.signup_lead_token)
        : null;
      const { error: leadErr } = await supabaseAdmin.rpc('convert_signup_lead', {
        p_token_hash: leadTokenHash,
        p_company_id: company.id,
        p_phone: company_phone,
        p_email: company_email,
      });
      if (leadErr) console.error('[self-register] Aviso: falha ao converter cadastro iniciado (não-fatal):', leadErr.message);
    } catch (leadException) {
      console.error('[self-register] Aviso: exceção ao converter cadastro iniciado (não-fatal):', leadException instanceof Error ? leadException.message : 'desconhecido');
    }

    // Marca a conversão da reserva do /cadastro (best-effort, idempotente).
    if (reservationId) {
      try {
        const { error: linkErr } = await supabaseAdmin.rpc('link_signup_salesperson_reservation', {
          p_reservation_id: reservationId,
          p_company_id: company.id,
        });
        if (linkErr) console.error('[self-register] Aviso: falha ao vincular reserva do vendedor (não-fatal):', linkErr.message);
      } catch (linkException) {
        console.error('[self-register] Aviso: exceção ao vincular reserva do vendedor (não-fatal):', linkException instanceof Error ? linkException.message : 'desconhecido');
      }
    }

    // ── Aviso IN-APP do rodízio pro vendedor sorteado — BEST-EFFORT, NÃO-FATAL ───
    // Só quando o lead é self-service E o rodízio de fato atribuiu um vendedor.
    // Insere UMA linha em admin_notifications (type='new_lead') dirigida ao
    // salespeople.user_id do vendedor sorteado (target_user_id). Se o vendedor ainda
    // não tem user_id vinculado, target_user_id fica NULL → cai como aviso global de
    // admin (as policies self-scope + admin cobrem os dois casos). Envolvido em
    // try/catch: erro aqui NUNCA pode afetar/derrubar o cadastro.
    if (isSelfService && salespersonId) {
      try {
        // Telefone mascarado (só os 4 últimos dígitos visíveis), como a Eco faz.
        const maskPhone = (p: string): string => {
          const digits = (p || '').replace(/\D/g, '');
          if (digits.length < 4) return p || '';
          return `••••${digits.slice(-4)}`;
        };
        const maskedPhone = company_phone ? maskPhone(company_phone) : '';

        // Destinatário: user_id do vendedor sorteado (pode não existir ainda → NULL).
        let targetUserId: string | null = null;
        const { data: spRow, error: spErr } = await supabaseAdmin
          .from('salespeople')
          .select('user_id')
          .eq('id', salespersonId)
          .maybeSingle();
        if (spErr) {
          console.error('[self-register] Aviso: falha ao buscar user_id do vendedor do rodízio (aviso vira global):', spErr.message);
        } else if (spRow?.user_id) {
          targetUserId = spRow.user_id as string;
        }

        const messageParts = [`Novo lead: ${company.name}`];
        if (contact_name) messageParts.push(`Contato: ${contact_name}`);
        if (maskedPhone) messageParts.push(`Telefone: ${maskedPhone}`);
        // Mesmo código que foi na mensagem do WhatsApp ("ref XXXXXX").
        if (reservationRef) messageParts.push(`Ref: ${reservationRef}`);
        const message = messageParts.join(' • ');

        const { error: notifError } = await supabaseAdmin
          .from('admin_notifications')
          .insert({
            type: 'new_lead',
            title: 'Novo lead do rodízio',
            message,
            data: {
              company_id: company.id,
              company_name: company.name,
              contact_name: contact_name || null,
              phone: maskedPhone || null,
              plan: planCode,
              signup_ref: reservationRef,
            },
            target_user_id: targetUserId,
          });
        if (notifError) {
          console.error('[self-register] Aviso: falha ao inserir notificação de novo lead (não-fatal):', notifError.message);
        }
      } catch (notifErr) {
        console.error('[self-register] Aviso: exceção ao notificar vendedor do rodízio (não-fatal):', notifErr);
      }
    }

    // Provisiona o customer Asaas (find-or-create) e grava companies.asaas_customer_id.
    // BEST-EFFORT: nunca bloqueia o cadastro — se falhar (chave ausente, sem CNPJ, erro
    // Asaas), apenas registra o aviso. Checkout e backfill recuperam depois. Sem CNPJ a
    // criação falha de propósito (Asaas exige documento); cobramos no checkout.
    try {
      const provision = await provisionAsaasCustomer(supabaseAdmin, {
        id: company.id,
        name: company.name,
        email: company.email,
        cnpj: company.cnpj,
        asaas_customer_id: company.asaas_customer_id,
        // Empresa recém-criada: a flag nasce false (default do banco) → notificação
        // desligada, como sempre. Repassado explicitamente pra não depender de default
        // implícito caso alguém passe a ligar a flag no cadastro.
        billing_notifications_enabled: company.billing_notifications_enabled ?? false,
        billing_email: company.billing_email ?? null,
      });
      if (provision.outcome === 'failed') {
        console.error('[self-register] Asaas customer não provisionado (não-fatal):', provision.error);
      }
    } catch (asaasErr) {
      console.error('[self-register] Exceção ao provisionar customer Asaas (não-fatal):', asaasErr);
    }

    // Create auth user with email auto-confirmed
    const { data: newUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
      email: company_email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: contact_name,
        company_id: company.id,
        // Mesmo valor canônico gravado em companies.origin. Antes caía num
        // 'Cadastro Direto' que não existe no catálogo — mais um rótulo
        // inventado, só que escondido dentro dos metadados do usuário.
        origin: finalOrigin,
      },
    });

    if (createUserError) {
      // Rollback company
      await supabaseAdmin.from('companies').delete().eq('id', company.id);
      return new Response(
        JSON.stringify({ error: t.userCreateError(createUserError.message) }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Wait for profile trigger
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Update profile with company_id
    await supabaseAdmin
      .from('profiles')
      .update({
        company_id: company.id,
        full_name: contact_name,
      })
      .eq('user_id', newUser.user.id);

    // Create admin role
    await supabaseAdmin
      .from('user_roles')
      .insert({ user_id: newUser.user.id, role: 'admin' });

    // ── Aceite dos Termos de Uso (LGPD) — carimbado no CADASTRO, NÃO-FATAL ───────
    // Antes o aceite dependia de um modal obrigatório no 1º login. Agora o
    // consentimento acontece no próprio formulário de cadastro (o aviso "ao criar
    // conta você concorda com os Termos" É o ato de consentimento do titular).
    // Este bloco só GRAVA A EVIDÊNCIA server-side exigida pela LGPD (Art. 8º §2º —
    // ônus da prova): quem aceitou (user_id/company_id), qual versão do termo, IP
    // real e user-agent, com accepted_at (default now() na tabela).
    //
    // É BEST-EFFORT: envolvido em try/catch e apenas logado em caso de falha.
    // O cadastro NUNCA pode quebrar por causa do registro de aceite.
    try {
      // user-agent do navegador que fez o cadastro.
      const userAgent = req.headers.get('user-agent') || null;
      // IP real: x-forwarded-for vem "ip_cliente, ip_proxy..." → primeiro IP.
      // consent_records.ip_address é inet: se vier vazio/inválido, grava NULL
      // em vez de quebrar o INSERT.
      const rawIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
      const ipForConsent = rawIp && /^[0-9a-fA-F:.]+$/.test(rawIp) ? rawIp : null;

      const { error: consentError } = await supabaseAdmin
        .from('consent_records')
        .insert({
          user_id: newUser.user.id,
          company_id: company.id,
          purpose: 'terms_of_use',
          version: terms_version,
          ip_address: ipForConsent,
          user_agent: userAgent,
          // accepted_at tem default now() na tabela — omitido de propósito.
        });
      if (consentError) {
        console.error('[self-register] Aviso: falha ao registrar aceite de termos (não-fatal):', consentError);
      }

      // Gate rápido em profiles (mesmo campo que o modal antigo atualizava).
      // profiles é chaveado por user_id neste repo (ver UPDATE de company_id acima).
      const { error: profileTermsError } = await supabaseAdmin
        .from('profiles')
        .update({ terms_accepted_at: new Date().toISOString() })
        .eq('user_id', newUser.user.id);
      if (profileTermsError) {
        console.error('[self-register] Aviso: falha ao marcar terms_accepted_at em profiles (não-fatal):', profileTermsError);
      }
    } catch (consentErr) {
      console.error('[self-register] Aviso: exceção ao registrar aceite de termos (não-fatal):', consentErr);
    }

    // ── Seed REGIONAL (pais/idioma/moeda/fuso) — NÃO-FATAL ─────────────────────
    // A company_settings já foi criada pelo TRIGGER (identidade em 2 tabelas) no
    // insert de companies. Aqui só damos UPDATE das colunas regionais + gravamos
    // o idioma do 1º usuário em user_preferences (own-row upsert). NADA de billing.
    // Falha aqui é logada e ignorada: o cadastro NÃO quebra (o tenant pode ajustar
    // depois nas Configurações; os defaults do schema já valem pt-br/BRL/SP).
    try {
      const { error: settingsRegionalError } = await supabaseAdmin
        .from('company_settings')
        .update({
          country_code: countryCode,
          language: regionalLanguage,
          currency: regionalCurrency,
          timezone: regionalTimezone,
        })
        .eq('company_id', company.id);
      if (settingsRegionalError) {
        console.error('[self-register] Aviso: falha ao semear regional em company_settings (não-fatal):', settingsRegionalError);
      }
    } catch (regionalErr) {
      console.error('[self-register] Aviso: exceção ao semear regional em company_settings (não-fatal):', regionalErr);
    }

    try {
      const { error: prefLangError } = await supabaseAdmin
        .from('user_preferences')
        .upsert(
          { user_id: newUser.user.id, language: userLanguage },
          { onConflict: 'user_id' }
        );
      if (prefLangError) {
        console.error('[self-register] Aviso: falha ao gravar idioma em user_preferences (não-fatal):', prefLangError);
      }
    } catch (prefErr) {
      console.error('[self-register] Aviso: exceção ao gravar idioma em user_preferences (não-fatal):', prefErr);
    }

    // Seed default financial categories
    const defaultCategories = [
      { name: 'Serviços Prestados', type: 'entrada', color: '#10b981', icon: 'Wrench', dre_group: 'opex', is_system: false },
      { name: 'Vendas de Peças/Materiais', type: 'entrada', color: '#3b82f6', icon: 'Package', dre_group: 'opex', is_system: false },
      { name: 'Contratos PMOC', type: 'entrada', color: '#8b5cf6', icon: 'FileText', dre_group: 'opex', is_system: false },
      { name: 'Impostos e Taxas', type: 'saida', color: '#ef4444', icon: 'Receipt', dre_group: 'impostos', is_system: true },
      { name: 'Custo de Materiais', type: 'saida', color: '#f59e0b', icon: 'ShoppingCart', dre_group: 'cmv', is_system: false },
      { name: 'Fornecedores e Insumos', type: 'saida', color: '#6366f1', icon: 'Truck', dre_group: 'cmv', is_system: false },
      { name: 'Alimentação', type: 'saida', color: '#ec4899', icon: 'Coffee', dre_group: 'opex', is_system: false },
      { name: 'Luz/Energia', type: 'saida', color: '#eab308', icon: 'Zap', dre_group: 'opex', is_system: false },
      { name: 'Aluguel', type: 'saida', color: '#14b8a6', icon: 'Home', dre_group: 'opex', is_system: false },
      { name: 'Combustível/Transporte', type: 'saida', color: '#f97316', icon: 'Car', dre_group: 'opex', is_system: false },
      { name: 'Salários e Encargos', type: 'saida', color: '#0ea5e9', icon: 'Users', dre_group: 'opex', is_system: false },
      { name: 'Marketing e Publicidade', type: 'saida', color: '#a855f7', icon: 'Megaphone', dre_group: 'opex', is_system: false },
      { name: 'Ferramentas e Equipamentos', type: 'saida', color: '#64748b', icon: 'Hammer', dre_group: 'opex', is_system: false },
      { name: 'Outros', type: 'ambos', color: '#6b7280', icon: 'Tag', dre_group: 'opex', is_system: false },
    ];
    // ⚠️ ORDEM DE DEPLOY: este trecho só pode ir pro ar DEPOIS da migration
    //    20260919190000 (que cria o UNIQUE (company_id, name)). Sem o índice,
    //    ON CONFLICT (company_id, name) estoura 42P10 e derruba o cadastro.
    // upsert + ignoreDuplicates (nao insert cego): `financial_categories` tem
    // UNIQUE (company_id, name). O gatilho trg_seed_system_financial_categories
    // ja semeou as categorias de sistema no INSERT da empresa, e o auto-cadastro
    // pode ser reexecutado (retry do cliente, timeout, reenvio do formulario).
    // Com .insert() puro, a segunda passada estouraria 23505 e derrubaria o
    // cadastro — caminho critico. ignoreDuplicates = ON CONFLICT DO NOTHING:
    // nao sobrescreve o que ja existe, nao duplica, nao quebra.
    await supabaseAdmin
      .from('financial_categories')
      .upsert(
        defaultCategories.map(c => ({ ...c, company_id: company.id })),
        { onConflict: 'company_id,name', ignoreDuplicates: true },
      );

    // Fallback idempotente. A garantia canônica é o trigger em companies;
    // este passo mantém o deploy seguro se a Edge chegar antes da migration.
    const { error: accountsError } = await ensureDefaultFinancialAccounts(supabaseAdmin, company.id);
    if (accountsError) {
      console.error('[self-register] Falha ao garantir contas financeiras iniciais:', accountsError.message);
    }

    // Seed catálogo de serviço default (tipos de serviço, status de OS, tipos de tarefa).
    // NÃO-FATAL: se falhar, a empresa já foi criada — apenas registra o erro e segue.
    try {
      const { error: seedCatalogError } = await supabaseAdmin.rpc('seed_company_catalog', {
        p_company_id: company.id,
        p_language: regionalLanguage,
      });
      if (seedCatalogError) {
        console.error('Aviso: falha ao semear catálogo de serviço (não-fatal):', seedCatalogError);
      }
    } catch (seedErr) {
      console.error('Aviso: exceção ao semear catálogo de serviço (não-fatal):', seedErr);
    }

    // Indique e Ganhe: vínculo com a empresa que indicou. NÃO-FATAL.
    // Status, versão e recompensa são definidos pelo banco (trigger
    // referrals_normalize_v2); o crédito nasce no 1º pagamento confirmado.
    if (customerReferralCode) {
      try {
        const { data: referrerCompany } = await supabaseAdmin
          .from('companies')
          .select('id')
          .eq('referral_code', customerReferralCode)
          .maybeSingle();
        if (referrerCompany && referrerCompany.id !== company.id) {
          const { error: referralError } = await supabaseAdmin
            .from('referrals')
            .insert({
              referrer_company_id: referrerCompany.id,
              referred_company_id: company.id,
              referral_code: customerReferralCode,
            });
          if (referralError) console.error('[self-register] Indicação não registrada (não-fatal):', referralError.message);
        } else {
          console.log('[self-register] Código de indicação não encontrado:', customerReferralCode);
        }
      } catch (referralErr) {
        console.error('[self-register] Exceção ao registrar indicação (não-fatal):', referralErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        company: {
          id: company.id,
          name: company.name,
          subscription_status,
          requires_payment: isSale,
        },
        user: { id: newUser.user.id, email: newUser.user.email },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    // Detalhe técnico só no log; ao usuário vai a mensagem genérica no locale dele
    // (não vaza stack/erro cru e respeita o idioma). `t` já é o dicionário do body
    // quando a exceção ocorre depois do parse; senão permanece o default pt-br.
    console.error('[self-register] Erro interno:', error instanceof Error ? error.message : error);
    return new Response(
      JSON.stringify({ error: t.internalError }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
