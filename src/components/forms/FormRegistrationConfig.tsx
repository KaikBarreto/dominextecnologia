import { useFormWorkflowText } from "@/hooks/useFormWorkflowText";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { REGISTRATION_MODES } from "@/lib/formRegistration";
import type { ResponseQuestion } from "@/hooks/useFormInbox";
export function FormRegistrationConfig({
  mode,
  targetType,
  mapping,
  questions,
  onChange,
  onAddQuestions,
}: {
  mode: string;
  targetType?: "customer" | "supplier";
  mapping: Record<string, string>;
  questions: ResponseQuestion[];
  onChange: (mode: string, mapping: Record<string, string>) => void;
  onAddQuestions: (
    questions: ResponseQuestion[],
    mapping: Record<string, string>,
  ) => void;
}) {
  const t = useFormWorkflowText();
  const fields = REGISTRATION_MODES[mode]?.fields ?? [];
  return (
    <section className="space-y-4 border-t pt-5">
      <div className="space-y-2">
        <Label htmlFor="form-registration-mode">
          {t("O que acontece após o envio?")}
        </Label>
        <select
          id="form-registration-mode"
          className="min-h-11 w-full rounded-md border bg-background px-3 text-sm"
          value={mode}
          onChange={(e) => onChange(e.target.value, {})}
        >
          {Object.entries(REGISTRATION_MODES).filter(([key]) => !key.startsWith("update_") || key === `update_${targetType}`).map(([key, item]) => (
            <option key={key} value={key}>
              {t(item.label)}
            </option>
          ))}
        </select>
      </div>
      {mode !== "none" && (
        <>
          <p className="text-sm text-muted-foreground">
            {t(mode.startsWith("update_") ? "As respostas atualizam os campos escolhidos deste cadastro. Campos em branco ou sem vínculo preservam os dados atuais. O link público não mostra informações já cadastradas." :
              "Cada resposta cria o cadastro no sistema. Documentos ou placas já cadastrados são identificados e seus dados são preservados. A resposta sempre fica disponível para conferência.",
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const additions = fields
                .filter((f) => !mapping[f.key])
                .map((f) => ({
                  id: crypto.randomUUID(),
                  label: t(f.label),
                  type: f.type,
                  required: !!f.required,
                  description:
                    f.key.endsWith("document") || f.key.endsWith("cpf_cnpj")
                      ? t("Informe somente os números do documento.")
                      : "",
                  options: f.options ?? [],
                }));
              const next = { ...mapping };
              for (const f of fields) {
                const q = additions.find((q) => q.label === t(f.label));
                if (q) next[f.key] = q.id;
              }
              onAddQuestions(additions, next);
            }}
          >
            {t("Adicionar perguntas do cadastro")}
          </Button>
          <details className="space-y-3">
            <summary className="cursor-pointer text-sm font-medium">
              {t("Vínculo das perguntas")} ({Object.keys(mapping).length}{" "}
              {t("de")} {fields.length} {t("campos")})
            </summary>
            <div className="space-y-3 pt-2">
              {fields.map((field) => (
                <div
                  key={field.key}
                  className="grid items-center gap-2 sm:grid-cols-2"
                >
                  <Label htmlFor={`map-${field.key}`} className="text-sm">
                    {t(field.label)}
                    {field.required && (
                      <span className="ml-1 text-destructive">*</span>
                    )}
                  </Label>
                  <select
                    id={`map-${field.key}`}
                    className="min-h-10 min-w-0 rounded-md border bg-background px-2 text-sm"
                    value={mapping[field.key] ?? ""}
                    onChange={(e) => {
                      const next = { ...mapping };
                      if (e.target.value) next[field.key] = e.target.value;
                      else delete next[field.key];
                      onChange(mode, next);
                    }}
                  >
                    <option value="">
                      {field.required
                        ? t("Selecione uma pergunta obrigatória")
                        : t("Não preencher este campo")}
                    </option>
                    {questions
                      .filter((q) => !mode.startsWith("update_") || ["text", "textarea", "phone", "email", "select"].includes(q.type))
                      .filter((q) =>
                        [
                          "text",
                          "textarea",
                          "phone",
                          "email",
                          "date",
                          "select",
                          "number",
                        ].includes(q.type),
                      )
                      .map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.label || t("Pergunta sem título")}
                          {q.required ? " *" : ""}
                        </option>
                      ))}
                  </select>
                </div>
              ))}
            </div>
          </details>
          <p className="text-xs text-muted-foreground">
            {t(mode.startsWith("update_") ? "Somente campos vinculados e respondidos são atualizados." : "* Vincule a uma pergunta obrigatória. O cadastro será usado pelas rotinas habituais do sistema.")}
          </p>
        </>
      )}
    </section>
  );
}
