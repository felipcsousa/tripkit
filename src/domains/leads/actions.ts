"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/integrations/supabase/server"
import { getCurrentUserId } from "@/domains/_shared/current-agency"
import { updateSubmissionStatusSchema } from "./schemas/submission"

export async function updateSubmissionStatusAction(submissionId: string, formData: FormData): Promise<void> {
  const parsed = updateSubmissionStatusSchema.parse({
    submissionId,
    toStatus: String(formData.get("toStatus") ?? ""),
  })

  const supabase = await createClient()
  const userId = await getCurrentUserId()

  const { data: current, error: readErr } = await supabase
    .from("trip_submissions")
    .select("status, trip_group_id")
    .eq("id", submissionId)
    .single()
  if (readErr || !current) throw new Error("submission_not_found")

  const { error: updateErr } = await supabase
    .from("trip_submissions")
    .update({ status: parsed.toStatus })
    .eq("id", submissionId)
  if (updateErr) throw updateErr

  const { error: historyErr } = await supabase.from("submission_status_history").insert({
    submission_id: submissionId,
    from_status: current.status,
    to_status: parsed.toStatus,
    changed_by_user_id: userId,
  })
  if (historyErr) throw historyErr

  revalidatePath(`/trips/${current.trip_group_id}`, "layout")
}

export async function bulkUpdateSubmissionStatusAction(
  submissionIds: string[],
  toStatus: string,
  tripId: string
): Promise<void> {
  if (submissionIds.length === 0) return
  const supabase = await createClient()
  const userId = await getCurrentUserId()
  const { data: rows, error: readErr } = await supabase
    .from("trip_submissions")
    .select("id, status")
    .in("id", submissionIds)
  if (readErr) throw readErr
  for (const row of rows ?? []) {
    if (row.status === toStatus) continue
    const { error: updateErr } = await supabase.from("trip_submissions").update({ status: toStatus }).eq("id", row.id)
    if (updateErr) throw updateErr

    const { error: historyErr } = await supabase.from("submission_status_history").insert({
      submission_id: row.id,
      from_status: row.status,
      to_status: toStatus,
      changed_by_user_id: userId,
    })
    if (historyErr) throw historyErr
  }
  revalidatePath(`/trips/${tripId}`, "layout")
}
