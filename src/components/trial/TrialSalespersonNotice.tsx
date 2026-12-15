import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { useIsCompact } from '@/hooks/use-mobile';
import { OVERLAY_PRIORITY, useOverlaySlot } from '@/contexts/OverlayCoordinatorContext';
import {
  markTrialSalespersonNoticeSeen,
  trialSalespersonWhatsAppLink,
  wasTrialSalespersonNoticeSeen,
  type TrialSalespersonContact,
} from '@/lib/trialSalesperson';

/** Espera a tela assentar: aviso que nasce junto com o login parece erro. */
const OPEN_DELAY_MS = 1500;

interface TrialSalespersonNoticeProps {
  contact: TrialSalespersonContact;
  userId: string;
  companyId: string;
  /** "Hoje" (YYYY-MM-DD) no fuso da empresa, mesma fonte do popup de tarefas. */
  today: string;
  labels: { eyebrow: string; title: string; body: string; cta: string; dismiss: string };
}

/**
 * Aviso grande "Fulano está ao seu dispor": uma vez por DIA de teste, por
 * usuário e empresa.
 *
 * Entra na fila global de overlays como lembrete, então tutorial, NPS e
 * bloqueios críticos passam na frente e ele aparece quando liberarem. A
 * frequência do dia só é consumida quando o aviso chega de fato à frente da
 * fila (mesma regra do DailyTasksPopup): marcar antes faria ele sumir num
 * refresh sem nunca ter sido visto.
 */
export function TrialSalespersonNotice({ contact, userId, companyId, today, labels }: TrialSalespersonNoticeProps) {
  const [open, setOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const isCompact = useIsCompact();
  const isActiveOverlay = useOverlaySlot(open, {
    id: 'trial-salesperson-notice',
    priority: OVERLAY_PRIORITY.reminder,
  });
  const visibleOpen = open && isActiveOverlay;

  useEffect(() => {
    if (!userId || !companyId || !today) return;
    if (wasTrialSalespersonNoticeSeen(userId, companyId, today)) return;
    const timer = setTimeout(() => setOpen(true), OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, companyId, today]);

  useEffect(() => {
    if (!open || !isActiveOverlay) return;
    markTrialSalespersonNoticeSeen(userId, companyId, today);
  }, [open, isActiveOverlay, userId, companyId, today]);

  const dismiss = useCallback(() => setOpen(false), []);
  const callSalesperson = useCallback(() => {
    window.open(trialSalespersonWhatsAppLink(contact), '_blank', 'noopener,noreferrer');
    setOpen(false);
  }, [contact]);

  if (!open) return null;

  const showPhoto = !!contact.photoUrl && !photoFailed;
  const body = (
    <div data-testid="trial-salesperson-notice" className="overflow-hidden rounded-2xl bg-background">
      <div className="bg-[#075E54] px-6 pb-7 pt-9 text-center text-white">
        {showPhoto ? (
          <img
            src={contact.photoUrl!}
            alt=""
            onError={() => setPhotoFailed(true)}
            className="mx-auto h-20 w-20 rounded-full object-cover ring-2 ring-white"
          />
        ) : (
          <div
            aria-hidden="true"
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white text-2xl font-bold text-[#075E54]"
          >
            {contact.initials}
          </div>
        )}
        <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-white/90">{labels.eyebrow}</p>
        <p className="mt-1 text-balance text-2xl font-bold leading-tight sm:text-[28px]">{labels.title}</p>
      </div>

      <div className="space-y-5 px-6 pb-6 pt-6">
        <p className="text-center text-sm leading-relaxed text-muted-foreground">{labels.body}</p>

        <div className="border-y border-border py-4 text-center">
          <p className="text-base font-semibold text-foreground">{contact.name}</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{contact.phoneDisplay}</p>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            size="lg"
            data-testid="trial-salesperson-notice-cta"
            onClick={callSalesperson}
            className="h-12 w-full gap-2 border-0 bg-[#128C7E] text-base font-semibold text-white shadow-none hover:bg-[#0F776B] hover:text-white"
          >
            <WhatsAppIcon className="h-5 w-5" />
            {labels.cta}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={dismiss}
            className="w-full hover:bg-destructive hover:text-white"
          >
            {labels.dismiss}
          </Button>
        </div>
      </div>
    </div>
  );

  if (isCompact) {
    return (
      <Drawer open={visibleOpen} onOpenChange={(next) => { if (!next && isActiveOverlay) dismiss(); }}>
        <DrawerContent className="pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <DrawerTitle className="sr-only">{labels.title}</DrawerTitle>
          <div className="px-4 pb-2 pt-2">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={visibleOpen} onOpenChange={(next) => { if (!next && isActiveOverlay) dismiss(); }}>
      <DialogContent
        hideCloseButton
        className="sm:max-w-md overflow-hidden border-0 bg-transparent p-0 shadow-none"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">{labels.title}</DialogTitle>
        <div className="shadow-2xl rounded-2xl">{body}</div>
      </DialogContent>
    </Dialog>
  );
}
