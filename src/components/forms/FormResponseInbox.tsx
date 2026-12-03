import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import { useFormWorkflowText } from "@/hooks/useFormWorkflowText";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  FileText,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  useFormInbox,
  openFormAttachment,
  type ManagedResponse,
  type ResponseQuestion,
} from "@/hooks/useFormInbox";

const statuses: Record<string, string> = {
  open: "Em aberto",
  review: "Em análise",
  done: "Concluído",
  archived: "Arquivado",
};
const statusClass: Record<string, string> = {
  open: "bg-slate-600",
  review: "bg-orange-600",
  done: "bg-emerald-600",
  archived: "bg-slate-600",
};

function valueText(v: unknown) {
  if (v === undefined || v === null || v === "") return "Não respondida";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))
    return v.split("-").reverse().join("/");
  return String(v);
}
function title(row: ManagedResponse) {
  const name = row.fields?.name || row.fields?.company_name;
  if (name) return String(name);
  const question =
    row.questions.find(
      (q) =>
        /solicitante|nome|name/i.test(q.label) &&
        typeof row.answers[q.id] === "string",
    ) ||
    row.questions.find(
      (q) =>
        ["text", "email", "phone", "select"].includes(q.type) &&
        row.answers[q.id],
    );
  return question ? String(row.answers[question.id]) : "Resposta recebida";
}
const fieldLabels: Record<string, string> = {
  name: "Nome",
  document: "Documento",
  phone: "Telefone",
  email: "E-mail",
  company_name: "Empresa",
  address: "Endereço",
  customer_type: "Tipo de pessoa",
  celular: "Celular",
  nome_fantasia: "Nome fantasia",
  zip_code: "CEP",
  address_number: "Número",
  neighborhood: "Bairro",
  complement: "Complemento",
  city: "Cidade",
  state: "UF",
  notes: "Observações",
  photo_url: "Foto enviada",
};
function Answer({
  q,
  value,
  onFile,
}: {
  q: ResponseQuestion;
  value: unknown;
  onFile: (v: string) => void;
}) {
  const t = useFormWorkflowText();
  return ["photo", "file", "signature"].includes(q.type) &&
    typeof value === "string" &&
    value ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="max-w-full gap-2"
      onClick={() => onFile(value)}
    >
      <FileText className="h-4 w-4" />
      {t("Ver anexo")}
    </Button>
  ) : (
    <span className="whitespace-pre-wrap break-words">
      {t(valueText(value))}
      {q.type === "rating" && value !== undefined ? "/10" : ""}
    </span>
  );
}

export function FormResponseInbox({
  formId,
  initialSubmissionId,
  canManage = true,
  onEditingChange,
}: {
  formId: string;
  initialSubmissionId?: string | null;
  canManage?: boolean;
  onEditingChange?: (editing: boolean) => void;
}) {
  const t = useFormWorkflowText();
  const { locale, timezone } = useAppLocaleContext();
  const date = (s: string) =>
    new Date(s).toLocaleString(locale, {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: timezone,
    });
  const displayValue = (v: unknown) => t(valueText(v));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(
    initialSubmissionId || null,
  );
  const { list, detail, action } = useFormInbox(
    formId,
    search,
    status,
    onlyUnread,
    offset,
    selected,
  );
  const [editing, setEditing] = useState(false);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [fields, setFields] = useState<Record<string, unknown>>({});
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<{
    name: string;
    mime: string;
    url: string;
  } | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const rows = list.data?.rows ?? [];
  const total = list.data?.total ?? 0;
  const row = detail.data;
  useEffect(() => {
    if (!list.isLoading && total > 0 && offset >= total)
      setOffset(Math.floor((total - 1) / 20) * 20);
  }, [list.isLoading, total, offset]);
  const perform = async (kind: string, payload?: Record<string, unknown>) => {
    if (!row) return;
    setError("");
    try {
      await action.mutateAsync({ row, action: kind, payload });
      return true;
    } catch (e: any) {
      setError(
        e?.code === "P0001" || e?.code === "40001"
          ? e.message
          : t("Não foi possível salvar. Atualize e tente novamente."),
      );
      return false;
    }
  };
  const choose = (next: ManagedResponse) => {
    if (editing) {
      setDiscard(true);
      return;
    }
    setSelected(next.id);
    setError("");
    if (next.unread)
      action.mutate(
        { row: next, action: "read" },
        { onError: () => toast.error(t("Não foi possível marcar como vista")) },
      );
  };
  const showFile = async (reference: string) => {
    setFileBusy(true);
    try {
      if (reference.startsWith("form-file:"))
        setFile(await openFormAttachment(reference));
      else if (
        /^https:\/\/byqldosixshhuiuarszp\.supabase\.co\/storage\/v1\/object\/public\//.test(
          reference,
        )
      )
        setFile({
          url: reference,
          name: t("Foto enviada"),
          mime: "image/jpeg",
        });
      else throw Error();
    } catch {
      toast.error(t("Não foi possível abrir o anexo. Tente novamente."));
    } finally {
      setFileBusy(false);
    }
  };
  useEffect(() => {
    if (row?.unread && !action.isPending)
      action.mutate({ row, action: "read" });
  }, [row?.id, row?.unread]);
  useEffect(() => {
    onEditingChange?.(editing);
    return () => onEditingChange?.(false);
  }, [editing, onEditingChange]);
  const back = () => {
    if (editing) setDiscard(true);
    else setSelected(null);
  };
  return (
    <div className="partner-forms-surface min-w-0">
      <div className="grid min-h-[440px] gap-6 md:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.5fr)]">
        <section
          aria-label={t("Lista de respostas")}
          className={`${selected ? "hidden md:block" : ""} min-w-0 md:border-r md:pr-5`}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label={t("Buscar respostas")}
              placeholder={t("Buscar nome ou resposta...")}
              value={search}
              className="pl-9"
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <select
              aria-label={t("Filtrar por status")}
              className="min-h-10 max-w-full rounded-md border bg-background px-2 text-sm"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t("Todos os status")}</option>
              {Object.entries(statuses).map(([key, label]) => (
                <option key={key} value={key}>
                  {t(label)}
                </option>
              ))}
            </select>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <Checkbox
                checked={onlyUnread}
                onCheckedChange={(v) => {
                  setOnlyUnread(v === true);
                  setOffset(0);
                }}
              />
              {t("Não vistas")}
            </label>
          </div>
          <div className="my-2 flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {total
                ? `${offset + 1}–${Math.min(offset + 20, total)} de ${total}`
                : t("Nenhuma resposta")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("Atualizar respostas")}
              onClick={() => list.refetch()}
              disabled={list.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${list.isFetching ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
          {list.isLoading ? (
            <Skeleton className="h-40" />
          ) : list.isError ? (
            <div role="alert" className="space-y-3 py-8 text-sm">
              <p>{t("Não foi possível carregar as respostas.")}</p>
              <Button variant="outline" onClick={() => list.refetch()}>
                {t("Tentar novamente")}
              </Button>
            </div>
          ) : !rows.length ? (
            <div className="py-12 text-center">
              <ClipboardList className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="font-medium">
                {search || status || onlyUnread
                  ? t("Nenhuma resposta neste filtro")
                  : t("Ainda não há respostas")}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {search || status || onlyUnread
                  ? t("Ajuste a busca ou os filtros para continuar.")
                  : t("Compartilhe o link do formulário para começar.")}
              </p>
            </div>
          ) : (
            <div className="max-h-[55dvh] space-y-1 overflow-y-auto">
              {rows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => choose(item)}
                  aria-pressed={selected === item.id}
                  className={`w-full rounded-md p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected === item.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                >
                  <div className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold">
                      {title(item)}
                    </span>
                    {item.unread && (
                      <span
                        className="mt-1 h-2 w-2 shrink-0 rounded-full bg-red-600"
                        aria-label={t("Nova resposta")}
                      />
                    )}
                  </div>
                  <p
                    className={`mt-1 text-xs ${selected === item.id ? "text-primary-foreground/75" : "text-muted-foreground"}`}
                  >
                    {date(item.submitted_at)}
                  </p>
                  <span className="mt-2 inline-block text-xs">
                    {t(statuses[item.workflow_status])}
                    {item.edit_history.length ? t(" · Corrigida") : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
          {total > 20 && (
            <div className="mt-4 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!offset || list.isFetching}
                onClick={() => setOffset((v) => Math.max(0, v - 20))}
              >
                {t("Anterior")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + 20 >= total || list.isFetching}
                onClick={() => setOffset((v) => v + 20)}
              >
                {t("Próxima")}
              </Button>
            </div>
          )}
        </section>
        <section
          aria-label={t("Detalhes da resposta")}
          className={`${!selected ? "hidden md:block" : ""} min-w-0`}
        >
          {!selected ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
              <ClipboardList className="mb-4 h-9 w-9 text-muted-foreground" />
              <h3 className="font-semibold">{t("Selecione uma resposta")}</h3>
              <p className="mt-2 max-w-xs text-sm text-muted-foreground">
                {t(
                  "Veja os dados enviados, acompanhe o status e consulte o histórico de correções.",
                )}
              </p>
            </div>
          ) : detail.isLoading ? (
            <Skeleton className="h-64" />
          ) : detail.isError || !row ? (
            <div className="space-y-3 py-10">
              <p>{t("Não foi possível abrir esta resposta.")}</p>
              <Button variant="outline" onClick={() => detail.refetch()}>
                {t("Tentar novamente")}
              </Button>
              <Button variant="ghost" onClick={back}>
                {t("Voltar à lista")}
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              <header>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mb-3 gap-2 md:hidden"
                  onClick={back}
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t("Respostas")}
                </Button>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-xl font-semibold">
                      {title(row)}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("Recebida em")} {date(row.submitted_at)}
                    </p>
                  </div>
                  <Badge
                    className={`${statusClass[row.workflow_status]} text-white`}
                  >
                    {t(statuses[row.workflow_status])}
                  </Badge>
                </div>
              </header>
              <div className="flex flex-wrap items-center gap-2 border-b pb-4">
                {canManage && (
                  <>
                    <select
                      aria-label={t("Alterar status da resposta")}
                      disabled={editing || action.isPending}
                      className="min-h-10 rounded-md border bg-background px-2 text-sm"
                      value={row.workflow_status}
                      onChange={(e) =>
                        perform("status", { status: e.target.value })
                      }
                    >
                      {Object.entries(statuses).map(([key, label]) => (
                        <option key={key} value={key}>
                          {t(label)}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      disabled={editing || action.isPending}
                      onClick={() => {
                        setEditing(true);
                        setAnswers(structuredClone(row.answers));
                        setFields(structuredClone(row.fields ?? {}));
                        setReason("");
                        setError("");
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      {t("Corrigir")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="hover:bg-red-600 hover:text-white"
                      aria-label={t("Excluir resposta")}
                      disabled={editing || action.isPending}
                      onClick={() => setDeleting(true)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
                {row.unread && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={action.isPending}
                    onClick={() => perform("read")}
                  >
                    <Check className="mr-2 h-4 w-4" />
                    {t("Marcar como vista")}
                  </Button>
                )}
              </div>
              {row.generated_records.length > 0 && (
                <div className="space-y-2 text-sm">
                  {row.generated_records.map((record, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        {record.label}:{" "}
                        {record.outcome === "created"
                          ? t("cadastro criado no sistema")
                          : t("cadastro já existente, dados preservados")}
                      </span>
                    </p>
                  ))}
                  {editing && (
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Esta correção fica na resposta. Para alterar o cadastro gerado, abra sua ficha no sistema.",
                      )}
                    </p>
                  )}
                </div>
              )}
              {Object.keys(row.fields || {}).length > 0 && (
                <dl className="space-y-3 border-b pb-4">
                  {Object.entries(row.fields).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-muted-foreground">
                        {t(fieldLabels[k] || k)}
                      </dt>
                      <dd className="break-words text-sm">
                        {k === "photo_url" ? (
                          <Answer
                            q={{
                              id: k,
                              label: fieldLabels[k],
                              type: "photo",
                              required: false,
                              options: [],
                            }}
                            value={v}
                            onFile={showFile}
                          />
                        ) : editing ? (
                          <Input
                            aria-label={`${t("Corrigir")} ${t(fieldLabels[k] || k)}`}
                            value={String(fields[k] ?? "")}
                            maxLength={4000}
                            onChange={(e) =>
                              setFields((p) => ({ ...p, [k]: e.target.value }))
                            }
                          />
                        ) : (
                          displayValue(v)
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <dl className="space-y-5">
                {row.questions.map((q) => (
                  <div key={q.id} className="min-w-0">
                    <dt>
                      <Label
                        htmlFor={`correction-${q.id}`}
                        className="text-sm text-muted-foreground"
                      >
                        {q.label}
                      </Label>
                    </dt>
                    <dd className="mt-1 text-sm">
                      {editing &&
                      !["photo", "file", "signature"].includes(q.type) ? (
                        q.type === "textarea" ? (
                          <Textarea
                            id={`correction-${q.id}`}
                            value={String(answers[q.id] ?? "")}
                            maxLength={4000}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                [q.id]: e.target.value,
                              }))
                            }
                          />
                        ) : q.type === "boolean" ? (
                          <select
                            id={`correction-${q.id}`}
                            className="min-h-10 rounded border bg-background px-3"
                            value={String(answers[q.id] ?? "")}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                [q.id]:
                                  e.target.value === ""
                                    ? ""
                                    : e.target.value === "true",
                              }))
                            }
                          >
                            <option value="">{t("Não respondida")}</option>
                            <option value="true">{t("Sim")}</option>
                            <option value="false">{t("Não")}</option>
                          </select>
                        ) : q.type === "select" ? (
                          <select
                            id={`correction-${q.id}`}
                            className="min-h-10 max-w-full rounded border bg-background px-3"
                            value={String(answers[q.id] ?? "")}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                [q.id]: e.target.value,
                              }))
                            }
                          >
                            <option value="">{t("Não respondida")}</option>
                            {q.options.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        ) : q.type === "multiselect" ? (
                          <div className="space-y-2">
                            {q.options.map((o) => (
                              <label
                                key={o}
                                className="flex items-center gap-2"
                              >
                                <Checkbox
                                  checked={
                                    Array.isArray(answers[q.id]) &&
                                    (answers[q.id] as string[]).includes(o)
                                  }
                                  onCheckedChange={(checked) =>
                                    setAnswers((p) => ({
                                      ...p,
                                      [q.id]: checked
                                        ? [
                                            ...(Array.isArray(p[q.id])
                                              ? (p[q.id] as string[])
                                              : []),
                                            o,
                                          ]
                                        : (Array.isArray(p[q.id])
                                            ? (p[q.id] as string[])
                                            : []
                                          ).filter((v) => v !== o),
                                    }))
                                  }
                                />
                                {o}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <Input
                            id={`correction-${q.id}`}
                            type={
                              q.type === "number" || q.type === "rating"
                                ? "number"
                                : q.type === "date"
                                  ? "date"
                                  : "text"
                            }
                            step="any"
                            maxLength={4000}
                            value={String(answers[q.id] ?? "")}
                            onChange={(e) =>
                              setAnswers((p) => ({
                                ...p,
                                [q.id]:
                                  (q.type === "number" ||
                                    q.type === "rating") &&
                                  e.target.value !== ""
                                    ? Number(e.target.value)
                                    : e.target.value,
                              }))
                            }
                          />
                        )
                      ) : (
                        <Answer
                          q={q}
                          value={row.answers[q.id]}
                          onFile={showFile}
                        />
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {editing && (
                <div className="sticky bottom-0 space-y-3 border-t bg-background py-4">
                  <Label htmlFor="correction-reason">
                    {t("Motivo da correção")}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="correction-reason"
                    placeholder={t(
                      "Ex.: correção de um número digitado incorretamente",
                    )}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={500}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t(
                      "O envio original e o histórico serão preservados. Os anexos originais permanecem disponíveis.",
                    )}
                  </p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      className="hover:bg-red-600 hover:text-white"
                      disabled={action.isPending}
                      onClick={() => setDiscard(true)}
                    >
                      {t("Cancelar")}
                    </Button>
                    <Button
                      disabled={action.isPending || reason.trim().length < 3}
                      onClick={async () => {
                        if (
                          await perform("edit", { answers, fields, reason })
                        ) {
                          setEditing(false);
                          toast.success(t("Correção registrada"));
                        }
                      }}
                    >
                      {action.isPending && (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      )}
                      {t("Salvar correção")}
                    </Button>
                  </div>
                </div>
              )}
              {row.edit_history.length > 0 && (
                <details className="border-t pt-4">
                  <summary className="cursor-pointer text-sm font-medium">
                    {t("Editado após envio ·")} {row.edit_history.length}{" "}
                    {row.edit_history.length === 1
                      ? t("correção")
                      : t("correções")}
                  </summary>
                  <div className="mt-4 space-y-5">
                    {row.edit_history.map((entry, i) => (
                      <article key={i} className="space-y-2 text-sm">
                        <p className="font-medium">
                          {date(entry.at)}
                          {entry.by_name ? ` · ${entry.by_name}` : ""}
                        </p>
                        <p>{entry.reason}</p>
                        {Object.keys(entry.before_fields ?? {})
                          .filter(
                            (k) =>
                              JSON.stringify(entry.before_fields?.[k]) !==
                              JSON.stringify(entry.after_fields?.[k]),
                          )
                          .map((k) => (
                            <p
                              key={k}
                              className="break-words text-xs text-muted-foreground"
                            >
                              {t(fieldLabels[k] || k)}:{" "}
                              {displayValue(entry.before_fields?.[k])} →{" "}
                              {displayValue(entry.after_fields?.[k])}
                            </p>
                          ))}
                        {row.questions
                          .filter(
                            (q) =>
                              JSON.stringify(entry.before[q.id]) !==
                              JSON.stringify(entry.after[q.id]),
                          )
                          .map((q) => (
                            <p
                              key={q.id}
                              className="break-words text-xs text-muted-foreground"
                            >
                              {q.label}: {displayValue(entry.before[q.id])} →{" "}
                              {displayValue(entry.after[q.id])}
                            </p>
                          ))}
                      </article>
                    ))}
                    <details>
                      <summary className="cursor-pointer text-sm">
                        {t("Ver envio original")}
                      </summary>
                      <dl className="mt-3 space-y-3">
                        {Object.entries(
                          row.edit_history[0].before_fields ?? {},
                        ).map(([k, v]) => (
                          <div key={k}>
                            <dt className="text-xs text-muted-foreground">
                              {t(fieldLabels[k] || k)}
                            </dt>
                            <dd className="text-sm">
                              {k === "photo_url" ? (
                                <Answer
                                  q={{
                                    id: k,
                                    label: fieldLabels[k],
                                    type: "photo",
                                    required: false,
                                    options: [],
                                  }}
                                  value={v}
                                  onFile={showFile}
                                />
                              ) : (
                                displayValue(v)
                              )}
                            </dd>
                          </div>
                        ))}
                        {row.questions.map((q) => (
                          <div key={q.id}>
                            <dt className="text-xs text-muted-foreground">
                              {q.label}
                            </dt>
                            <dd className="text-sm">
                              <Answer
                                q={q}
                                value={row.edit_history[0].before[q.id]}
                                onFile={showFile}
                              />
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </div>
                </details>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
      {fileBusy && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("Abrindo anexo...")}
        </p>
      )}
      <Dialog open={!!file} onOpenChange={(open) => !open && setFile(null)}>
        <DialogContent className="partner-forms-surface z-[100] flex h-[92dvh] max-w-5xl flex-col p-5">
          <DialogHeader>
            <DialogTitle className="break-all pr-8">{file?.name}</DialogTitle>
          </DialogHeader>
          {file && (
            <>
              <Button asChild variant="outline" className="w-fit">
                <a
                  href={file.url}
                  download={file.name}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("Baixar arquivo")}
                </a>
              </Button>
              {file.mime.startsWith("image/") ? (
                <img
                  src={file.url}
                  alt={file.name}
                  className="min-h-0 flex-1 object-contain"
                />
              ) : (
                <iframe
                  title={file.name}
                  sandbox="allow-same-origin"
                  src={file.url}
                  className="min-h-0 w-full flex-1 border-0"
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting}
        onOpenChange={(v) => !action.isPending && setDeleting(v)}
      >
        <AlertDialogContent className="partner-forms-surface">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Excluir esta resposta?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                "Esta ação remove a resposta e o acesso aos seus anexos. Cadastros gerados permanecem no sistema.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={action.isPending}>
              {t("Cancelar")}
            </AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={action.isPending}
              onClick={async () => {
                if (await perform("delete")) {
                  setDeleting(false);
                  setSelected(null);
                  toast.success(t("Resposta excluída"));
                }
              }}
            >
              {t("Excluir resposta")}
            </Button>
          </AlertDialogFooter>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={discard} onOpenChange={setDiscard}>
        <AlertDialogContent className="partner-forms-surface">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Descartar esta correção?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                "A resposta enviada será preservada. Suas alterações ainda não foram salvas.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Continuar editando")}</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={() => {
                setEditing(false);
                setDiscard(false);
              }}
            >
              {t("Descartar correção")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
