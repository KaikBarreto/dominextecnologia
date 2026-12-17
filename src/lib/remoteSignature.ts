/**
 * Assinatura do cliente por link (responsável ausente na hora do serviço).
 *
 * O técnico gera um link para um campo de assinatura (assinatura do cliente da
 * OS ou pergunta "Assinatura" de checklist). O responsável assina pelo celular e
 * a assinatura entra como resposta daquele campo. A OS não muda de status.
 *
 * Fonte única dos tipos, do link público e da diferenciação "à distância" ×
 * "no local" usada na tela do técnico, no relatório e no PDF.
 */
import { safeTimeZone } from '@/lib/timezone';
import type { LocaleCode } from '@/lib/i18n/locales';

export type RemoteSignatureTarget = 'client_signature' | 'form_question';
export type RemoteSignatureStatus = 'pending' | 'expired' | 'signed' | 'canceled';

export interface RemoteSignatureRequest {
  id: string;
  target: RemoteSignatureTarget;
  question_id: string | null;
  equipment_id: string | null;
  label: string | null;
  status: RemoteSignatureStatus;
  created_at: string;
  expires_at: string;
  signed_at: string | null;
  signer_name: string | null;
}

export interface RemoteSignatureSlot {
  target: RemoteSignatureTarget;
  question_id: string | null;
  equipment_id: string | null;
  label: string | null;
  template_name: string | null;
  equipment_name: string | null;
}

export interface OsRemoteSignatures {
  requests: RemoteSignatureRequest[];
  open_slots: RemoteSignatureSlot[];
}

export interface RemoteSignatureFieldRef {
  target: RemoteSignatureTarget;
  questionId?: string | null;
  equipmentId?: string | null;
}

/** Chave estável de um campo de assinatura (OS já implícita). */
export function remoteSignatureKey(field: RemoteSignatureFieldRef): string {
  return [field.target, field.questionId ?? '-', field.equipmentId ?? '-'].join(':');
}

export function findRemoteSignatureRequest(
  data: OsRemoteSignatures | null | undefined,
  field: RemoteSignatureFieldRef,
): RemoteSignatureRequest | null {
  if (!data) return null;
  const key = remoteSignatureKey(field);
  return (
    data.requests.find(
      (r) => remoteSignatureKey({ target: r.target, questionId: r.question_id, equipmentId: r.equipment_id }) === key,
    ) ?? null
  );
}

/** Pedido pendente e ainda válido: conta como campo atendido na finalização. */
export function isRemoteSignaturePending(request: RemoteSignatureRequest | null | undefined): boolean {
  return request?.status === 'pending';
}

/**
 * Assinatura gravada veio do link? Só quando o pedido assinado é o MESMO valor
 * que está no campo (o técnico pode ter limpado e assinado no local depois).
 * Sem como comparar o valor, a data do pedido assinado decide: assinatura no
 * local feita depois disso grava outro `responded_at`/`*_signature_at`.
 */
export function isSignedRemotely(
  request: RemoteSignatureRequest | null | undefined,
  signedAt: string | null | undefined,
): boolean {
  if (request?.status !== 'signed' || !request.signed_at) return false;
  if (!signedAt) return true;
  const a = new Date(request.signed_at).getTime();
  const b = new Date(signedAt).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return true;
  return Math.abs(a - b) < 2000;
}

const PUBLIC_BASE_URL = 'https://www.dominex.app';

export function buildRemoteSignatureLink(token: string): string {
  return `${PUBLIC_BASE_URL}/assinar-os/${token}`;
}

const INTL_LOCALE: Record<LocaleCode, string> = {
  'pt-br': 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
};

/** Data e hora curtas no fuso da empresa e no idioma da tela. */
export function formatRemoteSignatureDate(
  iso: string | null | undefined,
  locale: LocaleCode,
  timeZone?: string | null,
): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? 'pt-BR', {
    timeZone: safeTimeZone(timeZone),
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function fillTemplate(template: string, values: Record<string, string | number | null | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
}

/** Mensagens de domínio das RPCs (PT-BR, sem detalhe interno). */
const KNOWN_SERVER_MESSAGES = [
  'Esta assinatura já foi feita',
  'Este link expirou',
  'Este link foi substituído',
  'Link de assinatura inválido',
  'Informe seu nome completo',
  'Assinatura inválida',
  'Esta ordem de serviço foi cancelada',
  'Esta ordem de serviço não está mais disponível',
  'Ordem de serviço não encontrada',
  'Sem acesso a esta ordem de serviço',
  'Faça login para enviar o link de assinatura',
  'Campo de assinatura inválido',
  'Equipamento inválido',
] as const;

export type RemoteSignatureErrorKind =
  | 'already_signed'
  | 'expired'
  | 'replaced'
  | 'invalid_link'
  | 'name'
  | 'signature'
  | 'other';

function errorText(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return '';
}

/** Mensagem do servidor quando é uma das nossas (PT-BR); senão o fallback. */
export function remoteSignatureErrorMessage(error: unknown, fallback: string): string {
  const text = errorText(error).trim();
  const known = KNOWN_SERVER_MESSAGES.find((m) => text.startsWith(m));
  return known ? text.split('\n')[0] : fallback;
}

/** Classifica o erro para a página pública traduzir no idioma da empresa. */
export function classifyRemoteSignatureError(error: unknown): RemoteSignatureErrorKind {
  const text = errorText(error);
  if (text.startsWith('Esta assinatura já foi feita')) return 'already_signed';
  if (text.startsWith('Este link expirou')) return 'expired';
  if (text.startsWith('Este link foi substituído')) return 'replaced';
  if (text.startsWith('Link de assinatura inválido')) return 'invalid_link';
  if (text.startsWith('Informe seu nome completo')) return 'name';
  if (text.startsWith('Assinatura inválida')) return 'signature';
  return 'other';
}
