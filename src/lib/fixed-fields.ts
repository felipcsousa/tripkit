export interface FixedField {
  id: "full_name" | "email" | "phone" | "notes"
  label: string
  type: "text" | "email" | "tel" | "textarea"
  required: boolean
  helpText: string | null
  sortOrder: number
}

export const FIXED_FIELDS: readonly FixedField[] = [
  { id: "full_name", label: "Nome completo", type: "text", required: true, helpText: null, sortOrder: 0 },
  { id: "email", label: "Email", type: "email", required: true, helpText: null, sortOrder: 1 },
  { id: "phone", label: "Telefone", type: "tel", required: true, helpText: null, sortOrder: 2 },
  { id: "notes", label: "Observações", type: "textarea", required: false, helpText: "Opcional", sortOrder: 3 },
] as const

export const fixedFieldCount = FIXED_FIELDS.length
