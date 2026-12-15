import "./partner-forms.css";
import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

const copy = {
  pt: { one: "Selecione uma opção", many: "Você pode marcar mais de uma opção", single: "Escolha uma opção", search: "Buscar opção...", empty: "Nenhuma opção encontrada" },
  en: { one: "Select an option", many: "You can select more than one option", single: "Choose one option", search: "Search options...", empty: "No options found" },
  es: { one: "Selecciona una opción", many: "Puedes marcar más de una opción", single: "Elige una opción", search: "Buscar opción...", empty: "No se encontraron opciones" },
  fr: { one: "Sélectionnez une option", many: "Vous pouvez sélectionner plusieurs options", single: "Choisissez une option", search: "Rechercher une option...", empty: "Aucune option trouvée" },
};

/** The same accessible choices are used in the public page and editor preview. */
export function FormChoiceField({ id, options, value, onChange, multiple = false, disabled = false, invalid = false, labelledBy, describedBy, language = "pt" }: {
  id: string; options: string[]; value: string | string[]; onChange: (value: string | string[]) => void;
  multiple?: boolean; disabled?: boolean; invalid?: boolean; labelledBy: string; describedBy?: string; language?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const t = copy[(language?.slice(0, 2) ?? "pt") as keyof typeof copy] ?? copy.pt;
  const selected = Array.isArray(value) ? value : [];
  if (!multiple && options.length > 6) return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-labelledby={labelledBy} aria-describedby={describedBy} aria-invalid={invalid} disabled={disabled} className={cn("form-choice-select min-h-12 w-full justify-between gap-3 whitespace-normal text-left font-normal normal-case", invalid && "border-destructive")}>
      <span className={cn("min-w-0 break-words", !value && "text-muted-foreground")}>{typeof value === "string" && value ? value : t.one}</span><ChevronsUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />
    </Button></PopoverTrigger>
    <PopoverContent className="partner-forms-surface z-[250] w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-32px)] p-0" align="start">
      <Command><CommandInput placeholder={t.search} aria-label={t.search} /><CommandList className="max-h-64"><CommandEmpty>{t.empty}</CommandEmpty><CommandGroup>{options.map(option => <CommandItem key={option} value={option} onSelect={() => { onChange(option); setOpen(false); }} className="min-h-11 gap-3 whitespace-normal break-words">
        <Check className={cn("h-4 w-4 shrink-0", value === option ? "opacity-100" : "opacity-0")} /><span>{option}</span>
      </CommandItem>)}</CommandGroup></CommandList></Command>
    </PopoverContent>
  </Popover>;
  const choices = options.map((option, index) => {
    const checked = multiple ? selected.includes(option) : value === option;
    const optionId = `${id}-${index}`;
    return <Label key={option} htmlFor={optionId} className={cn("form-choice-option", checked && "is-selected", disabled && "is-disabled")}>
      {multiple ? <Checkbox id={optionId} disabled={disabled} checked={checked} onCheckedChange={next => onChange(options.filter(item => item === option ? next === true : selected.includes(item)))} />
        : <RadioGroupItem id={optionId} value={option} />}
      <span>{option}</span>
    </Label>;
  });
  return <div className="space-y-2.5"><p className="form-choice-hint">{multiple ? t.many : t.single}</p>
    {multiple ? <div id={id} role="group" aria-labelledby={labelledBy} aria-describedby={describedBy} aria-invalid={invalid} className="form-choice-grid">{choices}</div>
      : <RadioGroup id={id} disabled={disabled} value={typeof value === "string" ? value : ""} onValueChange={onChange} aria-labelledby={labelledBy} aria-describedby={describedBy} aria-invalid={invalid} className="form-choice-grid">{choices}</RadioGroup>}
  </div>;
}
