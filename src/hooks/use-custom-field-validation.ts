"use client"

import { useCallback, useState } from "react"
import { validateRequiredCustomFields, type PublicCustomField } from "@/domains/leads"
import type { FormFieldValue } from "@/domains/trips"

export type CustomFieldValidationMessages = {
  requiredField: string
  reviewFields: string
}

export const defaultCustomFieldValidationMessages: CustomFieldValidationMessages = {
  requiredField: "Este campo é obrigatório.",
  reviewFields: "Revise os campos marcados e envie novamente.",
}

/**
 * Shared validation state for a form that includes custom fields.
 * Owns the per-field error map and the top-level banner message.
 *
 * `validate(values)` clears the previous state and replaces it with the
 * current outcome — call it once per submit attempt; callers do not need
 * to clear before calling. The top-level banner message is owned by the
 * caller so each surface can localise the copy.
 */
export function useCustomFieldValidation(
  fields: PublicCustomField[],
  messages: CustomFieldValidationMessages = defaultCustomFieldValidationMessages,
) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [topLevelError, setTopLevelError] = useState<string | null>(null)

  const validate = useCallback(
    (values: Record<string, FormFieldValue>) => {
      const result = validateRequiredCustomFields(values, fields)
      if (result.success) {
        setFieldErrors({})
        setTopLevelError(null)
        return { success: true as const, missingFieldIds: [] }
      }
      const next: Record<string, string> = {}
      for (const id of result.missingFieldIds) {
        next[id] = messages.requiredField
      }
      setFieldErrors(next)
      setTopLevelError(messages.reviewFields)
      return { success: false as const, missingFieldIds: result.missingFieldIds }
    },
    [fields, messages.requiredField, messages.reviewFields],
  )

  const clearError = useCallback((id: string) => {
    setFieldErrors((prev) => {
      if (!prev[id]) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  return { fieldErrors, topLevelError, validate, clearError }
}
