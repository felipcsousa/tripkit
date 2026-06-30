import type { FormFieldRow } from "@/domains/trips"

/**
 * Test factory for `FormFieldRow`. Provides a fully-typed row that
 * callers can override field-by-field, so tests do not have to repeat
 * the 11-property shape (or smuggle in `as never` casts).
 */
export function makeFormField(overrides: Partial<FormFieldRow> = {}): FormFieldRow {
  return {
    id: overrides.id ?? "f1",
    trip_group_id: overrides.trip_group_id ?? "tg-1",
    type: overrides.type ?? "short_text",
    label: overrides.label ?? "Field label",
    placeholder: overrides.placeholder ?? null,
    help_text: overrides.help_text ?? null,
    is_required: overrides.is_required ?? false,
    sort_order: overrides.sort_order ?? 0,
    options: overrides.options ?? null,
    deleted_at: overrides.deleted_at ?? null,
    created_at: overrides.created_at ?? "",
    updated_at: overrides.updated_at ?? "",
  }
}
