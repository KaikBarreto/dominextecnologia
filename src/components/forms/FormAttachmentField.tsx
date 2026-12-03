import { useFormWorkflowText } from "@/hooks/useFormWorkflowText";
import { useRef, useState } from "react";
import { Camera, FileUp, Loader2, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadFormAttachment } from "@/hooks/useFormInbox";

export function FormAttachmentField({
  token,
  language,
  questionId,
  type,
  value,
  onChange,
  disabled,
  onBusyChange,
  id,
}: {
  token?: string;
  language?: string;
  questionId: string;
  type: string;
  value: unknown;
  onChange: (v: string) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  id?: string;
}) {
  const t = useFormWorkflowText(language);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const upload = async (file?: File) => {
    if (!file) return;
    setError("");
    if (!token) {
      setName(file.name);
      onChange(t("Prévia: ") + file.name);
      return;
    }
    setBusy(true);
    onBusyChange?.(true);
    try {
      const result = await uploadFormAttachment(token, questionId, file);
      setName(result.name);
      onChange(result.reference);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Não foi possível anexar"));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className="space-y-2">
      <input
        ref={input}
        id={id}
        type="file"
        accept={
          type === "photo"
            ? "image/jpeg,image/png,image/webp"
            : "image/jpeg,image/png,image/webp,application/pdf"
        }
        disabled={disabled || busy}
        className="sr-only"
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {value ? (
        <div className="flex items-center gap-2 rounded-md border px-3 py-2">
          <Paperclip className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 break-all text-sm">
            {name || t("Anexo recebido")}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled || busy}
            aria-label={t("Remover anexo")}
            onClick={() => {
              onChange("");
              setName("");
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-12 w-full gap-2"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : type === "photo" ? (
            <Camera className="h-4 w-4" />
          ) : (
            <FileUp className="h-4 w-4" />
          )}
          {busy
            ? t("Anexando...")
            : type === "photo"
              ? t("Adicionar foto")
              : t("Adicionar arquivo")}
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        {type === "photo" ? t("JPG, PNG ou WebP") : t("PDF, JPG, PNG ou WebP")}{" "}
        {t("· Até 5 MB por pergunta")}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
