"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { ZodError } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { getCurrentUserId, requireAgencyAdminRole } from "@/domains/_shared/current-agency"
import {
  bulkUpdateSubmissionStatusSchema,
  updateSubmissionStatusSchema,
  validateStatusMetadata,
} from "./schemas/submission"
import {
  manualLeadFirstStepSchema,
  manualLeadConfirmSchema,
  type ManualLeadFirstStepInput,
  type ManualLeadConfirmInput,
} from "./schemas/manual-lead"
import { findTravelerByEmailOrPhone, upsertTraveler, type TravelerMatchCandidate } from "./repositories/travelers"
import { insertManualSubmission } from "./repositories/submissions"
import { getTripGroupForAgency } from "@/domains/trips"

const ERRORS = {
  FORBIDDEN: "Sem permissão para criar leads manuais.",
  TRIP_NOT_FOUND: "Viagem não encontrada.",
  CROSS_AGENCY: "Você não pode adicionar leads a esta viagem.",
  CLOSED: "Viagem fechada. Leads não podem ser adicionados.",
  TRAVELER_MISMATCH: "Traveler não encontrado ou não pertence à sua agência.",
  GENERIC: "Não foi possível adicionar o lead. Tente novamente.",
} as const

export type CreateManualLeadResult =
  | { ok: true }
  | { needs_confirmation: true; candidate: TravelerMatchCandidate; all_matches: number }
  | { error: string }

async function guard<T>(
  label: string,
  fn: () => Promise<T>
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    return { ok: true, data: await fn() }
  } catch (err) {
    console.error(`createManualLeadAction ${label} failed:`, err)
    return { ok: false, error: ERRORS.GENERIC }
  }
}

export async function createManualLeadAction(rawInput: unknown): Promise<CreateManualLeadResult> {
  const isConfirmRequest =
    typeof rawInput === "object" && rawInput !== null &&
    "confirm_reuse_traveler_id" in (rawInput as Record<string, unknown>) &&
    "sync_traveler_fields" in (rawInput as Record<string, unknown>)

  const input: ManualLeadFirstStepInput | ManualLeadConfirmInput = isConfirmRequest
    ? manualLeadConfirmSchema.parse(rawInput)
    : manualLeadFirstStepSchema.parse(rawInput)

  const confirmInput: ManualLeadConfirmInput | null = isConfirmRequest
    ? (input as ManualLeadConfirmInput)
    : null

  let userId: string
  let agencyId: string
  try {
    userId = await getCurrentUserId()
    agencyId = await requireAgencyAdminRole(ERRORS.FORBIDDEN)
  } catch (err) {
    console.error("createManualLeadAction auth failed:", err)
    if (err instanceof Error && err.message === ERRORS.FORBIDDEN) {
      return { error: ERRORS.FORBIDDEN }
    }
    return { error: ERRORS.GENERIC }
  }

  const access = await guard("trip lookup", () =>
    getTripGroupForAgency(input.trip_group_id, agencyId)
  )
  if (!access.ok) return { error: access.error }
  const tripResult = access.data
  if (!tripResult.ok) {
    const reason = tripResult.reason
    const error = reason === "closed" ? ERRORS.CLOSED : ERRORS[reason === "not_found" ? "TRIP_NOT_FOUND" : "CROSS_AGENCY"]
    return { error }
  }

  const phoneDigits = input.fixed.phone.replace(/\D/g, "")
  const matchResult = await guard("traveler match", () =>
    findTravelerByEmailOrPhone(agencyId, input.fixed.email, phoneDigits)
  )
  if (!matchResult.ok) return { error: matchResult.error }
  const candidates = [...matchResult.data].sort((a, b) => b.submission_count - a.submission_count)
  const topMatch = candidates[0]

  const reuseInput = confirmInput

  if (topMatch && !isConfirmRequest) {
    return { needs_confirmation: true, candidate: topMatch, all_matches: candidates.length }
  }

  if (isConfirmRequest && reuseInput) {
    if (!topMatch || topMatch.id !== reuseInput.confirm_reuse_traveler_id) {
      return { error: ERRORS.TRAVELER_MISMATCH }
    }
  }

  const travelerId = await resolveTravelerId({
    input,
    agencyId,
    confirm: reuseInput,
    topMatch,
  })
  if (travelerId.kind === "error") return { error: travelerId.message }
  const travelerIdValue = travelerId.id

  const submissionResult = await guard("submission insert", () =>
    insertManualSubmission({
      trip_group_id: input.trip_group_id,
      traveler_id: travelerIdValue,
      party_size: input.fixed.party_size,
      notes: input.fixed.notes ?? null,
      custom_field_values: input.custom,
      created_by_user_id: userId,
    })
  )
  if (!submissionResult.ok) return { error: submissionResult.error }

  revalidatePath(`/trips/${input.trip_group_id}`, "layout")
  revalidateTag(`metrics:trip:${input.trip_group_id}`, "max")
  revalidateTag(`metrics:agency:${agencyId}`, "max")

  return { ok: true }
}

type ConfirmInput = ReturnType<typeof manualLeadConfirmSchema.parse>

async function resolveTravelerId(args: {
  input: ReturnType<typeof manualLeadFirstStepSchema.parse>
  agencyId: string
  confirm: ConfirmInput | null
  topMatch: TravelerMatchCandidate | undefined
}): Promise<{ kind: "ok"; id: string } | { kind: "error"; message: string }> {
  const { input, agencyId, confirm, topMatch } = args
  try {
    if (topMatch && confirm) {
      if (confirm.sync_traveler_fields) {
        const updated = await upsertTraveler({
          id: topMatch.id,
          agency_id: agencyId,
          full_name: input.fixed.full_name,
          email: input.fixed.email,
          phone: input.fixed.phone,
        })
        return { kind: "ok", id: updated.id }
      }
      return { kind: "ok", id: topMatch.id }
    }
    const created = await upsertTraveler({
      agency_id: agencyId,
      full_name: input.fixed.full_name,
      email: input.fixed.email,
      phone: input.fixed.phone,
    })
    return { kind: "ok", id: created.id }
  } catch (err) {
    console.error("createManualLeadAction traveler upsert failed:", err)
    return { kind: "error", message: ERRORS.GENERIC }
  }
}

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
