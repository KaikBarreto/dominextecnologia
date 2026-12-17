// ─────────────────────────────────────────────────────────────────────────────
// RemoteSignaturePublic — assinatura do cliente por link (/assinar-os/:token).
//
// Funciona deslogada. O responsável que não estava no local do serviço abre o
// link que o técnico enviou, confere a OS, digita o nome e assina. A assinatura
// entra como resposta do campo de origem (assinatura do cliente da OS ou
// pergunta "Assinatura" do checklist). Leitura e escrita só pelas RPCs
// get_os_remote_signature_request / submit_os_remote_signature (SECURITY
// DEFINER): uso único, validade de 7 dias, nunca sobrescreve.
//
// Idioma: o da empresa (payload), sem seletor (régua dos links públicos).
// ─────────────────────────────────────────────────────────────────────────────
import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, ExternalLink, Link2Off, Loader2, PenTool, RefreshCw } from 'lucide-react';
import { PublicPortalShell } from '@/components/portal/PublicPortalShell';
import { PublicAppLocaleProvider, useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { SignaturePad } from '@/components/SignaturePad';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MESSAGES } from '@/lib/i18n/messages';
import { formatOSNumber } from '@/lib/osNumber';
import { buildServiceOrderShareLink } from '@/utils/shareLinks';
import {
  usePublicRemoteSignatureRequest,
  useSubmitRemoteSignature,
  type PublicRemoteSignatureRequest,
} from '@/hooks/useOsRemoteSignatures';
import {
  classifyRemoteSignatureError,
  fillTemplate,
  formatRemoteSignatureDate,
} from '@/lib/remoteSignature';

const TOKEN_RE = /^[0-9a-f]{48}$/;

function formatCivilDate(value: string | null | undefined, locale: string): string {
  if (!value) return '';
  const [y, m, d] = value.slice(0, 10).split('-');
  if (!y || !m || !d) return '';
  return locale === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
}

export default function RemoteSignaturePublic() {
  const { token: rawToken } = useParams<{ token: string }>();
  const token = rawToken && TOKEN_RE.test(rawToken.trim().toLowerCase()) ? rawToken.trim().toLowerCase() : undefined;
  const query = usePublicRemoteSignatureRequest(token);
  const data: PublicRemoteSignatureRequest | undefined = token ? query.data : { status: 'not_found' };

  return (
    <PublicAppLocaleProvider
      language={data?.company?.language}
      countryCode={data?.company?.country_code}
      currency={data?.company?.currency}
      timezone={data?.company?.timezone}
    >
      <RemoteSignatureScreen
        token={token}
        data={data}
        loading={!!token && query.isLoading}
        loadFailed={!!token && query.isError}
        onRetry={() => void query.refetch()}
      />
    </PublicAppLocaleProvider>
  );
}

interface ScreenProps {
  token: string | undefined;
  data: PublicRemoteSignatureRequest | undefined;
  loading: boolean;
  loadFailed: boolean;
  onRetry: () => void;
}

function RemoteSignatureScreen({ token, data, loading, loadFailed, onRetry }: ScreenProps) {
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.os.remoteSignature;
  const submit = useSubmitRemoteSignature(token);
  const [name, setName] = useState('');
  const [signature, setSignature] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string } | null>(null);

  const company = data?.company;
  const os = data?.service_order;
  const companyName = company?.name || 'Dominex';
  const osNumber = os?.order_number != null ? formatOSNumber(os.order_number) : '';

  const shell = (children: ReactNode) => (
    <PublicPortalShell
      brandColor={company?.primary_color}
      logoUrl={company?.logo_url}
      title={company?.name || t.dialogTitle}
      subtitle={osNumber ? fillTemplate(t.pageTitle, { os: osNumber }) : undefined}
    >
      <div className="mx-auto w-full max-w-lg px-4 py-6">{children}</div>
    </PublicPortalShell>
  );

  const statusScreen = (icon: ReactNode, title: string, text: string, action?: ReactNode) =>
    shell(
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
        {icon}
        <h1 className="text-lg font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{text}</p>
        {action}
      </div>,
    );

  if (loading) {
    return shell(
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>,
    );
  }

  if (loadFailed) {
    return statusScreen(
      <Link2Off className="h-10 w-10 text-slate-400" />,
      t.loadError,
      '',
      <Button variant="outline" onClick={onRetry} className="gap-2">
        <RefreshCw className="h-4 w-4" />
        {t.retry}
      </Button>,
    );
  }

  if (done) {
    return statusScreen(
      <CheckCircle2 className="h-12 w-12 text-emerald-600" />,
      t.successTitle,
      fillTemplate(t.successText, { name: done.name, company: companyName }),
    );
  }

  const status = data?.status ?? 'not_found';
  if (status === 'signed') {
    return statusScreen(
      <CheckCircle2 className="h-12 w-12 text-emerald-600" />,
      t.signedTitle,
      fillTemplate(t.signedText, {
        name: data?.signer_name ?? '',
        date: formatRemoteSignatureDate(data?.signed_at, locale, timezone),
      }),
    );
  }
  if (status === 'expired') {
    return statusScreen(<Clock className="h-10 w-10 text-amber-500" />, t.expiredTitle, t.expiredText);
  }
  if (status === 'canceled') {
    return statusScreen(<Link2Off className="h-10 w-10 text-slate-400" />, t.canceledTitle, t.canceledText);
  }
  if (status !== 'pending' || !os) {
    return statusScreen(<Link2Off className="h-10 w-10 text-slate-400" />, t.notFoundTitle, t.notFoundText);
  }

  const fieldLabel = data?.target === 'client_signature' ? t.clientSignatureLabel : data?.label || t.clientSignatureLabel;
  const reportLink = buildServiceOrderShareLink({
    shortCode: os.public_short_code,
    customerName: os.customer_name,
    serviceName: os.service_type_name,
    osId: os.id,
  });

  const details: Array<[string, string | null | undefined]> = [
    [t.customer, os.customer_name],
    [t.service, os.service_type_name],
    [t.equipment, os.equipment_name],
    [t.date, formatCivilDate(os.scheduled_date, locale)],
    [t.field, fieldLabel],
  ];

  const handleSubmit = () => {
    const signerName = name.trim().replace(/\s+/g, ' ');
    if (signerName.length < 2) {
      setFormError(t.errNameRequired);
      return;
    }
    if (!signature) {
      setFormError(t.errSignatureRequired);
      return;
    }
    setFormError(null);
    submit.mutate(
      { signerName, signature },
      {
        onSuccess: (result) => {
          if (result.ok === false) {
            setFormError(t.signedTitle);
            return;
          }
          setDone({ name: result.signer_name || signerName });
        },
        onError: (error) => {
          const kind = classifyRemoteSignatureError(error);
          setFormError(
            kind === 'already_signed' ? t.signedTitle
              : kind === 'expired' ? `${t.expiredTitle}. ${t.expiredText}`
              : kind === 'replaced' ? `${t.canceledTitle}. ${t.canceledText}`
              : kind === 'invalid_link' ? t.notFoundTitle
              : kind === 'name' ? t.errNameRequired
              : kind === 'signature' ? t.errSignatureRequired
              : t.errGeneric,
          );
        },
      },
    );
  };

  return shell(
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm text-slate-700">{fillTemplate(t.intro, { company: companyName })}</p>
        <dl className="mt-3 divide-y divide-slate-100 text-sm">
          {details
            .filter(([, value]) => !!value)
            .map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4 py-2">
                <dt className="shrink-0 text-slate-500">{label}</dt>
                <dd className="text-right font-medium text-slate-900 break-words">{value}</dd>
              </div>
            ))}
        </dl>
        <a
          href={reportLink}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 underline underline-offset-4"
        >
          {t.viewReport}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="space-y-2">
          <Label htmlFor="remote-signer-name" className="text-slate-800">{t.nameLabel}</Label>
          <Input
            id="remote-signer-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.namePlaceholder}
            autoComplete="name"
            maxLength={120}
            className="h-12 text-base bg-white text-slate-900"
          />
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <PenTool className="h-4 w-4" />
            {t.signLabel}
          </p>
          <SignaturePad value={signature} onChange={setSignature} />
        </div>
        <p className="text-xs leading-relaxed text-slate-500">{t.consent}</p>
        {formError && (
          <p role="alert" className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white">
            {formError}
          </p>
        )}
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={submit.isPending}
          className="h-12 w-full text-base font-bold bg-slate-900 text-white hover:bg-slate-800"
        >
          {submit.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
          {submit.isPending ? t.submitting : t.submit}
        </Button>
      </section>
    </div>,
  );
}
