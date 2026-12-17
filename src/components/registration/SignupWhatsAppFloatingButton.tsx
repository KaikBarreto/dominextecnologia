import WhatsAppFloatingButton from '@/components/landing/WhatsAppFloatingButton';
import { COMPANY_WHATSAPP_NUMBER } from '@/components/landing/whatsappNumbers';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { useLocale } from '@/lib/i18n';
import type { SignupSalespersonReservation } from '@/hooks/useSignupSalespersonReservation';

interface Props {
  reservation: SignupSalespersonReservation | null;
  reserve: () => Promise<SignupSalespersonReservation | null>;
}

/**
 * Float do WhatsApp do /cadastro: mesmo visual e posição do site, mas aponta
 * para o vendedor reservado do rodízio (o mesmo que vai receber o cadastro).
 * Sem vendedor disponível, cai no WhatsApp oficial da Dominex.
 */
export function SignupWhatsAppFloatingButton({ reservation, reserve }: Props) {
  const { locale, messages } = useLocale();
  const copy = messages.pageChrome.whatsappFloat;

  const urlFor = (current: SignupSalespersonReservation | null) => {
    if (!current) return buildWhatsAppUrl(COMPANY_WHATSAPP_NUMBER, undefined, locale);
    const text = current.ref
      ? copy.signupMessage.replace('{ref}', current.ref)
      : copy.signupMessage.replace(/\s*\([^)]*\{ref\}[^)]*\)/, '');
    return `https://wa.me/${current.whatsapp}?text=${encodeURIComponent(text)}`;
  };

  const open = () => {
    // Já reservado: abre como o float do site (nova aba, gesto preservado).
    if (reservation) {
      window.open(urlFor(reservation), '_blank', 'noopener,noreferrer');
      return;
    }

    // Primeira intenção foi o float: a aba é aberta JÁ no clique (fora do
    // alcance do bloqueador de pop-up) e recebe o link quando a reserva voltar.
    // Assim o formulário preenchido nesta aba nunca se perde. Só se o navegador
    // recusar a aba é que a mesma aba vai para o WhatsApp.
    const pending = window.open('', '_blank');
    void reserve().then((current) => {
      const url = urlFor(current);
      if (!pending) {
        window.location.href = url;
      } else if (!pending.closed) {
        pending.opener = null;
        pending.location.href = url;
      }
      // Aba fechada pela pessoa antes da resposta: desistiu, não navega.
    });
  };

  return <WhatsAppFloatingButton onOpen={open} />;
}
