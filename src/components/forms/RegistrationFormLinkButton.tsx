import { useState } from 'react';
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useLeadCaptureForms, type LeadCaptureForm } from '@/hooks/useLeadCaptureForms';
import { useFormWorkflowText } from '@/hooks/useFormWorkflowText';
import { LeadCaptureFormDialog } from '@/components/customers/LeadCaptureFormDialog';
import { buildPublicFormPath } from '@/utils/prettyLinks';
import './partner-forms.css';

export function RegistrationFormLinkButton({ mode, disabled }: { mode: 'customer' | 'supplier'; disabled?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<LeadCaptureForm | null>(null);
  const { saveForm } = useLeadCaptureForms(undefined, false);
  const { isAdminOrGestor, hasPermission } = useAuth();
  const { toast } = useToast();
  const text = useFormWorkflowText();
  if (!isAdminOrGestor() && !hasPermission('fn:edit_customer')) return null;
  const url = saved ? `${window.location.origin}${buildPublicFormPath(saved.title, saved.short_code!)}` : '';
  return <>
    <Button type="button" size="sm" disabled={disabled} className="partner-forms-surface min-h-11 shrink-0 gap-1.5 sm:min-h-9" onClick={() => setEditing(true)}><Link2 className="h-4 w-4" />{text('Gerar link')}</Button>
    {editing && <LeadCaptureFormDialog open onOpenChange={setEditing} form={null} initialMode={mode} onSubmit={async (input, id, questions) => {
      const result = await saveForm.mutateAsync({ input, id: id!, questions, updatedAt: null });
      setSaved(result); return result;
    }} />}
    <ResponsiveModal open={!!saved && !editing} onOpenChange={open => !open && setSaved(null)} title={text('Link de cadastro pronto')} description={text('Envie o link para a pessoa preencher. Consulte os envios e os cadastros gerados em Formulários.')} className="partner-forms-surface sm:max-w-lg" drawerClassName="partner-forms-surface">
      {saved && <div className="space-y-4">
        <p className="flex items-center gap-2 text-sm font-medium"><Check className="h-4 w-4" />{saved.title}</p>
        <Input aria-label={text('Link de preenchimento')} readOnly value={url} onFocus={e => e.target.select()} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="gap-2" onClick={async () => { try { await Promise.race([navigator.clipboard.writeText(url), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("clipboard timeout")), 1500))]); toast({ title: text('Link copiado') }); } catch { toast({ title: text('Selecione e copie o endereço acima') }); } }}><Copy className="h-4 w-4" />{text('Copiar link')}</Button>
          <Button type="button" variant="outline" className="gap-2" asChild><a href={`/clientes?leadForms=1&form=${saved.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />{text('Ver formulário e respostas')}</a></Button>
        </div>
        <p className="text-xs text-muted-foreground">{text('Este link aceita múltiplas respostas. Ajuste o limite ou pause o recebimento na gestão de Formulários.')}</p>
      </div>}
    </ResponsiveModal>
  </>;
}
