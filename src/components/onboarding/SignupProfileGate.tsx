import { useMemo, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { OVERLAY_PRIORITY } from '@/contexts/OverlayCoordinatorContext';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCompanySignupProfile } from '@/hooks/useCompanySignupProfile';
import { useToast } from '@/hooks/use-toast';
import { MESSAGES } from '@/lib/i18n/messages';
import { cn } from '@/lib/utils';
import { getSelectableSegments } from '@/utils/companySegments';

const SNOOZE_MS = 24 * 60 * 60 * 1000;
const snoozeKey = (userId: string) => `dnx_signup_profile_later_${userId}`;

function isSnoozed(userId: string | undefined): boolean {
  if (!userId) return true;
  try {
    const at = Number(localStorage.getItem(snoozeKey(userId)) || 0);
    return Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * Primeiro acesso de quem veio do cadastro curto: o admin escolhe o segmento
 * (libera Área do Técnico, PMOC e checklists do nicho) e responde "como nos
 * conheceu" quando a origem não veio da UTM. Um clique em cada e salvar.
 * "Responder depois" adia por 24 h. Some sozinho quando não falta nada.
 */
export function SignupProfileGate() {
  const { user } = useAuth();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.signupProfile;
  const { toast } = useToast();
  const [snoozed, setSnoozed] = useState(() => isSnoozed(user?.id));
  const { status, origins, save } = useCompanySignupProfile(!snoozed);
  const [segment, setSegment] = useState<string | null>(null);
  const [origin, setOrigin] = useState<string | null>(null);

  const segments = useMemo(() => getSelectableSegments(), []);
  const data = status.data;
  const needsSegment = !!data?.can_edit && data.needs_segment;
  const needsOrigin = !!data?.can_edit && data.needs_origin && (origins.data?.length ?? 0) > 0;
  const open = !snoozed && (needsSegment || needsOrigin);
  const canSave = (!needsSegment || !!segment) && (!needsOrigin || !!origin) && !save.isPending;

  const later = () => {
    try {
      if (user?.id) localStorage.setItem(snoozeKey(user.id), String(Date.now()));
    } catch {
      // sem storage: só fecha nesta sessão
    }
    setSnoozed(true);
  };

  const submit = () => {
    save.mutate(
      { segment: needsSegment ? segment : null, origin: needsOrigin ? origin : null },
      {
        onSuccess: () => toast({ title: t.saved }),
        onError: () => toast({ variant: 'destructive', title: t.error }),
      },
    );
  };

  if (!open) return null;

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={(next) => { if (!next) later(); }}
      title={t.title}
      description={t.description}
      overlayId="signup-profile-gate"
      overlayPriority={OVERLAY_PRIORITY.userAction}
      footer={(
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={later} disabled={save.isPending}>
            {t.later}
          </Button>
          <Button type="button" onClick={submit} disabled={!canSave}>
            {save.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t.saving}</> : t.save}
          </Button>
        </div>
      )}
    >
      <div className="space-y-6">
        {needsSegment && (
          <section aria-labelledby="signup-profile-segment">
            <h3 id="signup-profile-segment" className="mb-3 text-sm font-semibold">{t.segmentLabel}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-labelledby="signup-profile-segment">
              {segments.map((item) => {
                const Icon = item.icon;
                const selected = segment === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setSegment(item.value)}
                    className={cn(
                      'flex min-h-[52px] items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                      selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted',
                    )}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white"
                      style={{ backgroundColor: item.color }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    {selected && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {needsOrigin && (
          <section aria-labelledby="signup-profile-origin">
            <h3 id="signup-profile-origin" className="mb-3 text-sm font-semibold">{t.originLabel}</h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="signup-profile-origin">
              {origins.data!.map((item) => {
                const selected = origin === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setOrigin(item.name)}
                    className={cn(
                      'min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors',
                      selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted',
                    )}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </ResponsiveModal>
  );
}
