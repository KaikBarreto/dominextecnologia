import { isValidBrazilianPhone } from './phone-validation.ts';

// Validação do cadastro iniciado (edge signup-lead). Função pura e testável.
//
// Regra: só campo completo e válido é gravado. Campo inválido vira null (não
// apaga o que já estava salvo); o único obrigatório é o WhatsApp, sem ele não
// existe registro.

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SignupLeadInput {
  token: string;
  phone: string;
  countryCode: string;
  contactName: string | null;
  email: string | null;
  companyName: string | null;
  stage: 'whatsapp' | 'senha';
}

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean && clean.length <= max ? clean : null;
};

/** Telefone: dígitos; Brasil exige DDD + número (10 ou 11 dígitos, sem DDI). */
export function normalizeLeadPhone(value: unknown, countryCode: string): string | null {
  if (typeof value !== 'string') return null;
  let digits = value.replace(/\D/g, '');
  if (countryCode === 'BR') {
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2);
    // Mesma régua do cadastro da empresa (DDD válido, celular com 9).
    return isValidBrazilianPhone(digits) ? digits : null;
  }
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function sanitizeSignupLeadInput(body: Record<string, unknown>): SignupLeadInput | null {
  if (typeof body.token !== 'string' || !TOKEN_RE.test(body.token)) return null;
  const countryCode = typeof body.country_code === 'string' && /^[A-Z]{2}$/.test(body.country_code)
    ? body.country_code
    : 'BR';
  const phone = normalizeLeadPhone(body.phone, countryCode);
  if (!phone) return null;
  const contactName = text(body.contact_name, 200);
  const companyName = text(body.company_name, 200);
  const emailRaw = text(body.email, 255)?.toLowerCase() ?? null;
  return {
    token: body.token,
    phone,
    countryCode,
    // Nome com pelo menos 2 letras; e-mail com formato completo.
    contactName: contactName && /\p{L}.*\p{L}/u.test(contactName) ? contactName : null,
    email: emailRaw && EMAIL_RE.test(emailRaw) ? emailRaw : null,
    companyName: companyName && companyName.length >= 2 ? companyName : null,
    stage: body.stage === 'senha' ? 'senha' : 'whatsapp',
  };
}
