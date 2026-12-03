import { useFormUnreadCounts } from "@/hooks/useFormInbox";
export function FormUnreadDot({
  formId,
  className = "",
}: {
  formId?: string;
  className?: string;
}) {
  const { data } = useFormUnreadCounts();
  const count = formId
    ? (data?.[formId] ?? 0)
    : Object.values(data ?? {}).reduce((a, b) => a + b, 0);
  return count > 0 ? (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full bg-red-600 ${className}`}
      aria-label={`${count} novas respostas de formulários`}
    />
  ) : null;
}
