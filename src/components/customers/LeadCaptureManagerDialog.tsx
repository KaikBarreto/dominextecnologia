import { FormListToolbar, formSorts, formStatuses } from "@/components/forms/FormListToolbar";
import {useFormWorkflowText} from "@/hooks/useFormWorkflowText";
import {FormUnreadDot} from "@/components/forms/FormUnreadDot";
import '@/components/forms/partner-forms.css';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import type { PublicFormQuestionDraft } from '@/hooks/usePublicFormQuestions';
import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Pencil, Trash2, Link2, ClipboardList, MessageSquareText, UserPlus, Copy } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { RowActionsMenu } from '@/components/ui/RowActionsMenu';
import { DuplicateEntityDialog } from '@/components/ui/DuplicateEntityDialog';
import { EmptyState } from '@/components/mobile/EmptyState';
import { useToast } from '@/hooks/use-toast';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { fillMessage } from '@/lib/leadFormBuilderText';
import { buildPublicFormPath } from '@/utils/prettyLinks';
import {
  useLeadCaptureForms,
  type LeadCaptureForm,
  type LeadCaptureFormInput,
  type FormTarget,
} from '@/hooks/useLeadCaptureForms';
import { usePublicFormQuestionCounts } from '@/hooks/usePublicFormQuestions';
import { FormSubmissionsView } from '@/components/forms/FormSubmissionsView';
import { LeadCaptureFormDialog } from './LeadCaptureFormDialog';

interface Props {
  target?: FormTarget;
  inline?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFormId?: string | null;
  initialSubmissionId?: string | null;
  /** Renderiza a gestão dentro da aba da página, sem abrir outro modal. */
  embedded?: boolean;
}

function isExpired(form: LeadCaptureForm): boolean {
  return !!form.expires_at && new Date(form.expires_at).getTime() < Date.now();
}

export function LeadCaptureManagerDialog({
  open,
  onOpenChange,
  initialFormId = null,
  initialSubmissionId = null,
  embedded = false,
  target,
  inline = false,
}: Props) {
  const { toast } = useToast();
  const workflowText=useFormWorkflowText();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.customers.leadFormBuilder;
  const [filters, setFilters] = useState({ search: "", status: "", sort: "newest" });
  const [expanded, setExpanded] = useState<string | null>(null);
  const { forms, requestedForm, isLoading, isError, refetch, saveForm, toggleActive, deleteForm, duplicateForm, hasNextPage, fetchNextPage, isFetchingNextPage } = useLeadCaptureForms(target, open, initialFormId, filters);
  const { isAdminOrGestor, hasPermission } = useAuth();
  const [responseEditing,setResponseEditing]=useState(false);
  const canManage = isAdminOrGestor() || hasPermission('fn:edit_customer');
  const [manualLink, setManualLink] = useState<string | null>(null);
  const managerDescription = target ? fillMessage(t.targetedDescription, { name: target.name ?? t.subCustomer }) : t.managerDesc;
  const { counts: questionCounts } = usePublicFormQuestionCounts();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadCaptureForm | null>(null);
  const [toDelete, setToDelete] = useState<LeadCaptureForm | null>(null);
  const [toDuplicate, setToDuplicate] = useState<LeadCaptureForm | null>(null);
  const [answersFor, setAnswersFor] = useState<LeadCaptureForm | null>(null);

  useEffect(() => {
    if (!open || !initialFormId || isLoading) return;
    const selectedForm = requestedForm ?? forms.find((form) => form.id === initialFormId);
    if (selectedForm) setAnswersFor(selectedForm);
  }, [forms, requestedForm, initialFormId, isLoading, open]);

  // `formId` vem do diálogo: id já gravado (edição, ou criação de uma tentativa
  // anterior que falhou nas perguntas) ou null quando ainda precisa criar.
  const handleSubmit = async (data: LeadCaptureFormInput, formId: string | null, questions: PublicFormQuestionDraft[]): Promise<LeadCaptureForm> => {
    const saved = await saveForm.mutateAsync({ input: { ...data,
      customer_id: target?.type === 'customer' ? target.id : editing?.customer_id ?? null,
      supplier_id: target?.type === 'supplier' ? target.id : editing?.supplier_id ?? null,
    }, id: formId!, questions, updatedAt: editing?.updated_at ?? null });
    toast({ title: t.savedSuccess });
    await copyLink(saved);
    return saved;
  };

  const copyLink = async (form: LeadCaptureForm) => {
    if (!form.short_code) return;
    const url = `${window.location.origin}${buildPublicFormPath(form.title, form.short_code)}`;
    try { await Promise.race([navigator.clipboard.writeText(url), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("clipboard timeout")), 1500))]); toast({ title: t.linkCopied }); }
    catch { setManualLink(url); }
  };

  const statusBadge = (form: LeadCaptureForm) => {
    if (form.max_submissions && form.submission_count >= form.max_submissions) {
      return <Badge className="border-transparent bg-slate-600 text-white">{t.statusLimit}</Badge>;
    }
    if (isExpired(form)) {
      return <Badge className="border-transparent bg-slate-600 text-white hover:bg-slate-600">{t.statusExpired}</Badge>;
    }
    if (!form.is_active) {
      return <Badge className="border-transparent bg-slate-600 text-white hover:bg-slate-600">{t.statusInactive}</Badge>;
    }
    return <Badge className="border-transparent bg-emerald-600 text-white hover:bg-emerald-600">{t.statusActive}</Badge>;
  };

  const openNewForm = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const managerContent = <>
    <FormListToolbar {...filters} text={workflowText} onSearch={search => setFilters(value => ({ ...value, search }))} placeholder="Buscar formulários..." status={filters.status} onStatus={status => setFilters(value => ({ ...value, status }))} statuses={formStatuses} sort={filters.sort} onSort={sort => setFilters(value => ({ ...value, sort }))} sorts={formSorts} />
    {manualLink && <Input readOnly aria-label={t.actionCopyLink} value={manualLink} onFocus={e => e.target.select()} />}
    {isError ? <div role="alert" className="space-y-3 py-6"><p className="text-sm">{t.managerLoadError}</p><Button variant="outline" onClick={() => refetch()}>{t.retry}</Button></div> : isLoading ? (
    <div className="space-y-2">
      {[...Array(3)].map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  ) : forms.length === 0 ? (
    <EmptyState
      size="compact"
      icon={<ClipboardList className="h-8 w-8" />}
      title={filters.search || filters.status ? workflowText("Nenhum formulário neste filtro") : t.emptyTitle}
      description={t.emptyDesc}
    />
  ) : (
    <div className="divide-y">
      {forms.map((form) => {
        const questionCount = questionCounts[form.id] ?? 0;
        return (
          <div key={form.id} className="py-3"><div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <button type="button" aria-expanded={target ? expanded === form.id : undefined} aria-controls={target ? `form-details-${form.id}` : undefined} onClick={() => target ? setExpanded(expanded === form.id ? null : form.id) : setAnswersFor(form)} className="inline-flex items-center gap-2 min-w-0 break-words text-left text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{target && <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${expanded === form.id ? "rotate-180" : ""}`} />}{form.title}<FormUnreadDot formId={form.id} className="ml-2"/></button>
                {statusBadge(form)}
                {!target && (form.purpose === 'generic' ? (
                  <Badge variant="info" className="gap-1">
                    <ClipboardList className="h-3 w-3" />
                    {form.registration_mode?.startsWith("update_") ? workflowText("Atualiza cadastro") : form.registration_mode && form.registration_mode !== "none" ? workflowText("Cria cadastro") : t.purposeGenericTitle}
                  </Badge>
                ) : (
                  <Badge variant="default" className="gap-1">
                    <UserPlus className="h-3 w-3" />
                    {t.purposeLeadTitle}
                  </Badge>
                ))}
                {!target && (form.customer_id || form.supplier_id) && <span className="text-xs text-muted-foreground">{t.linkedForm}</span>}
                {form.show_in_customer_portal && (
                  <Badge className="border-transparent bg-violet-600 text-white hover:bg-violet-600">{t.badgePortal}</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {fillMessage(form.submission_count-(form.deleted_submission_count??0) === 1 ? t.sentOne : t.sentMany, { n: Math.max(0,form.submission_count-(form.deleted_submission_count??0)) })}
                {' · '}
                {fillMessage(questionCount === 1 ? t.questionsOne : t.questionsMany, { n: questionCount })}
              </p>
            </div>
            <Switch
              checked={form.is_active && !isExpired(form)}
              disabled={!canManage || isExpired(form) || toggleActive.isPending}
              onCheckedChange={(v) => toggleActive.mutate({ id: form.id, is_active: v })}
              aria-label={t.activateAria}
            />
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title={t.actionCopyLink}
              aria-label={t.actionCopyLink}
              onClick={() => copyLink(form)}
            >
              <Link2 className="h-4 w-4" />
            </Button>
            <RowActionsMenu
              triggerClassName="h-8 w-8"
              actions={[
                {
                  label: t.actionAnswers,
                  icon: MessageSquareText,
                  onClick: () => setAnswersFor(form),
                },
                ...(canManage ? [{
                  label: t.actionEdit,
                  icon: Pencil,
                  variant: 'edit' as const,
                  onClick: () => {
                    setEditing(form);
                    setFormOpen(true);
                  },
                },
                {
                  label: t.actionDuplicate,
                  icon: Copy,
                  onClick: () => setToDuplicate(form),
                },
                {
                  label: t.actionDelete,
                  icon: Trash2,
                  variant: 'delete' as const,
                  onClick: () => setToDelete(form),
                }] : []),
              ]}
            />
          </div>{target && expanded === form.id && <div id={`form-details-${form.id}`} className="mt-4 space-y-4 border-l-2 border-primary/15 pl-5">
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{form.description || workflowText("Sem instruções adicionais")}</p>
            <p className="text-sm">{workflowText(form.registration_mode?.startsWith("update_") ? "As respostas atualizam os campos escolhidos deste cadastro." : "As respostas ficam disponíveis para conferência.")}</p>
            <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setAnswersFor(form)}><MessageSquareText className="mr-2 h-4 w-4" />{t.actionAnswers}</Button><Button size="sm" variant="outline" onClick={() => copyLink(form)}><Copy className="mr-2 h-4 w-4" />{t.actionCopyLink}</Button>{canManage && <Button size="sm" variant="outline" onClick={() => { setEditing(form); setFormOpen(true); }}><Pencil className="mr-2 h-4 w-4" />{t.actionEdit}</Button>}</div>
          </div>}</div>
        );
      })}
    </div>
  )}
    {hasNextPage && <Button variant="outline" className="w-full" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{t.subLoadMore}</Button>}
  </>;

  return (
    <>
      {embedded || inline ? (
        <section className="partner-forms-surface space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl text-sm text-muted-foreground">{managerDescription}</p>
            {canManage && <Button className="shrink-0 gap-2" onClick={openNewForm}>
              <Plus className="h-4 w-4" />
              {t.newForm}
            </Button>}
          </div>
          {managerContent}
        </section>
      ) : (
        <ResponsiveModal
          className="partner-forms-surface" drawerClassName="partner-forms-surface"
          open={open}
          onOpenChange={onOpenChange}
          title={t.managerTitle}
          description={managerDescription}
          footer={canManage ?
          <Button
            className="w-full gap-2"
            onClick={openNewForm}
          >
            <Plus className="h-4 w-4" />
            {t.newForm}
          </Button> : undefined
          }
        >
          {managerContent}
        </ResponsiveModal>
      )}

      <LeadCaptureFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        form={editing}
        target={target}
        onSubmit={handleSubmit}
        isLoading={saveForm.isPending}
      />

      <DuplicateEntityDialog
        open={!!toDuplicate}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setToDuplicate(null);
        }}
        initialName={t.duplicateNameSuggestion.replace('{name}', toDuplicate?.title ?? '')}
        isPending={duplicateForm.isPending}
        labels={{
          title: t.duplicateTitle,
          description: t.duplicateDescription,
          nameLabel: t.duplicateNameLabel,
          namePlaceholder: t.duplicateNamePlaceholder,
          quantityLabel: t.duplicateQuantityLabel,
          quantityHint: t.duplicateQuantityHint,
          copyHint: t.duplicateInactiveHint,
          cancel: t.duplicateCancel,
          confirm: t.duplicateConfirm,
          confirming: t.duplicating,
          nameRequired: t.duplicateNameRequired,
          quantityInvalid: t.duplicateQuantityInvalid,
        }}
        onConfirm={async (baseName, copyCount) => {
          if (!toDuplicate) return;
          await duplicateForm.mutateAsync({ sourceId: toDuplicate.id, baseName, copyCount });
          setToDuplicate(null);
        }}
      />

      <ResponsiveModal
        className="partner-forms-surface sm:max-w-6xl" drawerClassName="partner-forms-surface"
        open={!!answersFor}
        onOpenChange={(o) => {if(!o){if(responseEditing){toast({title:workflowText("Salve ou descarte a correção antes de fechar.")});return;}setAnswersFor(null);}}}
        title={t.subTitle}
        description={answersFor?.title}
      >
        {answersFor && (
          <FormSubmissionsView onEditingChange={setResponseEditing} canManage={canManage} form={answersFor} initialSubmissionId={initialSubmissionId} />
        )}
      </ResponsiveModal>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="partner-forms-surface">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {fillMessage(t.deleteDesc, { title: toDelete?.title ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.deleteCancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (toDelete) deleteForm.mutate(toDelete.id);
                setToDelete(null);
              }}
            >
              {t.deleteConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
