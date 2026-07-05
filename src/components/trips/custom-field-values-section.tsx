"use client"

import { type FormFieldRow, type FormFieldValue } from "@/domains/trips"
import { FormFieldInput } from "./form-field-input"

interface Props {
  fields: FormFieldRow[]
  values: Record<string, FormFieldValue>
  onChange: (fieldId: string, next: FormFieldValue) => void
  errors?: Record<string, string>
  disabled?: boolean
}

export function CustomFieldValuesSection({ fields, values, onChange, errors, disabled }: Props) {
  // Filter out fields without a label — the form-builder shouldn't let them
  // reach this surface, but if a label-less field slips through, hide it
  // rather than render an empty heading. Implementation language never
  // leaks to the operator.
  const visibleFields = fields.filter((f) => f.label?.trim())
  if (visibleFields.length === 0) return null
  return (
    <section className="space-y-4 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-foreground">Restante do formulário</h3>
      {visibleFields.map((field) => (
        <FormFieldInput
          key={field.id}
          field={field}
          value={values[field.id] ?? null}
          onChange={(next) => onChange(field.id, next)}
          disabled={disabled}
          error={errors?.[field.id]}
        />
      ))}
    </section>
  )
}
