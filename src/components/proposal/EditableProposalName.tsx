import { Pencil } from "lucide-react";
export function EditableProposalName({
  value,
  onChange,
  placeholder,
  label,
  maxLength = 80,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  maxLength?: number;
}) {
  return (
    <span
      className="dp-editable"
      title="Clique no nome para editar"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <span className="dp-editable-measure" aria-hidden>
        {value || placeholder}
      </span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        aria-label={label}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <Pencil aria-hidden />
    </span>
  );
}
