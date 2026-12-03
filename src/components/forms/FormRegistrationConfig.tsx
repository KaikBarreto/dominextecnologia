import { useFormWorkflowText } from "@/hooks/useFormWorkflowText";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REGISTRATION_MODES } from "@/lib/formRegistration";
import { canMapRegistrationQuestion } from "@/lib/formRegistrationTemplate";
import type { ResponseQuestion } from "@/hooks/useFormInbox";

export function FormRegistrationConfig({ mode, targetType, mapping, questions, onChange, onPrepare, disabled }: {
  mode: string; targetType?: "customer" | "supplier"; mapping: Record<string, string>; questions: ResponseQuestion[];
  onChange: (mode: string, mapping: Record<string, string>) => void;
  onPrepare: (mode: string, label: string) => void; disabled?: boolean;
}) {
  const t = useFormWorkflowText();
  const fields = REGISTRATION_MODES[mode]?.fields ?? [];
  const modeLabel = (key: string, label: string) => t(label);
  const eligible = questions.filter(question => canMapRegistrationQuestion(question, mode));
  const linkedCount = fields.filter(field => eligible.some(question => question.id === mapping[field.key])).length;
  return <section className="space-y-4 border-t pt-5">
    <div className="space-y-2">
      <Label htmlFor="form-registration-mode">{t("O que acontece após o envio?")}</Label>
      <Select value={mode} disabled={disabled} onValueChange={value => onPrepare(value, modeLabel(value, REGISTRATION_MODES[value].label))}>
        <SelectTrigger id="form-registration-mode" className="min-h-11"><SelectValue /></SelectTrigger>
        <SelectContent className="partner-forms-surface z-[200]">{Object.entries(REGISTRATION_MODES).filter(([key]) => !key.startsWith("update_") || key === `update_${targetType}`).map(([key, item]) => <SelectItem key={key} value={key}>{modeLabel(key, item.label)}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    {mode !== "none" && <>
      <p className="text-sm text-muted-foreground">{t(mode.startsWith("update_")
        ? "As respostas atualizam os campos escolhidos deste cadastro. Campos em branco ou sem vínculo preservam os dados atuais. O link público não mostra informações já cadastradas."
        : "Cada resposta cria o cadastro no sistema. Documentos ou placas já cadastrados são identificados e seus dados são preservados. A resposta sempre fica disponível para conferência.")}</p>
      <p role="status" className="text-sm">{t("Ao escolher a ação, as perguntas e os anexos são preparados automaticamente. Revise e personalize em Perguntas.")}</p>
      <Button type="button" variant="outline" disabled={disabled} onClick={() => onPrepare(mode, modeLabel(mode, REGISTRATION_MODES[mode].label))}>{t("Completar perguntas do cadastro")}</Button>
      <details className="space-y-3">
        <summary className="cursor-pointer text-sm font-medium">{t("Vínculo das perguntas")} ({linkedCount} {t("de")} {fields.length} {t("campos")})</summary>
        <div className="space-y-3 pt-2">{fields.map(field => {
          const value = eligible.some(question => question.id === mapping[field.key]) ? mapping[field.key] : "__none";
          return <div key={field.key} className="grid items-center gap-2 sm:grid-cols-2">
            <Label htmlFor={`map-${field.key}`} className="text-sm">{t(field.label)}{field.required && <span className="ml-1 text-destructive">*</span>}</Label>
            <Select value={value} disabled={disabled} onValueChange={selected => { const next = { ...mapping }; if (selected === "__none") delete next[field.key]; else next[field.key] = selected; onChange(mode, next); }}>
              <SelectTrigger id={`map-${field.key}`} className="min-h-10 min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent className="partner-forms-surface z-[200]">
                <SelectItem value="__none">{t(field.required ? "Selecione uma pergunta obrigatória" : "Não preencher este campo")}</SelectItem>
                {eligible.map(question => <SelectItem key={question.id} value={question.id}>{question.label || t("Pergunta sem título")}{question.required ? " *" : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>;
        })}</div>
      </details>
      <p className="text-xs text-muted-foreground">{t("Os anexos são opcionais por padrão e ficam disponíveis na resposta. Você pode torná-los obrigatórios em Perguntas.")}</p>
      <p className="text-xs text-muted-foreground">{t(mode.startsWith("update_") ? "Somente campos vinculados e respondidos são atualizados." : "* Vincule a uma pergunta obrigatória. O cadastro será usado pelas rotinas habituais do sistema.")}</p>
    </>}
  </section>;
}
