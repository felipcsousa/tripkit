import type { FormFieldType } from "./schemas/form-field"

export const TYPE_LABEL: Record<FormFieldType, string> = {
  short_text: "Resposta curta",
  long_text: "Parágrafo",
  email: "Email",
  phone: "Telefone",
  number: "Número",
  date: "Data",
  single_choice: "Escolha única",
  multi_choice: "Múltipla escolha",
}
