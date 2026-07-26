import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { FormFieldRow } from "../types"

export type { FormFieldRow }

export async function selectFormFieldsByTrip(
  tripGroupId: string,
  includeDeleted = false
): Promise<FormFieldRow[]> {
  const supabase = await createClient()
  let query = supabase
    .from("form_fields")
    .select("*")
    .eq("trip_group_id", tripGroupId)
    .order("sort_order", { ascending: true })
  if (!includeDeleted) query = query.is("deleted_at", null)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as FormFieldRow[]
}

export async function insertFormField(
  row: Omit<
    FormFieldRow,
    "id" | "created_at" | "updated_at" | "deleted_at"
  >
): Promise<FormFieldRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("form_fields")
    .insert(row)
    .select()
    .single()
  if (error) throw error
  return data as FormFieldRow
}

export async function updateFormField(
  id: string,
  patch: Omit<
    Partial<FormFieldRow>,
    "id" | "trip_group_id" | "created_at" | "deleted_at"
  >
): Promise<FormFieldRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("form_fields")
    .update(patch)
    .eq("id", id)
    .select()
    .single()
  if (error) throw error
  return data as FormFieldRow
}

export async function softDeleteFormField(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("form_fields")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
  if (error) throw error
}

export async function restoreFormField(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("form_fields")
    .update({ deleted_at: null })
    .eq("id", id)
  if (error) throw error
}

export async function updateFormFieldsSortOrder(
  tripGroupId: string,
  orderedIds: string[]
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.rpc("reorder_form_fields", {
    p_trip_group_id: tripGroupId,
    p_ordered_ids: orderedIds,
  })
  if (error) throw error
}

export async function countSubmissionsByField(
  tripGroupId: string
): Promise<Record<string, number>> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("custom_field_values")
    .eq("trip_group_id", tripGroupId)
  if (error) throw error
  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    const values = (row.custom_field_values ?? {}) as Record<string, unknown>
    for (const key of Object.keys(values)) {
      counts[key] = (counts[key] ?? 0) + 1
    }
  }
  return counts
}
