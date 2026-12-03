import { FormResponseInbox } from "./FormResponseInbox";
import { useAuth } from "@/contexts/AuthContext";
import type { LeadCaptureForm } from "@/hooks/useLeadCaptureForms";
import type { PublicFormSubmission } from "@/hooks/usePublicFormSubmissions";
interface FormSubmissionsViewProps {
  form: Pick<LeadCaptureForm, "id" | "title">;
  initialSubmissionId?: string | null;
  canManage?: boolean;
  onEditingChange?: (editing: boolean) => void;
}
export function FormSubmissionsView({
  form,
  initialSubmissionId,
  canManage,
  onEditingChange,
}: FormSubmissionsViewProps) {
  const { isAdminOrGestor, hasPermission } = useAuth();
  return (
    <FormResponseInbox
      key={`${form.id}:${initialSubmissionId ?? ""}`}
      onEditingChange={onEditingChange}
      formId={form.id}
      initialSubmissionId={initialSubmissionId}
      canManage={
        canManage ?? (isAdminOrGestor() || hasPermission("fn:edit_customer"))
      }
    />
  );
}
export function FormSubmissionDetailView({
  form,
  submission,
}: {
  form: Pick<LeadCaptureForm, "id" | "title">;
  submission: PublicFormSubmission;
}) {
  return (
    <FormSubmissionsView form={form} initialSubmissionId={submission.id} />
  );
}
