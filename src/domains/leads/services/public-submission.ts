import type { FormFieldType } from "@/domains/trips/schemas/form-field"

export interface PublicCustomField {
  id: string
  type: FormFieldType
  is_required: boolean
}

export function validateRequiredCustomFields(
  values: Record<string, unknown>,
  fields: PublicCustomField[]
): { success: boolean; missingFieldIds: string[] } {
  const missingFieldIds = fields
    .filter((field) => {
      if (!field.is_required) return false

      const value = values[field.id]
      if (field.type === "multi_choice") {
        return !Array.isArray(value) || value.length === 0
      }

      return value === null || value === undefined || value === ""
    })
    .map((field) => field.id)

  return {
    success: missingFieldIds.length === 0,
    missingFieldIds,
  }
}
