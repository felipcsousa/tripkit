import { formFieldInputId } from "@/domains/trips/form-field-value"

/**
 * Per-field form error with `role="alert"`. The id follows the
 * `field_<id>-error` convention so any input can wire it via
 * `aria-describedby` — see `FormFieldInput.error`.
 */
export function FormFieldError({ fieldId, error }: { fieldId: string; error?: string }) {
  if (!error) return null
  return (
    <p id={`field_${fieldId}-error`} role="alert" className="text-xs text-destructive">
      {error}
    </p>
  )
}

/**
 * Scroll a form field into view and focus it without re-triggering scroll.
 * Centralized so both the public form and the manual lead drawer share
 * one source of truth for the focus-on-error UX.
 */
export function scrollAndFocusField(fieldId: string): void {
  if (typeof document === "undefined") return
  const el = document.getElementById(formFieldInputId(fieldId))
  el?.scrollIntoView({ behavior: "smooth", block: "center" })
  el?.focus({ preventScroll: true })
}
