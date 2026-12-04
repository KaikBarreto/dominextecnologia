import { useCallback } from "react";
import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import { FORM_WORKFLOW_MESSAGES } from "@/lib/i18n/messages/app/formWorkflow";
export function useFormWorkflowText(language?: string) {
  const { locale } = useAppLocaleContext();
  const requested = language?.toLowerCase();
  const resolved = requested ? (requested.startsWith("en") ? "en" : requested.startsWith("es") ? "es" : requested.startsWith("fr") ? "fr" : "pt-br") : locale;
  const messages = FORM_WORKFLOW_MESSAGES[resolved] as Record<string, string>;
  return useCallback((text: string) => messages[text] ?? text, [messages]);
}
