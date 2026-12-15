import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { cn } from '@/lib/utils';
import { trialSalespersonWhatsAppLink, type TrialSalespersonContact } from '@/lib/trialSalesperson';

interface TrialSalespersonFabProps {
  contact: TrialSalespersonContact;
  /** Rótulos já traduzidos e com o nome aplicado. */
  eyebrow: string;
  label: string;
  ariaLabel: string;
}

/**
 * Botão flutuante do WhatsApp do vendedor atribuído ao teste.
 *
 * Posição:
 *  - Celular: canto inferior ESQUERDO, acima da barra de navegação (mesmo
 *    recuo de 5.5rem + safe area que os toasts usam). O canto direito é dos
 *    botões "+" das telas (`FABButton`), então os dois nunca se sobrepõem.
 *  - Computador: canto inferior direito, que fica livre (os "+" são só mobile).
 *
 * No celular fica só o círculo; o rótulo cobriria a tela. Cores fixas da marca
 * do WhatsApp, de propósito fora do `--primary`: o tema do tenant não pode
 * tingir um botão que precisa ser reconhecido como WhatsApp.
 */
export function TrialSalespersonFab({ contact, eyebrow, label, ariaLabel }: TrialSalespersonFabProps) {
  return (
    <a
      href={trialSalespersonWhatsAppLink(contact)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      data-testid="trial-salesperson-fab"
      className={cn(
        'fixed left-4 z-40 bottom-[calc(5.5rem+env(safe-area-inset-bottom))]',
        'lg:left-auto lg:right-6 lg:bottom-6',
        'flex h-14 items-center rounded-full bg-[#075E54] text-white shadow-xl',
        'transition-all duration-200 hover:bg-[#064C44] active:scale-95',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2',
        'animate-in fade-in zoom-in-90 duration-300 print:hidden',
      )}
    >
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#25D366]">
        <WhatsAppIcon className="h-7 w-7" />
      </span>
      <span className="hidden flex-col pl-3 pr-5 leading-tight lg:flex">
        <span className="text-[11px] font-medium text-white/85">{eyebrow}</span>
        <span className="text-sm font-semibold">{label}</span>
      </span>
    </a>
  );
}
