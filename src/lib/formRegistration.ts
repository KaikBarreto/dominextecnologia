export interface RegistrationField {
  key: string;
  label: string;
  type: string;
  required?: boolean;
  options?: string[];
}
const partner: RegistrationField[] = [
  {
    key: "partner.name",
    label: "Nome completo ou razão social",
    type: "text",
    required: true,
  },
  {
    key: "partner.document",
    label: "CPF ou CNPJ",
    type: "text",
    required: true,
  },
  { key: "partner.phone", label: "Telefone", type: "text" },
  { key: "partner.email", label: "E-mail", type: "text" },
  { key: "partner.address", label: "Endereço", type: "textarea" },
];
export const REGISTRATION_MODES: Record<
  string,
  { label: string; fields: RegistrationField[] }
> = {
  none: { label: "Somente receber respostas", fields: [] },
  supplier: { label: "Cadastrar fornecedor", fields: partner },
};

// Atualização do vínculo existente: cada campo é opcional e explicitamente mapeado.
REGISTRATION_MODES.update_customer = { label: "Atualizar este cliente", fields: partner.map(field => ({ ...field, required: false })) };
REGISTRATION_MODES.update_supplier = { label: "Atualizar este fornecedor", fields: partner.map(field => ({ ...field, required: false })) };
