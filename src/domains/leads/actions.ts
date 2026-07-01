"use server"

import { invalidateCustomerAffectedPaths } from "@/domains/_shared/cache-tags"
import { emitBulkMetric } from "@/domains/leads/metrics"
import { ZodError } from "zod"
import { createClient } from "@/integrations/supabase/server"
import {
  getCurrentUserId,
  requireAgencyContext,
} from "@/domains/_shared/current-agency"
import { runAction } from "@/domains/_shared/run-action"
import type { ActionResult } from "@/domains/_shared/action-result"
import {
  bulkUpdateSubmissionStatusSchema,
  updateSubmissionStatusSchema,
  publicSubmissionPayloadSchema,
  validateStatusMetadata,
} from "./schemas/submission"
import {
  manualLeadFirstStepSchema,
  manualLeadConfirmSchema,
  manualLeadKindSchema,
  type ManualLeadFirstStepInput,
  type ManualLeadConfirmInput,
} from "./schemas/manual-lead"
import {
  findTravelerByEmailOrPhone,
  upsertTraveler,
  type TravelerMatchCandidate,
} from "./repositories/travelers"
import {
  insertManualSubmission,
  selectBulkSubmissionRows,
  selectSubmissionContext,
} from "./repositories/submissions"
import { getTripGroupForAgency } from "@/domains/trips/services/trip-groups"

const ERRORS = {
  FORBIDDEN: "Sem permissão para criar leads manuais.",
  TRIP_NOT_FOUND: "Viagem não encontrada.",
  CROSS_AGENCY: "Você não pode adicionar leads a esta viagem.",
  CLOSED: "Viagem fechada. Leads não podem ser adicionados.",
  TRAVELER_MISMATCH: "Traveler não encontrado ou não pertence à sua agência.",
  INVALID_PAYLOAD: "Verifique os campos e tente novamente.",
  SUBMIT_FAILED: "Não foi possível enviar. Tente novamente em instantes.",
  INVALID_TRANSITION: "Dados inválidos para a transição.",
  UPDATE_STATUS_FAILED: "Não foi possível atualizar o status.",
  INVALID_BULK_SELECTION: "Seleção inválida para atualização em massa.",
  BULK_UPDATE_FAILED: "Não foi possível atualizar todas as submissões.",
  BULK_HISTORY_FAILED: "Não foi possível registrar todas as alterações.",
} as const

export type CreateManualLeadResult =
  | { ok: true }
  | { needs_confirmation: true; candidate: TravelerMatchCandidate; all_matches: number }
  | { error: string }

export type SubmitPublicInterestResult = void | { error: string }

export async function submitPublicInterestAction(
  agencySlug: string,
  tripSlug: string,
  payload: unknown
): Promise<SubmitPublicInterestResult> {
  const result = await runAction("submitPublicInterestAction", async () => {
    const parsed = publicSubmissionPayloadSchema.safeParse(payload)
    if (!parsed.success) {
      return { error: ERRORS.INVALID_PAYLOAD }
    }

    const supabase = await createClient()
    const { data: submissionId, error } = await supabase.rpc("submit_public_interest", {
      p_agency_slug: agencySlug,
      p_trip_slug: tripSlug,
      p_payload: parsed.data,
    })
    if (error) {
      console.error("[submitPublicInterestAction] rpc failed", error)
      return { error: ERRORS.SUBMIT_FAILED }
    }

    // The RPC writes to trip_submissions + submission_status_history.
    // Re-fetch trip_group_id from the new submission so we can revalidate
    // the trip path. Invalidating is best-effort: the submission itself
    // already succeeded, so a lookup failure must not turn a success into
    // an error.
    const row = await selectSubmissionContext(submissionId).catch((err) => {
      console.error("[submitPublicInterestAction] cache invalidation lookup failed", err)
      return null
    })
    if (row?.trip_group_id) {
      invalidateCustomerAffectedPaths({ tripId: row.trip_group_id })
    }
  })
  return result
}

export async function createManualLeadAction(
  rawInput: unknown
): Promise<CreateManualLeadResult> {
  const result = await runAction("createManualLeadAction", async () => {
    // Explicit discriminator: the client must send kind: "first" or
    // kind: "confirm". This replaces the old shape-sniffing approach
    // ("confirm_reuse_traveler_id" in rawInput) with a named field.
    const kindResult = manualLeadKindSchema.safeParse(rawInput)
    if (!kindResult.success) {
      return { error: ERRORS.INVALID_PAYLOAD }
    }

    // Parse with the schema matching the discriminator so `input` is a
    // proper discriminated union; TypeScript narrows on input.kind
    // ("first" | "confirm") throughout the rest of the action.
    const input =
      kindResult.data.kind === "confirm"
        ? manualLeadConfirmSchema.parse(rawInput)
        : manualLeadFirstStepSchema.parse(rawInput)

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

    if (topMatch && input.kind === "first") {
      return {
        needs_confirmation: true as const,
        candidate: topMatch,
        all_matches: candidates.length,
      }
    }

    if (input.kind === "confirm") {
      if (!topMatch || topMatch.id !== input.confirm_reuse_traveler_id) {
        return { error: ERRORS.TRAVELER_MISMATCH }
      }
    }

    const travelerId = await resolveTravelerId({
      input,
      agencyId,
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

    invalidateCustomerAffectedPaths({ tripId: input.trip_group_id })

    return { ok: true as const }
  })

  // `runAction` flattens the failure branch to `{ error: string }`; on
  // success it returns the action's own return shape unchanged.
  return result
}

async function resolveTravelerId(args: {
  input: ManualLeadFirstStepInput | ManualLeadConfirmInput
  agencyId: string
  topMatch: TravelerMatchCandidate | undefined
}): Promise<{ id: string } | { error: string }> {
  const { input, agencyId, topMatch } = args
  try {
    if (topMatch && input.kind === "confirm") {
      if (input.sync_traveler_fields) {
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

export async function updateSubmissionStatusAction(
  submissionId: string,
  formData: FormData
): Promise<ActionResult> {
  const result = await runAction("updateSubmissionStatusAction", async () => {
    const toStatus = String(formData.get("toStatus") ?? "")
    const rawMetadata = formData.get("metadata")
    // Cap the raw metadata size before JSON.parse so a hostile caller
    // cannot ship a 100MB FormData blob and pin the server's CPU on a
    // giant JSON parse. The per-status schema parse below further
    // validates the shape; this only enforces an upper bound on bytes.
    const METADATA_MAX_CHARS = 10_000
    if (typeof rawMetadata === "string" && rawMetadata.length > METADATA_MAX_CHARS) {
      console.error(
        "updateSubmissionStatusAction metadata exceeds size cap",
        rawMetadata.length
      )
      return { ok: false as const, error: ERRORS.INVALID_TRANSITION }
    }
    const metadataJson = typeof rawMetadata === "string" && rawMetadata.length > 0 ? rawMetadata : "{}"

    const parsed = updateSubmissionStatusSchema.parse({ submissionId, toStatus })

    let metadata: Record<string, unknown>
    try {
      metadata = validateStatusMetadata(parsed.toStatus, JSON.parse(metadataJson))
    } catch (err) {
      if (err instanceof ZodError) {
        console.error("updateSubmissionStatusAction metadata validation failed:", err.issues)
      }
      return { ok: false as const, error: ERRORS.INVALID_TRANSITION }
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
      return { ok: false as const, error: ERRORS.UPDATE_STATUS_FAILED }
    }

    const row = await selectSubmissionContext(parsed.submissionId).catch((err) => {
      console.error("[updateSubmissionStatusAction] cache invalidation lookup failed", err)
      return null
    })
    if (row?.trip_group_id) {
      invalidateCustomerAffectedPaths({ tripId: row.trip_group_id })
    }

    return { ok: true as const, data: undefined }
  })
  return "ok" in result ? result : { ok: false as const, error: result.error }
}

export async function bulkUpdateSubmissionStatusAction(
  submissionIds: string[],
  toStatus: string,
  tripId: string,
  metadata: Record<string, unknown> = {}
): Promise<ActionResult> {
  const result = await runAction("bulkUpdateSubmissionStatusAction", async () => {
    let parsed
    try {
      parsed = bulkUpdateSubmissionStatusSchema.parse({ tripId, toStatus, submissionIds, metadata })
    } catch (err) {
      if (err instanceof ZodError) {
        console.error("bulkUpdateSubmissionStatusAction validation failed:", err.issues)
      }
      return { ok: false as const, error: ERRORS.INVALID_BULK_SELECTION }
    }

    try {
      validateStatusMetadata(parsed.toStatus, parsed.metadata)
    } catch (err) {
      if (err instanceof ZodError) {
        console.error("bulkUpdateSubmissionStatusAction metadata validation failed:", err.issues)
      }
      return { ok: false as const, error: ERRORS.INVALID_TRANSITION }
    }

    const supabase = await createClient()
    const userId = await getCurrentUserId()

    // Up-front agency check via selectBulkSubmissionRows. RLS still gates
    // the actual writes (we depend on the trip_submissions and
    // submission_status_history RLS policies to keep cross-tenant writes
    // out), but checking here gives us a clean failure message BEFORE we
    // hit the RPC and lets us skip the RPC roundtrip when the selection
    // is empty (the RPC raises if the array is empty, but we want a
    // softer localized error path for the UI).
    //
    // This JS-side check is intentionally NOT deleted in favor of the
    // RPC: the two paths surface DIFFERENT, user-facing strings. The
    // pre-flight returns INVALID_BULK_SELECTION ("Seleção inválida para
    // atualização em massa") for an empty / mixed-agency selection,
    // whereas an RPC failure returns BULK_UPDATE_FAILED ("Não foi
    // possível atualizar todas as submissões"). Dropping the JS check
    // would collapse a user-correctable bad selection into the generic
    // "update failed" toast.
    const rows = await selectBulkSubmissionRows(parsed.submissionIds)
    if (rows.length === 0) {
      return { ok: false as const, error: ERRORS.INVALID_BULK_SELECTION }
    }
    const agencies = new Set(rows.map((r) => r.trip_groups?.agency_id).filter(Boolean))
    if (agencies.size > 1) {
      console.error(
        "bulkUpdateSubmissionStatusAction rejected mixed-agency selection",
        { tripId: parsed.tripId, agencies: Array.from(agencies) }
      )
      return { ok: false as const, error: ERRORS.INVALID_BULK_SELECTION }
    }

    // Atomic update + history insert in a single transaction. The SQL
    // function `bulk_transition_submission_status` performs the
    // per-row status update and the matching history insert under one
    // PL/pgSQL transaction, so partial failures cannot leave a
    // submission with the new status but no audit row.
    //
    // RLS dependency: this function is SECURITY DEFINER and explicitly
    // checks agency_members membership. It still respects the RLS
    // policies on trip_submissions / submission_status_history for any
    // direct table writes, but those policies are the backstop; the
    // function's own check is the front line.
    const { error: rpcErr } = await supabase.rpc("bulk_transition_submission_status", {
      p_submission_ids: parsed.submissionIds,
      p_to_status: parsed.toStatus,
      p_metadata: parsed.metadata,
      p_user_id: userId,
    })
    if (rpcErr) {
      console.error("bulkUpdateSubmissionStatusAction RPC failed:", rpcErr)
      return { ok: false as const, error: ERRORS.BULK_UPDATE_FAILED }
    }

    // Multi-agency invariant: the mixed-agency pre-flight check above
    // guarantees `agencies.size === 1` here. Assert and refuse to emit
    // a metric for any other shape (size 0 = logical gap; size > 1 =
    // pre-flight bypassed).
    const [agencyId] = agencies
    if (typeof agencyId !== "string") {
      throw new Error(
        `bulkUpdateSubmissionStatusAction invariant violated: agencies.size=${agencies.size} (expected 1). ` +
          `Refusing to emit metric with ${agencies.size} agencies.`,
      )
    }

    emitBulkMetric({
      ts: new Date().toISOString(),
      count: parsed.submissionIds.length,
      toStatus: parsed.toStatus,
      tripId: parsed.tripId,
      agencyId,
    })

    invalidateCustomerAffectedPaths({ tripId: parsed.tripId })

    return { ok: true as const, data: undefined }
  })
  return "ok" in result ? result : { ok: false as const, error: result.error }
}
