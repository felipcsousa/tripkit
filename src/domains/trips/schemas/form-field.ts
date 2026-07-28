import { z } from "zod"

const formFieldTypeSchema = z.enum([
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

const formFieldOptionSchema = z.object({
  value: z.string().min(1).max(120),
  label: z.string().min(1).max(200),
})

// The base schema has NO defaults on patchable fields. Defaults belong on
// the create schema only — `updateFormFieldSchema.partial()` on a base
// with `.default()` would silently fill omitted fields with the default
// value, which would overwrite the existing column on a partial edit
// (e.g. flipping `is_required` to `false` when the caller only sends a
// new `label`). Keeping the defaults on the create schema lets the
// update schema preserve "omitted vs explicit".
const formFieldBaseSchema = z.object({
  tripGroupId: z.string().max(36).uuid(),
  type: formFieldTypeSchema,
  label: z.string().min(1).max(200),
  placeholder: z.string().max(200).nullable().optional(),
  helpText: z.string().max(500).nullable().optional(),
  isRequired: z.boolean(),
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
// `isRequired` defaults to `false` here, on the CREATE schema only, so a
// caller that omits `isRequired` on a brand-new field gets the same
// behavior as before this split — but the UPDATE schema never applies
// this default.
export const createFormFieldSchema = formFieldBaseSchema
  .extend({
    isRequired: z.boolean().default(false),
  })

export const updateFormFieldSchema = formFieldBaseSchema.partial().extend({
  id: z.string().max(36).uuid(),
})

/**
 * Strict patch schema for the `updateFormFieldAction` boundary (H9).
 *
 * This schema is the ONLY thing between the action and the `form_fields`
 * UPDATE. Unlike `updateFormFieldSchema` (which still carries the
 * service-layer's `tripGroupId` so the service can revalidate the right
 * path), this schema has no `tripGroupId`, no `id`, and no client-claimed
 * identity columns. It is `.strict()` so any key not on the allowlist —
 * in particular `trip_group_id` and `deleted_at`, which a hostile caller
 * could send to hijack a field into another trip or un-delete a removed
 * one — is rejected up-front instead of being silently dropped or, worse,
 * forwarded to the repo and persisted.
 *
 * All keys here are the snake_case patch keys the repository accepts.
 * The action translates any client-shaped camelCase input through this
 * schema BEFORE reaching the repo.
 */
export const updateFormFieldPatchSchema = z
  .object({
    label: z.string().min(1).max(200).optional(),
    placeholder: z.string().max(200).nullable().optional(),
    help_text: z.string().max(500).nullable().optional(),
    is_required: z.boolean().optional(),
    type: formFieldTypeSchema.optional(),
    options: z.array(formFieldOptionSchema).max(50).nullable().optional(),
    sort_order: z.number().int().min(0).optional(),
  })
  .strict()

export const reorderFormFieldsSchema = z.object({
  tripGroupId: z.string().max(36).uuid(),
  orderedIds: z.array(z.string().max(36).uuid()).min(1).max(50),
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
