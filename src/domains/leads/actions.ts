"use server"

import { revalidatePath } from "next/cache"
import { ZodError } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { getCurrentUserId } from "@/domains/_shared/current-agency"
import {
  bulkUpdateSubmissionStatusSchema,
  updateSubmissionStatusSchema,
} from "./schemas/submission"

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
  // Static, localized user-facing message. The original error (if any)
  // is only logged server-side so the user never sees Supabase codes.
  if (readErr || !current) {
    console.error("updateSubmissionStatusAction read failed:", readErr)
    throw new Error("Submissao nao encontrada.")
  }

  const { error: updateErr } = await supabase
    .from("trip_submissions")
    .update({ status: parsed.toStatus })
    .eq("id", submissionId)
  if (updateErr) {
    console.error("updateSubmissionStatusAction update failed:", updateErr)
    throw new Error("Nao foi possivel atualizar o status.")
  }

  const { error: historyErr } = await supabase.from("submission_status_history").insert({
    submission_id: submissionId,
    from_status: current.status,
    to_status: parsed.toStatus,
    changed_by_user_id: userId,
  })
  if (historyErr) {
    console.error("updateSubmissionStatusAction history insert failed:", historyErr)
    throw new Error("Nao foi possivel registrar a alteracao.")
  }

  revalidatePath(`/trips/${current.trip_group_id}`, "layout")
}

export async function bulkUpdateSubmissionStatusAction(
  submissionIds: string[],
  toStatus: string,
  tripId: string
): Promise<void> {
  // Validate all inputs BEFORE any database call so a bad payload never
  // partially mutates the table. ZodError is caught and converted to a
  // static, localized user-facing message.
  let parsed
  try {
    parsed = bulkUpdateSubmissionStatusSchema.parse({ tripId, toStatus, submissionIds })
  } catch (err) {
    if (err instanceof ZodError) {
      console.error("bulkUpdateSubmissionStatusAction validation failed:", err.issues)
    }
    throw new Error("Selecao invalida para atualizacao em massa.")
  }

  const supabase = await createClient()
  const userId = await getCurrentUserId()
  const { data: rows, error: readErr } = await supabase
    .from("trip_submissions")
    .select("id, status")
    .in("id", parsed.submissionIds)
  if (readErr) {
    console.error("bulkUpdateSubmissionStatusAction read failed:", readErr)
    throw new Error("Nao foi possivel carregar as submissoes.")
  }
  for (const row of rows ?? []) {
    if (row.status === parsed.toStatus) continue
    const { error: updateErr } = await supabase.from("trip_submissions").update({ status: parsed.toStatus }).eq("id", row.id)
    if (updateErr) {
      console.error("bulkUpdateSubmissionStatusAction update failed:", updateErr)
      throw new Error("Nao foi possivel atualizar todas as submissoes.")
    }

    const { error: historyErr } = await supabase.from("submission_status_history").insert({
      submission_id: row.id,
      from_status: row.status,
      to_status: parsed.toStatus,
      changed_by_user_id: userId,
    })
    if (historyErr) {
      console.error("bulkUpdateSubmissionStatusAction history insert failed:", historyErr)
      throw new Error("Nao foi possivel registrar todas as alteracoes.")
    }
  }
  revalidatePath(`/trips/${parsed.tripId}`, "layout")
}
