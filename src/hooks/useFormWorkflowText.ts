import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import { FORM_WORKFLOW_MESSAGES } from "@/lib/i18n/messages/app/formWorkflow";
export function useFormWorkflowText() {
  const { locale } = useAppLocaleContext();
  const messages = FORM_WORKFLOW_MESSAGES[locale] as Record<string, string>;
  return (text: string) => messages[text] ?? text;
}
