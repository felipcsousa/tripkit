import { z } from "zod"

export const formFieldTypeSchema = z.enum([
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "date",
  "single_choice",
  "multi_choice",
])
export type FormFieldType = z.infer<typeof formFieldTypeSchema>

export const formFieldOptionSchema = z.object({
  value: z.string().min(1).max(120),
  label: z.string().min(1).max(200),
})

const formFieldBaseSchema = z.object({
  tripGroupId: z.string().uuid(),
  type: formFieldTypeSchema,
  label: z.string().min(1).max(200),
  placeholder: z.string().max(200).nullable().optional(),
  helpText: z.string().max(500).nullable().optional(),
  isRequired: z.boolean().default(false),
  sortOrder: z.number().int().min(0),
  options: z.array(formFieldOptionSchema).max(50).nullable().optional(),
})

// Note: choice types (single_choice / multi_choice) can be created with no
// options. The agency adds them later in the field editor. If a choice
// field is published without any options, the public form will render the
// label only (no radios/checkboxes), which is harmless. We only enforce the
// 50-option cap on create — there's no "at least 1 option" rule here, by
// design (dogfood bug #13: requiring options on create blocked the entire
// choice-type flow because the action always passed options: null).
export const createFormFieldSchema = formFieldBaseSchema.refine(
  (d) => {
    if (d.options === null || d.options === undefined) return true
    return d.options.length <= 50
  },
  { message: "Limite de 50 opções por campo.", path: ["options"] }
)

export const updateFormFieldSchema = formFieldBaseSchema.partial().extend({
  id: z.string().uuid(),
})

export const reorderFormFieldsSchema = z.object({
  tripGroupId: z.string().uuid(),
  orderedIds: z.array(z.string().uuid()).min(1).max(50),
})

/**
 * Result of parsing a `options` form field. Used by the server actions
 * to communicate three outcomes to the UI without throwing:
 * - `ok: true` with a validated list, OR
 * - `ok: false` with a stable i18n-safe key the caller can map to text.
 */
export type ParseOptionsResult =
  | { ok: true; value: Array<{ value: string; label: string }> }
  | { ok: false }

/**
 * Safely parse the `options` form field. Wraps `JSON.parse` in a
 * try/catch (raw JSON.parse throws on malformed input) and then
 * validates the parsed shape with Zod. The `options` column is allowed
 * to be empty/null for non-choice fields.
 */
export function parseFormFieldOptions(raw: FormDataEntryValue | null): ParseOptionsResult {
  if (raw === null || raw === "") return { ok: true, value: [] }
  if (typeof raw !== "string") return { ok: false }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return { ok: false }
  }
  const parsed = z.array(formFieldOptionSchema).max(50).safeParse(json)
  if (!parsed.success) return { ok: false }
  return { ok: true, value: parsed.data }
}
