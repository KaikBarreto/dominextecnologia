import { REGISTRATION_MODES, type RegistrationField } from "./formRegistration";

export interface RegistrationQuestion {
  id: string;
  label: string;
  type: string;
  required: boolean;
  description?: string;
  options: string[];
}
export type RegistrationTemplateState = Record<string, { key: string; question: RegistrationQuestion }>;

const attachment = (key: string, label: string): RegistrationField => ({ key, label, type: "file" });
const driverFiles = [attachment("driver.attachment", "CNH do motorista (foto ou PDF)")];
const vehicleFiles = [attachment("vehicle.attachment", "Documento do veículo (CRLV)")];
const partnerFiles = [attachment("partner.attachment", "Documento de identificação ou comprovante de cadastro")];
const FILES: Record<string, RegistrationField[]> = {
  driver: driverFiles, vehicle: vehicleFiles, transport: [...driverFiles, ...vehicleFiles],
  carrier: [attachment("carrier.attachment", "Comprovante de inscrição da transportadora")],
  customer: partnerFiles, supplier: partnerFiles, update_customer: partnerFiles, update_supplier: partnerFiles,
};
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const unchanged = (a: RegistrationQuestion, b: RegistrationQuestion) =>
  a.label === b.label && a.type === b.type && a.required === b.required &&
  (a.description || "") === (b.description || "") && JSON.stringify(a.options) === JSON.stringify(b.options);

export function canMapRegistrationQuestion(question: RegistrationQuestion, mode: string) {
  return (mode.startsWith("update_") ? ["text", "textarea", "phone", "email", "select"]
    : ["text", "textarea", "phone", "email", "date", "select", "number"]).includes(question.type);
}

/** Prepara apenas o rascunho. Nunca altera cadastros nem formulários já salvos. */
export function prepareRegistrationTemplate({ mode, questions, mapping, generated = {}, translate = text => text }: {
  mode: string; questions: RegistrationQuestion[]; mapping: Record<string, string>;
  generated?: RegistrationTemplateState; translate?: (text: string) => string;
}) {
  if (mode === "none") return { questions: [...questions], mapping: {}, generated: { ...generated } };
  const fields = REGISTRATION_MODES[mode]?.fields ?? [];
  const files = FILES[mode] ?? [];
  const specs = [...fields, ...files];
  const keys = new Set(specs.map(field => field.key));
  // Só descartamos campos que este editor acabou de gerar e ninguém personalizou.
  // Perguntas salvas ou escritas pelo usuário são sempre preservadas.
  const retained = questions.filter(question => {
    const origin = generated[question.id];
    return !origin || keys.has(origin.key) || !unchanged(question, origin.question);
  });
  const next = retained.map(question => ({ ...question, options: [...question.options] }));
  const tracked = Object.fromEntries(Object.entries(generated).filter(([id]) => next.some(question => question.id === id)));
  const linked: Record<string, string> = {};
  const used = new Set<string>();
  for (const spec of specs) {
    const isFile = files.includes(spec);
    const compatible = (question: RegistrationQuestion) => !used.has(question.id) &&
      (isFile ? question.type === "file" || question.type === "photo" : canMapRegistrationQuestion(question, mode));
    const candidate = next.find(question => question.id === mapping[spec.key] && compatible(question))
      ?? next.find(question => tracked[question.id]?.key === spec.key && compatible(question))
      ?? next.find(question => compatible(question) && [normalize(spec.label), normalize(translate(spec.label))].includes(normalize(question.label)));
    const defaults = {
      label: translate(spec.label), type: spec.type, required: !!spec.required, options: [...(spec.options ?? [])],
      description: isFile ? translate("Envie uma imagem ou PDF legível. Anexo opcional.")
        : spec.key.endsWith("document") || spec.key.endsWith("cpf_cnpj") ? translate("Informe somente os números do documento.") : "",
    };
    let question: RegistrationQuestion;
    if (candidate) {
      const origin = tracked[candidate.id];
      question = origin && unchanged(candidate, origin.question)
        ? { ...candidate, ...defaults }
        : { ...candidate, required: !!spec.required || candidate.required };
      next[next.findIndex(item => item.id === question.id)] = question;
      if (origin && unchanged(candidate, origin.question)) tracked[question.id] = { key: spec.key, question: { ...question, options: [...question.options] } };
    } else {
      question = { id: crypto.randomUUID(), ...defaults };
      next.push(question);
      tracked[question.id] = { key: spec.key, question: { ...question, options: [...question.options] } };
    }
    used.add(question.id);
    // Anexos ficam na resposta: não são enviados como valores de campos de cadastro.
    if (!isFile) linked[spec.key] = question.id;
  }
  return { questions: next, mapping: linked, generated: tracked };
}
