import { useState } from 'react';
import { Copy, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { useCreateRemoteSignatureLink } from '@/hooks/useOsRemoteSignatures';
import { buildWhatsAppLink } from '@/utils/shareLinks';
import {
  fillTemplate,
  formatRemoteSignatureDate,
  remoteSignatureErrorMessage,
  type RemoteSignatureFieldRef,
  type RemoteSignatureRequest,
} from '@/lib/remoteSignature';
import { cn } from '@/lib/utils';

export interface RemoteSignatureShareContext {
  osNumber: string;
  companyName?: string | null;
  /** Telefone do cliente para já abrir a conversa; sem ele o WhatsApp pede o contato. */
  customerPhone?: string | null;
  countryCode?: string | null;
}

interface RemoteSignatureLinkControlProps {
  serviceOrderId: string;
  field: RemoteSignatureFieldRef;
  request: RemoteSignatureRequest | null;
  share: RemoteSignatureShareContext;
  /** `document`: dentro do relatório (cores claras fixas, fora do PDF). */
  tone?: 'app' | 'document';
  className?: string;
}

/**
 * "Enviar link para assinar" de um campo de assinatura do cliente. Gera o link
 * (uso único, 7 dias), já copia e abre a janela com WhatsApp e Copiar. Com
 * pedido pendente mostra "Aguardando assinatura" e vira "Reenviar link".
 */
export function RemoteSignatureLinkControl({
  serviceOrderId,
  field,
  request,
  share,
  tone = 'app',
  className,
}: RemoteSignatureLinkControlProps) {
  const { toast } = useToast();
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.os.remoteSignature;
  const createLink = useCreateRemoteSignatureLink(serviceOrderId);
  const [link, setLink] = useState<string | null>(null);

  const isPending = request?.status === 'pending';
  const isExpired = request?.status === 'expired';
  const isDocument = tone === 'document';

  const copy = async (value: string, successTitle: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: successTitle });
    } catch {
      toast({ variant: 'destructive', title: t.toastCopyError });
    }
  };

  const handleGenerate = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast({ variant: 'destructive', title: t.offline });
      return;
    }
    createLink.mutate(field, {
      onSuccess: ({ link: created }) => {
        setLink(created);
        void copy(created, t.toastCopied);
      },
      onError: (error) => {
        toast({
          variant: 'destructive',
          title: t.toastError,
          description: remoteSignatureErrorMessage(error, ''),
        });
      },
    });
  };

  const whatsappHref = (() => {
    if (!link) return null;
    const message = fillTemplate(t.whatsappMessage, {
      os: share.osNumber,
      company: share.companyName || 'Dominex',
      link,
    });
    return (
      buildWhatsAppLink(share.customerPhone, message, share.countryCode || 'BR')
      ?? `https://wa.me/?text=${encodeURIComponent(message)}`
    );
  })();

  return (
    <div className={cn('flex flex-col items-center gap-2 text-center', className)}>
      {isPending && request && (
        <div className="flex flex-col items-center gap-1">
          <Badge variant="warning">{t.pendingBadge}</Badge>
          <p className={cn('text-xs', isDocument ? 'text-slate-500' : 'text-muted-foreground')}>
            {fillTemplate(t.pendingInfo, { date: formatRemoteSignatureDate(request.created_at, locale, timezone) })}
          </p>
        </div>
      )}
      {isExpired && (
        <p className={cn('text-xs', isDocument ? 'text-slate-500' : 'text-muted-foreground')}>{t.expiredInfo}</p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleGenerate}
        disabled={createLink.isPending}
        className={cn('gap-2', isDocument && 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hover:text-slate-900')}
      >
        {createLink.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {createLink.isPending ? t.generating : isPending ? t.resendLink : t.sendLink}
      </Button>

      <ResponsiveModal
        open={!!link}
        onOpenChange={(open) => { if (!open) setLink(null); }}
        title={t.dialogTitle}
        description={t.dialogDescription}
        footer={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              className="flex-1 gap-2 bg-success text-white hover:bg-success/90"
              onClick={() => { if (whatsappHref) window.open(whatsappHref, '_blank', 'noopener,noreferrer'); }}
            >
              <Send className="h-4 w-4" />
              {t.whatsapp}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1 gap-2"
              onClick={() => { if (link) void copy(link, t.toastCopied); }}
            >
              <Copy className="h-4 w-4" />
              {t.copy}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="break-all rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs text-foreground select-all">
            {link}
          </p>
          <p className="text-xs text-muted-foreground">{t.dialogValidity}</p>
        </div>
      </ResponsiveModal>
    </div>
  );
}

interface SignatureOriginProps {
  /** Pedido assinado por link que corresponde a esta assinatura (ou null = no local). */
  remoteRequest: RemoteSignatureRequest | null;
  /** Carimbo da assinatura no local (data/hora + endereço), quando houver. */
  localStamp?: string | null;
  tone?: 'app' | 'document';
  className?: string;
}

/**
 * Selo que diferencia a origem da assinatura: "Assinada à distância" (nome de
 * quem assinou pelo link + data/hora do servidor) ou "Assinada no local"
 * (carimbo de data/hora e local do aparelho do técnico). Mesmo selo na tela do
 * técnico, no relatório e no PDF.
 */
export function SignatureOrigin({ remoteRequest, localStamp, tone = 'app', className }: SignatureOriginProps) {
  const { locale, timezone } = useAppLocaleContext();
  const t = MESSAGES[locale].app.os.remoteSignature;
  const isDocument = tone === 'document';
  const textClass = cn('text-[11px] leading-snug break-words max-w-[16rem]', isDocument ? 'text-slate-500' : 'text-muted-foreground');

  if (remoteRequest) {
    return (
      <div className={cn('mt-1 flex flex-col items-center gap-0.5 text-center', className)}>
        <Badge className="border-transparent bg-blue-600 text-white hover:bg-blue-600 text-[10px] px-2 py-0.5">
          {t.remoteBadge}
        </Badge>
        <p className={textClass}>
          {fillTemplate(t.remoteStamp, {
            name: remoteRequest.signer_name ?? '',
            date: formatRemoteSignatureDate(remoteRequest.signed_at, locale, timezone),
          })}
        </p>
      </div>
    );
  }

  return (
    <div className={cn('mt-1 flex flex-col items-center gap-0.5 text-center', className)}>
      <Badge className="border-transparent bg-slate-600 text-white hover:bg-slate-600 text-[10px] px-2 py-0.5">
        {t.localBadge}
      </Badge>
      {localStamp && <p className={textClass}>{localStamp}</p>}
    </div>
  );
}
