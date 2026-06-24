/**
 * Value contract for a single custom form field on a lead or submission.
 *
 * Lives in `src/domains/trips/form-field-value.ts` so both the renderer
 * and the validation hook (and any future domain code) can depend on it
 * without importing a UI component. The renderer is the visual layer;
 * this is the data shape.
 */

export type FormFieldValue = string | string[] | null

/**
 * DOM id conventions for custom form fields. Centralizing these keeps the
 * focus-on-error helper, the field renderer, and the validation tests in
 * lockstep so choice/radio/checkbox inputs participate in the same
 * scrolling/focus path as text inputs.
 */
export const formFieldInputId = (fieldId: string): string => `field_${fieldId}`
export const formFieldHelpId = (fieldId: string): string => `field_${fieldId}-help`
export const formFieldErrorId = (fieldId: string): string => `field_${fieldId}-error`
