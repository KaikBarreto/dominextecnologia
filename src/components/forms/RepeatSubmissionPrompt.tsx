import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { REPEAT_RESET_SECONDS } from "@/lib/formPresentation";
import { formExperienceText } from "@/lib/formExperienceText";

/** Tela de sucesso em modo balcão: novo preenchimento por botão ou sozinho após a contagem. */
export function RepeatSubmissionPrompt({ onRestart, registration, language }: { onRestart: () => void; registration: boolean; language?: string }) {
  const t = formExperienceText(language);
  const [left, setLeft] = useState(REPEAT_RESET_SECONDS);
  useEffect(() => {
    if (left <= 0) { onRestart(); return; }
    const id = window.setTimeout(() => setLeft(s => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, onRestart]);
  return <div className="space-y-2 pt-2">
    <Button type="button" size="lg" className="min-h-12 w-full gap-2 bg-black text-white hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/85 sm:w-auto" onClick={onRestart}>
      <RotateCcw className="h-4 w-4" />{registration ? t.repeatRegistration : t.repeatAnother}
    </Button>
    <p className="text-xs text-muted-foreground" aria-live="polite">{t.repeatCountdown.replace("{s}", String(Math.max(left, 0)))}</p>
  </div>;
}
