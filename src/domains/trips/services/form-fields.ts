import "server-only"
import { revalidatePath } from "next/cache"
import {
  countSubmissionsByField,
  insertFormField,
  restoreFormField,
  selectFormFieldsByTrip,
  softDeleteFormField,
  updateFormField,
  type FormFieldRow,
  updateFormFieldsSortOrder,
} from "../repositories/form-fields"
import {
  createFormFieldSchema,
  reorderFormFieldsSchema,
  updateFormFieldSchema,
} from "../schemas/form-field"

/**
 * Active (non-archived) custom fields for a trip group, without response
 * counts. Cheaper than `getFormFields` because it skips the per-field
 * count aggregation. Use this when the UI only needs the field shape.
 */
export async function getActiveFormFields(tripGroupId: string): Promise<FormFieldRow[]> {
  return selectFormFieldsByTrip(tripGroupId, false)
}

export async function getFormFields(
  tripGroupId: string,
  includeDeleted = false
): Promise<(FormFieldRow & { responseCount: number })[]> {
  const [fields, counts] = await Promise.all([
    selectFormFieldsByTrip(tripGroupId, includeDeleted),
    countSubmissionsByField(tripGroupId),
  ])
  return fields.map((f) => ({ ...f, responseCount: counts[f.id] ?? 0 }))
}

export async function addFormField(
  input: Parameters<typeof createFormFieldSchema.parse>[0]
): Promise<FormFieldRow> {
  const parsed = createFormFieldSchema.parse(input)
  const row = await insertFormField({
    trip_group_id: parsed.tripGroupId,
    type: parsed.type,
    label: parsed.label,
    placeholder: parsed.placeholder ?? null,
    help_text: parsed.helpText ?? null,
    is_required: parsed.isRequired,
    sort_order: parsed.sortOrder,
    options: parsed.options ?? null,
  })
  revalidatePath(`/trips/${parsed.tripGroupId}`, "layout")
  return row
}

export async function editFormField(
  input: Parameters<typeof updateFormFieldSchema.parse>[0]
): Promise<FormFieldRow> {
  const parsed = updateFormFieldSchema.parse(input)
  const { id, tripGroupId, ...rest } = parsed
  if (!tripGroupId) throw new Error("tripGroupId required for edit")
  const patch: Record<string, unknown> = {}
  if (rest.type !== undefined) patch.type = rest.type
  if (rest.label !== undefined) patch.label = rest.label
  if (rest.placeholder !== undefined) patch.placeholder = rest.placeholder
  if (rest.helpText !== undefined) patch.help_text = rest.helpText
  if (rest.isRequired !== undefined) patch.is_required = rest.isRequired
  if (rest.sortOrder !== undefined) patch.sort_order = rest.sortOrder
  if (rest.options !== undefined) patch.options = rest.options
  const result = await updateFormField(id, tripGroupId, patch)
  revalidatePath(`/trips/${tripGroupId}`, "layout")
  return result
}

export async function archiveFormField(id: string, tripGroupId: string): Promise<void> {
  await softDeleteFormField(id, tripGroupId)
  revalidatePath(`/trips/${tripGroupId}`, "layout")
}

export async function reinstateFormField(id: string, tripGroupId: string): Promise<void> {
  await restoreFormField(id, tripGroupId)
  revalidatePath(`/trips/${tripGroupId}`, "layout")
}

export async function reorderFormFields(tripGroupId: string, orderedIds: string[]): Promise<void> {
  reorderFormFieldsSchema.parse({ tripGroupId, orderedIds })
  await updateFormFieldsSortOrder(tripGroupId, orderedIds)
  revalidatePath(`/trips/${tripGroupId}`, "layout")
}
