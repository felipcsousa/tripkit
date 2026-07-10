"use server"

import { revalidatePath } from "next/cache"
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
  updateTravelerScoped,
  type TravelerMatchCandidate,
} from "./repositories/travelers"
import {
  insertManualSubmission,
  selectBulkSubmissionRows,
  selectSubmissionContext,
  selectSubmissionOwnership,
  updateCustomFieldValues,
} from "./repositories/submissions"
import { isRevenueStatus } from "./services/lead-pipeline"
import {
  deleteLeadNote,
  insertLeadNote,
  selectNoteOwnership,
  updateLeadNote,
} from "./repositories/lead-notes"
import {
  createLeadNoteSchema,
  updateLeadNoteSchema,
  deleteLeadNoteSchema,
} from "./schemas/lead-note"
import {
  updateLeadContactSchema,
  updateCustomFieldValuesSchema,
} from "./schemas/lead-edit"
import {
  assertNoPaymentPlansBlockStatusChange,
  ActivePaymentPlansBlockStatusChangeError,
} from "@/domains/payments/services/active-plan-guard"
import { archiveActivePaymentPlanForSubmission } from "@/domains/payments/repositories/payment-plans"
import { parsePaymentPlanField } from "@/domains/payments/services/payment-plan-fields"
import { transitionLeadToWonWithPaymentPlan } from "./services/transition-to-won"
import { createPaymentPlanSchema } from "@/domains/payments/schemas/payment-plan"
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
  INVALID_PAYMENT_PLAN: "Revise os dados do plano e tente novamente.",
  UPDATE_STATUS_FAILED: "Não foi possível atualizar o status.",
  INVALID_BULK_SELECTION: "Seleção inválida para atualização em massa.",
  BULK_UPDATE_FAILED: "Não foi possível atualizar todas as submissões.",
  BULK_HISTORY_FAILED: "Não foi possível registrar todas as alterações.",
  BULK_ACTIVE_PLAN_BLOCKED:
    "Alguns leads têm planos ativos. Atualize esses leads individualmente.",
  ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM:
    "Este lead tem plano ativo. Abra o lead e confirme a saída de Ganho.",
  ARCHIVE_PLAN_FAILED: "Não foi possível arquivar o plano de pagamento.",
  SUBMISSION_NOT_FOUND: "Esta submissão não foi encontrada.",
  SUBMISSION_CROSS_AGENCY: "Esta submissão não pertence à sua agência.",
  NOTE_NOT_FOUND: "Esta nota não foi encontrada.",
  INVALID_NOTE_PAYLOAD: "Dados da nota inválidos.",
  INVALID_CONTACT_PAYLOAD: "Dados de contato inválidos.",
  INVALID_CUSTOM_FIELDS_PAYLOAD: "Dados dos campos personalizados inválidos.",
  CONTACT_UPDATE_FAILED: "Não foi possível atualizar o contato.",
  CUSTOM_FIELDS_UPDATE_FAILED: "Não foi possível atualizar os campos.",
  NOTE_INSERT_FAILED: "Não foi possível adicionar a nota.",
  NOTE_UPDATE_FAILED: "Não foi possível atualizar a nota.",
  NOTE_DELETE_FAILED: "Não foi possível excluir a nota.",
} as const

function mapOwnershipError(kind: "not_found" | "cross_agency"): string {
  return kind === "not_found" ? ERRORS.SUBMISSION_NOT_FOUND : ERRORS.SUBMISSION_CROSS_AGENCY
}

type OwnershipResult =
  | { kind: "ok"; travelerId?: string; tripGroupId: string }
  | { kind: "not_found" }
  | { kind: "cross_agency" }

interface ScopedMutationConfig<TParsed> {
  name: string
  schema: { safeParse: (raw: unknown) => { success: true; data: TParsed } | { success: false } }
  rawInput: unknown
  invalidError: string
  ownership: (ctx: { userId: string; agencyId: string }, parsed: TParsed) => Promise<OwnershipResult>
  ownershipErrors: { not_found: string; cross_agency: string }
  run: (parsed: TParsed, ctx: { userId: string; agencyId: string }, own: { travelerId?: string; tripGroupId: string }) => Promise<unknown>
  failureError: string
}

async function runScopedMutation<TParsed>(
  config: ScopedMutationConfig<TParsed>,
): Promise<ActionResult> {
  const result = await runAction(config.name, async () => {
    const parsed = config.schema.safeParse(config.rawInput)
    if (!parsed.success) {
      return { ok: false as const, error: config.invalidError }
    }
    const ctx = await requireAgencyContext(ERRORS.FORBIDDEN)
    const own = await config.ownership(ctx, parsed.data)
    if (own.kind !== "ok") {
      return {
        ok: false as const,
        error: own.kind === "not_found"
          ? config.ownershipErrors.not_found
          : config.ownershipErrors.cross_agency,
      }
    }
    try {
      await config.run(parsed.data, ctx, { travelerId: own.travelerId, tripGroupId: own.tripGroupId })
    } catch (err) {
      console.error(`[${config.name}] failed`, err)
      return { ok: false as const, error: config.failureError }
    }
    invalidateCustomerAffectedPaths({ tripId: own.tripGroupId })
    return { ok: true as const, data: undefined }
  })
  return "ok" in result ? result : { ok: false as const, error: result.error }
}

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
      party_size: 1,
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

const METADATA_MAX_CHARS = 10_000

async function invalidateSubmissionPath(submissionId: string) {
  const row = await selectSubmissionContext(submissionId).catch((err) => {
    console.error("[updateSubmissionStatusAction] cache invalidation lookup failed", err)
    return null
  })
  if (row?.trip_group_id) {
    invalidateCustomerAffectedPaths({ tripId: row.trip_group_id })
  }
}

/**
 * Leaving revenue with an active plan must not orphan the plan.
 * - Without confirmArchive: hard-block when any active plan exists.
 * - With confirmArchive=1: allow the transition and archive server-side
 *   after the status RPC (idempotent archive if no plan).
 */
async function enforceRevenueExitPolicy(input: {
  submissionId: string
  toStatus: string
  confirmArchive: boolean
}): Promise<
  | { ok: true; archiveAfterTransition: null }
  | { ok: true; archiveAfterTransition: { agencyId: string } }
  | { ok: false; error: string }
> {
  if (isRevenueStatus(input.toStatus)) {
    return { ok: true, archiveAfterTransition: null }
  }

  const ctx = await selectSubmissionContext(input.submissionId)
  if (!ctx) {
    return { ok: false, error: ERRORS.SUBMISSION_NOT_FOUND }
  }
  if (!isRevenueStatus(ctx.status)) {
    return { ok: true, archiveAfterTransition: null }
  }

  const agencyId = ctx.trip_groups.agency_id

  if (!input.confirmArchive) {
    try {
      await assertNoPaymentPlansBlockStatusChange({
        submissionIds: [input.submissionId],
        agencyId,
      })
    } catch (e) {
      if (e instanceof ActivePaymentPlansBlockStatusChangeError) {
        return { ok: false, error: ERRORS.ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM }
      }
      throw e
    }
    return { ok: true, archiveAfterTransition: null }
  }

  return { ok: true, archiveAfterTransition: { agencyId } }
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

    const userId = await getCurrentUserId()

    const revenueExit = await enforceRevenueExitPolicy({
      submissionId: parsed.submissionId,
      toStatus: parsed.toStatus,
      confirmArchive: formData.get("confirmArchive") === "1",
    })
    if (!revenueExit.ok) {
      return { ok: false as const, error: revenueExit.error }
    }

    // If transitioning to won with a payment plan payload, delegate
    // the atomic RPC to the orchestration helper and short-circuit.
    // Without a payment-plan field the action falls through to the
    // generic transition_submission_status RPC below (legacy path
    // for "mark won now, create plan later"). The revenue predicate
    // here protects future revenue statuses (e.g. multi-tier
    // campaigns) from accidentally triggering the plan-only branch.
    //
    // The plan field (parsed by `parsePaymentPlanField`) has three
    // states: `absent` (legacy fall-through to the generic RPC is
    // correct — empty strings are intentionally treated as absent so
    // legacy forms that always set the key with an empty body keep
    // working), `ok` (validate and dispatch to the plan RPC), and
    // `invalid` (user shipped a malformed payload — surface the
    // error WITHOUT falling through, so a malformed plan cannot
    // silently transition the lead to "won" without one).
    const rawPaymentPlan = formData.get("paymentPlan")
    const plan = parsePaymentPlanField(rawPaymentPlan, ERRORS.INVALID_PAYMENT_PLAN)
    if (isRevenueStatus(parsed.toStatus) && plan.status === "ok") {
      // Defensive: `validateStatusMetadata` already constrains
      // `closed_value_cents` to `z.number().int().positive()` upstream,
      // but the legacy path passes `metadata` directly into the RPC
      // without re-parsing. If the schema is ever loosened, `Number()` on
      // a non-numeric value silently produces NaN and the createPaymentPlan
      // schema rejects with a generic "Dados inválidos" toast. Pin the
      // contract here so a non-number / missing value surfaces as the
      // user-facing `INVALID_PAYMENT_PLAN` message instead.
      const totalCentsRaw = metadata.closed_value_cents
      const totalCents =
        typeof totalCentsRaw === "number" ? totalCentsRaw : 0
      if (!Number.isFinite(totalCents) || totalCents <= 0) {
        console.error(
          "updateSubmissionStatusAction closed_value_cents is not a finite positive number",
          { closed_value_cents: totalCentsRaw },
        )
        return { ok: false as const, error: ERRORS.INVALID_PAYMENT_PLAN }
      }
      const planParsed = createPaymentPlanSchema.safeParse({
        ...plan.value,
        submissionId: parsed.submissionId,
        totalCents,
      })
      if (!planParsed.success) {
        console.error(
          "updateSubmissionStatusAction paymentPlan validation failed:",
          planParsed.error.issues,
        )
        return { ok: false as const, error: ERRORS.INVALID_PAYMENT_PLAN }
      }
      try {
        await transitionLeadToWonWithPaymentPlan({
          submissionId: parsed.submissionId,
          userId,
          totalCents: planParsed.data.totalCents,
          paymentPlan: {
            depositCents: planParsed.data.depositCents,
            installmentCount: planParsed.data.installmentCount,
            firstDueDate: planParsed.data.firstDueDate,
            paymentMethod: planParsed.data.paymentMethod,
            notes: planParsed.data.notes,
          },
        })
      } catch (rpcErr) {
        console.error("updateSubmissionStatusAction transitionToWon RPC failed:", rpcErr)
        return { ok: false as const, error: ERRORS.UPDATE_STATUS_FAILED }
      }
      await invalidateSubmissionPath(parsed.submissionId)
      return { ok: true as const, data: undefined }
    }
    if (isRevenueStatus(parsed.toStatus) && plan.status === "invalid") {
      return { ok: false as const, error: plan.error }
    }

    const supabase = await createClient()

    const { error: rpcErr } = await supabase.rpc("transition_submission_status", {
      p_submission_id: parsed.submissionId,
      p_to_status: parsed.toStatus,
      p_metadata: metadata,
    })
    if (rpcErr) {
      console.error("updateSubmissionStatusAction RPC failed:", rpcErr)
      return { ok: false as const, error: ERRORS.UPDATE_STATUS_FAILED }
    }

    // Server-owned archive: confirmArchive means "perform archive", not
    // "trust the client to archive later". Idempotent when no active plan.
    if (revenueExit.archiveAfterTransition) {
      try {
        await archiveActivePaymentPlanForSubmission({
          submissionId: parsed.submissionId,
          agencyId: revenueExit.archiveAfterTransition.agencyId,
        })
      } catch (archiveErr) {
        console.error(
          "updateSubmissionStatusAction archive after revenue exit failed:",
          archiveErr,
        )
        return { ok: false as const, error: ERRORS.ARCHIVE_PLAN_FAILED }
      }
      // Cache soft-refresh after a successful archive; never fail the
      // transition toast if revalidation throws in tests/edge runtimes.
      try {
        revalidatePath("/receivables")
      } catch (revalErr) {
        console.error(
          "updateSubmissionStatusAction receivables revalidate failed:",
          revalErr,
        )
      }
    }

    await invalidateSubmissionPath(parsed.submissionId)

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

    // Single agency is guaranteed here. Pull it out for the plan guard.
    const [agencyId] = agencies
    if (typeof agencyId !== "string") {
      throw new Error(
        `bulkUpdateSubmissionStatusAction invariant violated: agencies.size=${agencies.size} (expected 1). ` +
          `Refusing to call payment plan guard without an agency.`,
      )
    }

    // Revenue-exit guard: leaving a revenue status ("won") would silently
    // orphan an active payment plan. Bulk can't show a confirmation
    // dialog, so we hard-block and ask the user to handle those leads one
    // at a time via the drawer (which offers the explicit
    // archive-and-exit confirmation). Only runs for non-revenue targets
    // — moving TO "won" never needs this check. The delegated payments
    // service handles the embedded agency_id filter (defense-in-depth on
    // top of RLS) so the leads action only sees a pass/fail signal.
    if (!isRevenueStatus(parsed.toStatus)) {
      try {
        await assertNoPaymentPlansBlockStatusChange({
          submissionIds: parsed.submissionIds,
          agencyId,
        })
      } catch (e) {
        if (e instanceof ActivePaymentPlansBlockStatusChangeError) {
          console.error(
            "bulkUpdateSubmissionStatusAction blocked revenue exit with active plans",
            {
              tripId: parsed.tripId,
              count: e.conflictingSubmissionIds.size,
            }
          )
          return {
            ok: false as const,
            error: ERRORS.BULK_ACTIVE_PLAN_BLOCKED,
          }
        }
        throw e
      }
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
    })
    if (rpcErr) {
      console.error("bulkUpdateSubmissionStatusAction RPC failed:", rpcErr)
      return { ok: false as const, error: ERRORS.BULK_UPDATE_FAILED }
    }

    // Multi-agency invariant: the mixed-agency pre-flight check above
    // throws if `agencies.size !== 1`, so by the time we reach this
    // line `agencyId` is guaranteed to be a string (the earlier
    // throw-on-non-string block already ran). Reused for the metric
    // emission; no second assertion is needed.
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

export async function createLeadNoteAction(rawInput: unknown): Promise<ActionResult> {
  return runScopedMutation({
    name: "createLeadNoteAction",
    schema: createLeadNoteSchema,
    rawInput,
    invalidError: ERRORS.INVALID_NOTE_PAYLOAD,
    ownership: (_ctx, parsed) => selectSubmissionOwnership(parsed.submissionId, _ctx.agencyId),
    ownershipErrors: { not_found: ERRORS.SUBMISSION_NOT_FOUND, cross_agency: ERRORS.SUBMISSION_CROSS_AGENCY },
    run: (parsed, ctx) => insertLeadNote(parsed.submissionId, ctx.userId, parsed.body),
    failureError: ERRORS.NOTE_INSERT_FAILED,
  })
}

export async function updateLeadNoteAction(rawInput: unknown): Promise<ActionResult> {
  return runScopedMutation({
    name: "updateLeadNoteAction",
    schema: updateLeadNoteSchema,
    rawInput,
    invalidError: ERRORS.INVALID_NOTE_PAYLOAD,
    ownership: (ctx, parsed) => selectNoteOwnership(parsed.noteId, ctx.agencyId),
    ownershipErrors: { not_found: ERRORS.NOTE_NOT_FOUND, cross_agency: ERRORS.SUBMISSION_CROSS_AGENCY },
    run: (parsed) => updateLeadNote(parsed.noteId, parsed.body),
    failureError: ERRORS.NOTE_UPDATE_FAILED,
  })
}

export async function deleteLeadNoteAction(rawInput: unknown): Promise<ActionResult> {
  return runScopedMutation({
    name: "deleteLeadNoteAction",
    schema: deleteLeadNoteSchema,
    rawInput,
    invalidError: ERRORS.INVALID_NOTE_PAYLOAD,
    ownership: (ctx, parsed) => selectNoteOwnership(parsed.noteId, ctx.agencyId),
    ownershipErrors: { not_found: ERRORS.NOTE_NOT_FOUND, cross_agency: ERRORS.SUBMISSION_CROSS_AGENCY },
    run: (parsed) => deleteLeadNote(parsed.noteId),
    failureError: ERRORS.NOTE_DELETE_FAILED,
  })
}

export async function updateLeadContactAction(rawInput: unknown): Promise<ActionResult> {
  return runScopedMutation({
    name: "updateLeadContactAction",
    schema: updateLeadContactSchema,
    rawInput,
    invalidError: ERRORS.INVALID_CONTACT_PAYLOAD,
    ownership: (_ctx, parsed) => selectSubmissionOwnership(parsed.submissionId, _ctx.agencyId),
    ownershipErrors: { not_found: ERRORS.SUBMISSION_NOT_FOUND, cross_agency: ERRORS.SUBMISSION_CROSS_AGENCY },
    run: (parsed, ctx, own) => updateTravelerScoped(own.travelerId!, ctx.agencyId, {
      full_name: parsed.fullName, email: parsed.email, phone: parsed.phone,
    }),
    failureError: ERRORS.CONTACT_UPDATE_FAILED,
  })
}

export async function updateLeadCustomFieldsAction(rawInput: unknown): Promise<ActionResult> {
  return runScopedMutation({
    name: "updateLeadCustomFieldsAction",
    schema: updateCustomFieldValuesSchema,
    rawInput,
    invalidError: ERRORS.INVALID_CUSTOM_FIELDS_PAYLOAD,
    ownership: (_ctx, parsed) => selectSubmissionOwnership(parsed.submissionId, _ctx.agencyId),
    ownershipErrors: { not_found: ERRORS.SUBMISSION_NOT_FOUND, cross_agency: ERRORS.SUBMISSION_CROSS_AGENCY },
    run: (parsed, ctx) => updateCustomFieldValues(parsed.submissionId, parsed.values, ctx.agencyId),
    failureError: ERRORS.CUSTOM_FIELDS_UPDATE_FAILED,
  })
}
