"use client"

import { RequiredIndicator } from "@/components/ui/required-indicator"
import { formatPhoneBR } from "@/lib/contact"
import {
  formFieldErrorId,
  formFieldHelpId,
  formFieldInputId,
  type FormFieldValue,
} from "@/domains/trips/form-field-value"
import type { FormFieldRow } from "@/domains/trips"
import { FormFieldError } from "./form-field-error"

export type { FormFieldValue } from "@/domains/trips/form-field-value"

export type FormFieldInputProps = {
  field: FormFieldRow
  value: FormFieldValue
  onChange: (next: FormFieldValue) => void
  disabled?: boolean
  /** Optional per-field error. When present, wires `aria-invalid` and `aria-describedby`. */
  error?: string
}

const TEXT_BASE =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive/30"
const TEXTAREA_BASE =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-60 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive/30"
const CHOICE_BASE =
  "space-y-2 aria-[invalid=true]:rounded-md aria-[invalid=true]:border aria-[invalid=true]:border-destructive aria-[invalid=true]:p-2 aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive/30"

/**
 * Compose the `field_<id>-help` and `field_<id>-error` ids into a single
 * `aria-describedby` value, or return undefined if neither applies.
 */
function buildDescribedBy(fieldId: string, field: FormFieldRow, hasError: boolean): string | undefined {
  const ids: string[] = []
  if (field.help_text) ids.push(formFieldHelpId(fieldId))
  if (hasError) ids.push(formFieldErrorId(fieldId))
  return ids.length === 0 ? undefined : ids.join(" ")
}

/**
 * Shared label content used by both the `<label>` (text-like / long_text)
 * and the `<legend>` (choice fields). The tag differs but the content
 * is identical, so extract it once.
 */
function FieldLabelText({ field }: { field: FormFieldRow }) {
  return (
    <>
      {field.label}
      {field.is_required && <RequiredIndicator className="ml-1" />}
    </>
  )
}

function FieldHelp({ field, fieldId }: { field: FormFieldRow; fieldId: string }) {
  if (!field.help_text) return null
  return (
    <p id={formFieldHelpId(fieldId)} className="text-xs text-muted-foreground">
      {field.help_text}
    </p>
  )
}

function TextLikeInput({
  field,
  value,
  onChange,
  kind,
  fieldId,
  disabled,
  error,
}: {
  field: FormFieldRow
  value: FormFieldValue
  onChange: (next: FormFieldValue) => void
  kind: "short_text" | "number" | "date" | "email" | "phone"
  fieldId: string
  disabled?: boolean
  error?: string
}) {
  const id = formFieldInputId(fieldId)
  const ariaDescribedBy = buildDescribedBy(fieldId, field, Boolean(error))
  const ariaInvalid = error ? true : undefined
  if (kind === "phone") {
    return (
      <input
        id={id}
        name={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        placeholder={field.placeholder ?? "(11) 99999-9999"}
        required={field.is_required}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        disabled={disabled}
        maxLength={16}
        value={value == null ? "" : String(value)}
        onChange={(e) => onChange(formatPhoneBR(e.target.value))}
        className={TEXT_BASE}
      />
    )
  }
  return (
    <input
      id={id}
      name={id}
      type={kind}
      placeholder={field.placeholder ?? ""}
      required={field.is_required}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      disabled={disabled}
      value={value == null ? "" : String(value)}
      onChange={(e) => onChange(e.target.value)}
      className={TEXT_BASE}
    />
  )
}

function LongTextInput({
  field,
  value,
  onChange,
  fieldId,
  disabled,
  error,
}: {
  field: FormFieldRow
  value: FormFieldValue
  onChange: (next: FormFieldValue) => void
  fieldId: string
  disabled?: boolean
  error?: string
}) {
  const id = formFieldInputId(fieldId)
  const ariaDescribedBy = buildDescribedBy(fieldId, field, Boolean(error))
  const ariaInvalid = error ? true : undefined
  return (
    <textarea
      id={id}
      name={id}
      placeholder={field.placeholder ?? ""}
      required={field.is_required}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      disabled={disabled}
      rows={4}
      value={value == null ? "" : String(value)}
      onChange={(e) => onChange(e.target.value)}
      className={TEXTAREA_BASE}
    />
  )
}

function ChoiceGroup({
  field,
  value,
  onChange,
  fieldId,
  disabled,
  error,
}: {
  field: FormFieldRow
  value: FormFieldValue
  onChange: (next: FormFieldValue) => void
  fieldId: string
  disabled?: boolean
  error?: string
}) {
  const isMulti = field.type === "multi_choice"
  const selected: string[] = isMulti && Array.isArray(value) ? value : []
  const id = formFieldInputId(fieldId)
  const ariaDescribedBy = buildDescribedBy(fieldId, field, Boolean(error))
  const ariaInvalid = error ? true : undefined
  return (
    <fieldset
      id={id}
      aria-required={field.is_required || undefined}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      disabled={disabled}
      className={CHOICE_BASE}
    >
      <legend className="text-sm font-medium">
        <FieldLabelText field={field} />
      </legend>
      {field.options?.map((opt) => {
        const isChecked = isMulti
          ? selected.includes(opt.value)
          : opt.value === value
        return (
          <label key={opt.value} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type={isMulti ? "checkbox" : "radio"}
              name={id}
              value={opt.value}
              disabled={disabled}
              checked={!!isChecked}
              onChange={() => {
                if (isMulti) {
                  onChange(isChecked ? selected.filter((v) => v !== opt.value) : [...selected, opt.value])
                } else {
                  onChange(opt.value)
                }
              }}
            />
            {opt.label}
          </label>
        )
      })}
    </fieldset>
  )
}

export function FormFieldInput({
  field,
  value,
  onChange,
  disabled,
  error,
}: FormFieldInputProps) {
  const inputId = formFieldInputId(field.id)

  if (field.type === "single_choice" || field.type === "multi_choice") {
    return (
      <div className="space-y-2">
        <ChoiceGroup
          field={field}
          value={value}
          onChange={onChange}
          fieldId={field.id}
          disabled={disabled}
          error={error}
        />
        <FieldHelp field={field} fieldId={field.id} />
        <FormFieldError fieldId={field.id} error={error} />
      </div>
    )
  }

  if (field.type === "long_text") {
    return (
      <div className="space-y-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          <FieldLabelText field={field} />
        </label>
        <FieldHelp field={field} fieldId={field.id} />
        <LongTextInput
          field={field}
          value={value}
          onChange={onChange}
          fieldId={field.id}
          disabled={disabled}
          error={error}
        />
        <FormFieldError fieldId={field.id} error={error} />
      </div>
    )
  }

  const kind: "short_text" | "number" | "date" | "email" | "phone" =
    field.type === "number" ? "number" :
    field.type === "date" ? "date" :
    field.type === "email" ? "email" :
    field.type === "phone" ? "phone" :
    "short_text"

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="text-sm font-medium">
        <FieldLabelText field={field} />
      </label>
      <FieldHelp field={field} fieldId={field.id} />
      <TextLikeInput
        field={field}
        value={value}
        onChange={onChange}
        kind={kind}
        fieldId={field.id}
        disabled={disabled}
        error={error}
      />
      <FormFieldError fieldId={field.id} error={error} />
    </div>
  )
}
