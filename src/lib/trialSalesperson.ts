import { normalizeWhatsAppPhone } from '@/utils/shareLinks';

/**
 * Vendedor atribuído ao TESTE da empresa, já pronto pra tela.
 *
 * Origem: RPC `get_my_trial_salesperson_contact` (só responde durante o teste
 * e só sobre a empresa de quem está logado). Aqui fica o que é puro:
 * normalizar telefone, montar o link do WhatsApp e a régua do "uma vez por
 * dia" do aviso.
 */
export interface TrialSalespersonContact {
  /** Nome como está no cadastro do vendedor. */
  name: string;
  /** Primeiro nome: é como o aviso e o botão chamam o vendedor. */
  firstName: string;
  /** Até duas letras, pro círculo que faz as vezes de foto. */
  initials: string;
  /** Só dígitos, com DDI: formato que o wa.me aceita. */
  whatsappDigits: string;
  /** Telefone legível: "(21) 93618-2644". */
  phoneDisplay: string;
  photoUrl: string | null;
  /** Nome da empresa em teste: entra na mensagem pro vendedor saber quem é. */
  companyName: string | null;
}

/** Linha crua da RPC. */
export type TrialSalespersonRow = {
  name?: string | null;
  phone?: string | null;
  photo_url?: string | null;
  company_name?: string | null;
};

/** "5521936182644" vira "(21) 93618-2644". Número estrangeiro sai com "+". */
export function formatWhatsAppDisplay(digits: string): string {
  if (!digits.startsWith('55') || (digits.length !== 12 && digits.length !== 13)) {
    return `+${digits}`;
  }
  const ddd = digits.slice(2, 4);
  const local = digits.slice(4);
  const cut = local.length - 4;
  return `(${ddd}) ${local.slice(0, cut)}-${local.slice(cut)}`;
}

/**
 * Converte a linha da RPC no contato da tela. Devolve `null` sempre que não dá
 * pra abrir conversa (sem nome ou telefone inválido): nesse caso nada aparece,
 * em vez de um botão que não funciona.
 */
export function buildTrialSalespersonContact(
  row: TrialSalespersonRow | null | undefined,
): TrialSalespersonContact | null {
  const name = row?.name?.trim().replace(/\s+/g, ' ');
  if (!name) return null;
  const whatsappDigits = normalizeWhatsAppPhone(row?.phone);
  if (!whatsappDigits) return null;

  const parts = name.split(' ');
  const rawFirst = parts[0];
  // Cadastro em minúsculas ("kaik barreto") não pode virar título do aviso assim.
  const firstName = rawFirst.charAt(0).toLocaleUpperCase('pt-BR') + rawFirst.slice(1);
  const initials = (parts.length > 1
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`
    : name.slice(0, 2)
  ).toLocaleUpperCase('pt-BR');

  return {
    name,
    firstName,
    initials,
    whatsappDigits,
    phoneDisplay: formatWhatsAppDisplay(whatsappDigits),
    photoUrl: row?.photo_url?.trim() || null,
    companyName: row?.company_name?.trim() || null,
  };
}

/**
 * Texto que já vai escrito na conversa quando o cliente chama o vendedor.
 * Fica em PT-BR em qualquer idioma do app: quem lê é o vendedor.
 */
export function trialSalespersonGreeting(contact: TrialSalespersonContact): string {
  const quem = contact.companyName ? ` Aqui é da ${contact.companyName}.` : '';
  return `Oi, ${contact.firstName}!${quem} Estou testando a Dominex e queria uma ajuda.`;
}

export function trialSalespersonWhatsAppLink(contact: TrialSalespersonContact): string {
  return `https://wa.me/${contact.whatsappDigits}?text=${encodeURIComponent(
    trialSalespersonGreeting(contact),
  )}`;
}

const LS_PREFIX = 'dominex:trial-salesperson-notice';

/** Chave por usuário E empresa: quem alterna de conta não herda o "já vi hoje". */
export function trialSalespersonNoticeKey(userId: string, companyId: string): string {
  return `${LS_PREFIX}:${userId}:${companyId}`;
}

export function wasTrialSalespersonNoticeSeen(userId: string, companyId: string, today: string): boolean {
  try {
    return localStorage.getItem(trialSalespersonNoticeKey(userId, companyId)) === today;
  } catch {
    // Sem localStorage: melhor não mostrar do que repetir o aviso a cada tela.
    return true;
  }
}

export function markTrialSalespersonNoticeSeen(userId: string, companyId: string, today: string): void {
  try {
    localStorage.setItem(trialSalespersonNoticeKey(userId, companyId), today);
  } catch {
    // best-effort
  }
}
