"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { ZodError } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { getCurrentUserId } from "@/domains/_shared/current-agency"
import {
  bulkUpdateSubmissionStatusSchema,
  updateSubmissionStatusSchema,
  validateStatusMetadata,
} from "./schemas/submission"

export async function updateSubmissionStatusAction(submissionId: string, formData: FormData): Promise<void> {
  const toStatus = String(formData.get("toStatus") ?? "")
  const rawMetadata = formData.get("metadata")
  const metadataJson = typeof rawMetadata === "string" && rawMetadata.length > 0 ? rawMetadata : "{}"

  // Validate the status itself first.
  const parsed = updateSubmissionStatusSchema.parse({ submissionId, toStatus })

  // Validate metadata against the SPECIFIC status schema (not a union).
  // Cross-status fields are rejected here, before any DB call.
  let metadata: Record<string, unknown>
  try {
    metadata = validateStatusMetadata(parsed.toStatus, JSON.parse(metadataJson))
  } catch (err) {
    if (err instanceof ZodError) {
      console.error("updateSubmissionStatusAction metadata validation failed:", err.issues)
    }
    throw new Error("Dados invalidos para a transicao.")
  }

  const supabase = await createClient()
  // Auth boundary check (defense-in-depth): throws "unauthenticated" if
  // there is no JWT, before any DB call. The RPC also checks auth.uid()
  // internally so the audit trail is attributed to the actual caller.
  await getCurrentUserId()

  // Single atomic RPC call: ownership check + status update + history insert.
  // The RPC reads auth.uid() internally so the audit trail is attributed
  // to the actual caller (not a caller-supplied value).
  const { error: rpcErr } = await supabase.rpc("transition_submission_status", {
    p_submission_id: parsed.submissionId,
    p_to_status: parsed.toStatus,
    p_metadata: metadata,
  })
  if (rpcErr) {
    console.error("updateSubmissionStatusAction RPC failed:", rpcErr)
    throw new Error("Nao foi possivel atualizar o status.")
  }

  // Fetch the agency_id + trip_group_id for cache invalidation.
  const { data: ctx } = await supabase
    .from("trip_submissions")
    .select("trip_group_id, trip_groups(agency_id)")
    .eq("id", parsed.submissionId)
    .single()
  const row = ctx as unknown as
    | { trip_group_id: string; trip_groups: { agency_id: string } }
    | null
  const agencyId = row?.trip_groups?.agency_id
  const tripId = row?.trip_group_id

  // Invalidate metric cache tags. Next 16 requires an explicit cache-life
  // profile; "max" marks the entries stale (stale-while-revalidate) which
  // is the documented default for on-demand revalidation in Server Actions.
  if (agencyId) revalidateTag(`metrics:agency:${agencyId}`, "max")
  if (tripId) revalidateTag(`metrics:trip:${tripId}`, "max")
  if (tripId) revalidatePath(`/trips/${tripId}`, "layout")
}

export async function bulkUpdateSubmissionStatusAction(
  submissionIds: string[],
  toStatus: string,
  tripId: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  // Validate all inputs BEFORE any database call so a bad payload never
  // partially mutates the table. ZodError is caught and converted to a
  // static, localized user-facing message.
  let parsed
  try {
    parsed = bulkUpdateSubmissionStatusSchema.parse({ tripId, toStatus, submissionIds, metadata })
  } catch (err) {
    if (err instanceof ZodError) {
      console.error("bulkUpdateSubmissionStatusAction validation failed:", err.issues)
    }
    throw new Error("Selecao invalida para atualizacao em massa.")
  }

  // Validate metadata against the SPECIFIC target status schema (same
  // gate as the single-row action). Cross-status fields are rejected
  // here, before any DB write.
  try {
    validateStatusMetadata(parsed.toStatus, parsed.metadata)
  } catch (err) {
    if (err instanceof ZodError) {
      console.error("bulkUpdateSubmissionStatusAction metadata validation failed:", err.issues)
    }
    throw new Error("Dados invalidos para a transicao.")
  }

  const supabase = await createClient()
  const userId = await getCurrentUserId()
  // Single read also fetches the agency_id (via trip_groups) once, so we
  // can invalidate metric cache tags without a second round-trip.
  const { data: rows, error: readErr } = await supabase
    .from("trip_submissions")
    .select("id, status, trip_groups(agency_id)")
    .in("id", parsed.submissionIds)
  if (readErr) {
    console.error("bulkUpdateSubmissionStatusAction read failed:", readErr)
    throw new Error("Nao foi possivel carregar as submissoes.")
  }
  const agencyId = (
    rows as unknown as Array<{ trip_groups?: { agency_id?: string } }>
  )?.[0]?.trip_groups?.agency_id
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
  if (agencyId) revalidateTag(`metrics:agency:${agencyId}`, "max")
  revalidateTag(`metrics:trip:${parsed.tripId}`, "max")
  revalidatePath(`/trips/${parsed.tripId}`, "layout")
}
