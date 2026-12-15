import { useAuth } from '@/contexts/AuthContext';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { todayInTz } from '@/lib/timezone';
import { useTrialSalesperson } from '@/hooks/useTrialSalesperson';
import { TrialSalespersonFab } from './TrialSalespersonFab';
import { TrialSalespersonNotice } from './TrialSalespersonNotice';

/**
 * Presença do vendedor durante o TESTE: botão flutuante do WhatsApp dele e o
 * aviso diário "Fulano está ao seu dispor" (decisão comercial de 15/12/2026).
 *
 * Não renderiza nada fora do teste, sem vendedor atribuído ou quando o
 * vendedor não tem telefone utilizável: quem decide é o servidor.
 */
export function TrialSalespersonCorner() {
  const { user, profile } = useAuth();
  const { locale, timezone } = useAppLocaleContext();
  const contact = useTrialSalesperson();
  const companyId = profile?.company_id;

  if (!contact || !user?.id || !companyId) return null;

  const t = MESSAGES[locale].app.shell.trialSalesperson;
  const withName = (text: string) => text.replace('{name}', contact.firstName);

  return (
    <>
      <TrialSalespersonNotice
        contact={contact}
        userId={user.id}
        companyId={companyId}
        today={todayInTz(timezone)}
        labels={{
          eyebrow: t.eyebrow,
          title: withName(t.title),
          body: t.body,
          cta: withName(t.cta),
          dismiss: t.dismiss,
        }}
      />
      <TrialSalespersonFab
        contact={contact}
        eyebrow={t.eyebrow}
        label={withName(t.fabLabel)}
        ariaLabel={withName(t.fabAria)}
      />
    </>
  );
}
