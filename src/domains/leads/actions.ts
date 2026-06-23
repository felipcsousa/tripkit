"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { ZodError } from "zod"
import { createClient } from "@/integrations/supabase/server"
import {
  getCurrentUserId,
  requireAgencyContext,
} from "@/domains/_shared/current-agency"
import { runAction } from "@/domains/_shared/action-result"
import {
  bulkUpdateSubmissionStatusSchema,
  updateSubmissionStatusSchema,
  publicSubmissionPayloadSchema,
  validateStatusMetadata,
} from "./schemas/submission"
import {
  manualLeadFirstStepSchema,
  manualLeadConfirmSchema,
  type ManualLeadFirstStepInput,
  type ManualLeadConfirmInput,
} from "./schemas/manual-lead"
import {
  findTravelerByEmailOrPhone,
  upsertTraveler,
  type TravelerMatchCandidate,
} from "./repositories/travelers"
import { insertManualSubmission } from "./repositories/submissions"
import { getTripGroupForAgency } from "@/domains/trips/services/trip-groups"

const ERRORS = {
  FORBIDDEN: "Sem permissão para criar leads manuais.",
  TRIP_NOT_FOUND: "Viagem não encontrada.",
  CROSS_AGENCY: "Você não pode adicionar leads a esta viagem.",
  CLOSED: "Viagem fechada. Leads não podem ser adicionados.",
  TRAVELER_MISMATCH: "Traveler não encontrado ou não pertence à sua agência.",
  INVALID_PAYLOAD: "Verifique os campos e tente novamente.",
  SUBMIT_FAILED: "Não foi possível enviar. Tente novamente em instantes.",
} as const

export type CreateManualLeadResult =
  | { ok: true }
  | { needs_confirmation: true; candidate: TravelerMatchCandidate; all_matches: number }
  | { error: string }

export type SubmitPublicInterestResult =
  | { ok: true }
  | { ok: false; error: string }

export async function submitPublicInterestAction(
  agencySlug: string,
  tripSlug: string,
  payload: unknown
): Promise<SubmitPublicInterestResult> {
  const parsed = publicSubmissionPayloadSchema.safeParse(payload)
  if (!parsed.success) {
    return { ok: false, error: ERRORS.INVALID_PAYLOAD }
  }

  const supabase = await createClient()
  const { data: submissionId, error } = await supabase.rpc("submit_public_interest", {
    p_agency_slug: agencySlug,
    p_trip_slug: tripSlug,
    p_payload: parsed.data,
  })
  if (error) {
    console.error("[submitPublicInterestAction] rpc failed", error)
    return { ok: false, error: ERRORS.SUBMIT_FAILED }
  }

  // The RPC writes to trip_submissions + submission_status_history.
  // Resolve the trip_group_id + agency_id from the new submission so we
  // can invalidate the exact cache tags. Next.js `revalidateTag` does
  // exact-string matching (no glob), so a literal "metrics:agency:*"
  // would never match the `metrics:agency:${agencyId}` tag the dashboard
  // registers. Cache invalidation is best-effort: the submission itself
  // already succeeded, so a lookup failure must not turn a success into
  // an error.
  try {
    const { data: ctx } = await supabase
      .from("trip_submissions")
      .select("trip_group_id, trip_groups(agency_id)")
      .eq("id", submissionId)
      .single()
    const row = ctx as unknown as
      | { trip_group_id: string; trip_groups: { agency_id: string } }
      | null
    const agencyId = row?.trip_groups?.agency_id
    const tripId = row?.trip_group_id

    if (agencyId) revalidateTag(`metrics:agency:${agencyId}`, "max")
    if (tripId) {
      revalidateTag(`metrics:trip:${tripId}`, "max")
      revalidatePath(`/trips/${tripId}`, "layout")
    }
  } catch (err) {
    console.error("[submitPublicInterestAction] cache invalidation lookup failed", err)
  }

  return { ok: true }
}

export async function createManualLeadAction(
  rawInput: unknown
): Promise<CreateManualLeadResult> {
  const result = await runAction("createManualLeadAction", async () => {
    // Discriminate "first step" vs "confirm" by the shape of the payload,
    // not by key sniffing. The schemas are .strict() so any unknown key
    // (including the discriminator itself) would fail parsing.
    const isConfirmRequest =
      typeof rawInput === "object" &&
      rawInput !== null &&
      "confirm_reuse_traveler_id" in (rawInput as Record<string, unknown>) &&
      "sync_traveler_fields" in (rawInput as Record<string, unknown>)

    const input: ManualLeadFirstStepInput | ManualLeadConfirmInput = isConfirmRequest
      ? manualLeadConfirmSchema.parse(rawInput)
      : manualLeadFirstStepSchema.parse(rawInput)

    const confirmInput: ManualLeadConfirmInput | null = isConfirmRequest
      ? (input as ManualLeadConfirmInput)
      : null

    const ctx = await requireAgencyContext(ERRORS.FORBIDDEN)
    const userId = ctx.userId
    const agencyId = ctx.agencyId

    const tripResult = await getTripGroupForAgency(input.trip_group_id, agencyId)
    if (!tripResult.ok) {
      const errorByReason: Record<typeof tripResult.reason, string> = {
        not_found: ERRORS.TRIP_NOT_FOUND,
        cross_agency: ERRORS.CROSS_AGENCY,
        closed: ERRORS.CLOSED,
      }
      return { error: errorByReason[tripResult.reason] }
    }

    const phoneDigits = input.fixed.phone.replace(/\D/g, "")
    const candidates = (
      await findTravelerByEmailOrPhone(agencyId, input.fixed.email, phoneDigits)
    )
      .slice()
      .sort((a, b) => b.submission_count - a.submission_count)
    const topMatch = candidates[0]

    if (topMatch && !isConfirmRequest) {
      return {
        needs_confirmation: true as const,
        candidate: topMatch,
        all_matches: candidates.length,
      }
    }

    if (isConfirmRequest && confirmInput) {
      if (!topMatch || topMatch.id !== confirmInput.confirm_reuse_traveler_id) {
        return { error: ERRORS.TRAVELER_MISMATCH }
      }
    }

    const travelerId = await resolveTravelerId({
      input,
      agencyId,
      confirm: confirmInput,
      topMatch,
    })
    if ("error" in travelerId) return { error: travelerId.error }

    await insertManualSubmission({
      trip_group_id: input.trip_group_id,
      traveler_id: travelerId.id,
      party_size: input.fixed.party_size,
      notes: input.fixed.notes ?? null,
      custom_field_values: input.custom,
      created_by_user_id: userId,
    })

    revalidatePath(`/trips/${input.trip_group_id}`, "layout")
    revalidateTag(`metrics:trip:${input.trip_group_id}`, "max")
    revalidateTag(`metrics:agency:${agencyId}`, "max")

    return { ok: true as const }
  })

  // `runAction` flattens the failure branch to `{ error: string }`; on
  // success it returns the action's own return shape unchanged.
  return result
}

type ConfirmInput = ReturnType<typeof manualLeadConfirmSchema.parse>

async function resolveTravelerId(args: {
  input: ReturnType<typeof manualLeadFirstStepSchema.parse>
  agencyId: string
  confirm: ConfirmInput | null
  topMatch: TravelerMatchCandidate | undefined
}): Promise<{ id: string } | { error: string }> {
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
        return { id: updated.id }
      }
      return { id: topMatch.id }
    }
    const created = await upsertTraveler({
      agency_id: agencyId,
      full_name: input.fixed.full_name,
      email: input.fixed.email,
      phone: input.fixed.phone,
    })
    return { id: created.id }
  } catch (err) {
    // Re-throw so runAction() can log + return the generic static
    // fallback. Mapping every failure to TRAVELER_MISMATCH would lie to
    // the user about a real DB / network problem.
    console.error("createManualLeadAction traveler upsert failed:", err)
    throw err
  }
}

export async function updateSubmissionStatusAction(submissionId: string, formData: FormData): Promise<void> {
  const toStatus = String(formData.get("toStatus") ?? "")
  const rawMetadata = formData.get("metadata")
  const metadataJson = typeof rawMetadata === "string" && rawMetadata.length > 0 ? rawMetadata : "{}"

  const parsed = updateSubmissionStatusSchema.parse({ submissionId, toStatus })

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
  await getCurrentUserId()

  const { error: rpcErr } = await supabase.rpc("transition_submission_status", {
    p_submission_id: parsed.submissionId,
    p_to_status: parsed.toStatus,
    p_metadata: metadata,
  })
  if (rpcErr) {
    console.error("updateSubmissionStatusAction RPC failed:", rpcErr)
    throw new Error("Nao foi possivel atualizar o status.")
  }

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
  let parsed
  try {
    parsed = bulkUpdateSubmissionStatusSchema.parse({ tripId, toStatus, submissionIds, metadata })
  } catch (err) {
    if (err instanceof ZodError) {
      console.error("bulkUpdateSubmissionStatusAction validation failed:", err.issues)
    }
    throw new Error("Selecao invalida para atualizacao em massa.")
  }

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
