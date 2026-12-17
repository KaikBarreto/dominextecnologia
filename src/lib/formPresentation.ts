export type FormSection = { id: string; title: string; questionIds: string[] };
export type FormFormat = "none" | "phone" | "cpf" | "cnpj" | "cep";
/** `repeat`: depois do envio, oferece um novo preenchimento no mesmo aparelho (balcão/tablet). */
export type FormPresentation = { mode: "single" | "steps"; sections: FormSection[]; formats: Record<string, FormFormat>; repeat?: boolean };
export interface JourneyQuestion { id: string; label: string; required: boolean; section?: { id: string; title: string } }
export const DEFAULT_PRESENTATION: FormPresentation = { mode: "single", sections: [], formats: {} };
export function normalizePresentation(value?: Partial<FormPresentation> | null): FormPresentation {
  // `repeat` só é gravado quando ligado: formulários antigos seguem com o mesmo formato.
  return { mode: value?.mode === "steps" ? "steps" : "single", sections: Array.isArray(value?.sections) ? value.sections : [], formats: value?.formats ?? {}, ...(value?.repeat === true ? { repeat: true } : {}) };
}
export function hasFormAnswer(value: unknown) { return value !== null && value !== undefined && value !== "" && (typeof value !== "string" || !!value.trim()) && (!Array.isArray(value) || value.length > 0); }
export function formSteps(items: JourneyQuestion[], raw?: Partial<FormPresentation> | null): FormSection[] {
  const config = normalizePresentation(raw);
  const assigned = new Set<string>();
  const sections: FormSection[] = [];
  for (const s of config.sections) {
    const questionIds = items.filter(q => s.questionIds.includes(q.id) && !assigned.has(q.id)).map(q => q.id);
    questionIds.forEach(id => assigned.add(id));
    if (questionIds.length) sections.push({ ...s, questionIds });
  }
  // Preserva os blocos dos formulários de cadastro já publicados.
  const legacy = new Map<string, FormSection>();
  for (const q of items.filter(q => !assigned.has(q.id))) {
    const id = q.section?.id ?? "general";
    if (!legacy.has(id)) legacy.set(id, { id, title: q.section?.title ?? "Suas informações", questionIds: [] });
    legacy.get(id)!.questionIds.push(q.id);
  }
  sections.push(...legacy.values());
  // Sem seções configuradas: uma pergunta por etapa, no estilo de conversa.
  if (!config.sections.length && !items.some(q => q.section) && config.mode === "steps")
    return items.map(q => ({ id: q.id, title: q.label, questionIds: [q.id] }));
  return sections.length ? sections : [{ id: "general", title: "Suas informações", questionIds: [] }];
}
export function maskFormValue(raw: string, format: FormFormat = "none") {
  if (format === "none") return raw;
  const d = raw.replace(/\D/g, "").slice(0, { phone: 11, cpf: 11, cnpj: 14, cep: 8 }[format]);
  if (format === "cep") return d.replace(/^(\d{5})(\d)/, "$1-$2");
  if (format === "cpf") return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
  if (format === "cnpj") return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
  return d.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4,5})(\d{4})$/, "$1-$2");
}
export function validateFormFormat(value: unknown, format?: FormFormat): boolean {
  if (!hasFormAnswer(value) || !format || format === "none") return true;
  const d = String(value).replace(/\D/g, "");
  if (format === "phone") return d.length === 10 || d.length === 11;
  if (format === "cep") return d.length === 8;
  const n = format === "cpf" ? 11 : 14;
  if (d.length !== n || /^(\d)\1+$/.test(d)) return false;
  const digit = (base: string) => { let w = base.length - 7; const sum = [...base].reduce((s, c) => { s += Number(c) * w--; if (w < 2) w = 9; return s; }, 0); const r = 11 - sum % 11; return r > 9 ? 0 : r; };
  if (format === "cpf") {
    const check = (len: number) => { const sum = [...d.slice(0, len)].reduce((s,c,i) => s + Number(c)*(len+1-i),0); return (sum*10%11)%10; };
    return check(9) === Number(d[9]) && check(10) === Number(d[10]);
  }
  return digit(d.slice(0,12)) === Number(d[12]) && digit(d.slice(0,13)) === Number(d[13]);
}
export function presentationForQuestions(raw: FormPresentation, ids: string[]): FormPresentation {
  return { ...raw, sections: raw.sections.map(s => ({...s, questionIds: s.questionIds.filter(id => ids.includes(id))})), formats: Object.fromEntries(Object.entries(raw.formats).filter(([id]) => ids.includes(id))) };
}
/** Segundos até o formulário reabrir sozinho quando `repeat` está ligado. */
export const REPEAT_RESET_SECONDS = 15;
