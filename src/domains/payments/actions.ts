"use server"

import { revalidatePath } from "next/cache"
import {
  invalidateCustomerAffectedPaths,
} from "@/domains/_shared/cache-tags"
import {
  isActionError,
  type ActionResult,
} from "@/domains/_shared/action-result"
import { runAction } from "@/domains/_shared/run-action"
import {
  requireAgencyContext,
} from "@/domains/_shared/current-agency"
import { AgencyRoleError } from "@/domains/_shared/errors"
import {
  markInstallmentPaidSchema,
  unmarkInstallmentPaidSchema,
  type MarkInstallmentPaidInput,
  type UnmarkInstallmentPaidInput,
} from "@/domains/payments/schemas/installment"
import {
  archivePlanInputSchema,
  createPaymentPlanForSubmissionSchema,
  type CreatePaymentPlanForSubmissionInput,
} from "@/domains/payments/schemas/payment-plan"
import {
  unmarkInstallmentAsPaid,
  updateInstallmentAsPaid,
} from "@/domains/payments/repositories/payment-installments"
import {
  archiveActivePaymentPlanForSubmission,
  createPaymentPlanForSubmission,
} from "@/domains/payments/repositories/payment-plans"
import { selectSubmissionContext } from "@/domains/leads/repositories/submissions"
import {
  normalizePaymentError,
  PaymentConflictError,
  PaymentForbiddenError,
  PaymentNotFoundError,
  PaymentUnauthenticatedError,
  PaymentValidationError,
} from "@/domains/payments/errors"
import { parseLocalISODate } from "@/lib/format"

export { isActionError }

const STATIC_ERRORS = {
  unauthenticated: "Você precisa estar logado.",
  not_found: "Registro não encontrado.",
  invalid_input: "Dados inválidos.",
  forbidden: "Você não tem permissão para essa ação.",
  conflict:
    "Não foi possível registrar. A parcela pode já ter sido paga ou cancelada.",
  // Cycle 1 — T10: localized message for the active-plan conflict
  // (the create-plan RPC raises P0001 with "An active payment plan
  // already exists for this submission"). Surfaces a clear path for
  // the operator instead of the generic conflict text.
  already_active_plan:
    "Este lead já tem um plano ativo. Atualize o lead para visualizar o plano atual.",
  // Cycle 3 — T25: localized messages for the reversal flow.
  // unmark_failed covers the race where the installment was marked
  // paid, archived, or canceled between the operator clicking the
  // button and the RPC taking the lock. unmark_invalid_payload
  // covers the rare case where the schema rejects the payload
  // (an empty reason, malformed uuid, etc.) — the UI prevents these
  // but the action layer is the contract surface.
  unmark_failed: "Não foi possível estornar o pagamento. Tente novamente.",
  unmark_invalid_payload: "Motivo é obrigatório para estornar o pagamento.",
  generic: "Não foi possível concluir a operação. Tente novamente.",
} as const

function toActionError(error: unknown): string {
  // Prefer structured domain errors first; then inspect P0001 messages
  // for the create-plan active-plan conflict (RPC has no dedicated code).
  const normalized = normalizePaymentError(error)
  if (normalized instanceof PaymentUnauthenticatedError) {
    return STATIC_ERRORS.unauthenticated
  }
  if (normalized instanceof PaymentValidationError) {
    return STATIC_ERRORS.invalid_input
  }
  if (normalized instanceof PaymentForbiddenError) {
    return STATIC_ERRORS.forbidden
  }
  if (normalized instanceof PaymentNotFoundError) {
    return STATIC_ERRORS.not_found
  }
  const lower = (normalized.message ?? "").toLowerCase()
  if (lower.includes("active payment plan already exists")) {
    return STATIC_ERRORS.already_active_plan
  }
  // Raw PG object before normalizePaymentError rewrites it.
  if (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "P0001" &&
    typeof (error as { message?: string }).message === "string" &&
    (error as { message: string }).message
      .toLowerCase()
      .includes("active payment plan already exists")
  ) {
    return STATIC_ERRORS.already_active_plan
  }
  if (normalized instanceof PaymentConflictError) {
    return STATIC_ERRORS.conflict
  }
  return STATIC_ERRORS.generic
}

/** Unmark maps conflicts to a dedicated static string (not pay/conflict). */
function toUnmarkActionError(error: unknown): string {
  const normalized = normalizePaymentError(error)
  if (normalized instanceof PaymentNotFoundError) {
    return STATIC_ERRORS.not_found
  }
  if (normalized instanceof PaymentForbiddenError) {
    return STATIC_ERRORS.forbidden
  }
  if (normalized instanceof PaymentUnauthenticatedError) {
    return STATIC_ERRORS.unauthenticated
  }
  if (normalized instanceof PaymentValidationError) {
    return STATIC_ERRORS.unmark_invalid_payload
  }
  // Conflict and unknown failures share the same operator-facing string.
  return STATIC_ERRORS.unmark_failed
}

export async function payInstallment(
  input: MarkInstallmentPaidInput
): Promise<ActionResult<{ installmentId: string }>> {
  const parsed = markInstallmentPaidSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalid_input }
  }

  // H5: payments mutations require owner/admin. RLS is the backstop;
  // the JS check returns a clean localized error before the repo.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.generic }
  }

  return runAction(
    "payInstallment",
    async () => {
      await updateInstallmentAsPaid({
        installmentId: parsed.data.installmentId,
        agencyId,
        paidAt: parsed.data.paidAt ?? new Date().toISOString(),
        paidMethod: parsed.data.paidMethod,
        receiptUrl: parsed.data.receiptUrl ?? null,
        notes: parsed.data.notes ?? null,
      })
      revalidatePath("/receivables")
      invalidateCustomerAffectedPaths({})
      return { installmentId: parsed.data.installmentId }
    },
    { mapError: toActionError },
  )
}

/**
 * Cycle 3 — T25: reverse a paid installment back to pending.
 *
 * The RPC (migration 20260810100009) gates on auth.uid() +
 * agency_members membership + parent plan not archived +
 * status='paid' + cross-agency parity. The repository call mirrors
 * those checks in the JS read (defense-in-depth) and writes the
 * `[revertido YYYY-MM-DD por user X — motivo: REASON]` audit row in
 * São Paulo civil time.
 *
 * The reason string is mandatory (schema rejects whitespace-only
 * payloads) and is forwarded as-is to the repository for the audit
 * prelude. The action returns `{ installmentId }` so the existing
 * post-success revalidation pattern fits without a new wire shape.
 *
 * Error mapping: the schema rejects empty `reason` — the action
 * layer surfaces the localized `unmark_invalid_payload` message.
 * The repository's conflict (already pending / canceled / archived)
 * maps to `unmark_failed`; the raw DB message is never leaked.
 */
export async function unmarkInstallmentAsPaidAction(
  input: UnmarkInstallmentPaidInput,
): Promise<ActionResult<{ installmentId: string }>> {
  const parsed = unmarkInstallmentPaidSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.unmark_invalid_payload }
  }

  // H5: payments mutations require owner/admin. The JS check
  // returns a clean localized error before the repo; the active
  // plan gate + the RPC's auth.uid() check + the privilege trigger
  // (T13) form the defense-in-depth stack.
  let agencyId: string
  let userId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
    userId = ctx.userId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.generic }
  }

  return runAction(
    "unmarkInstallmentAsPaidAction",
    async () => {
      await unmarkInstallmentAsPaid({
        installmentId: parsed.data.installmentId,
        agencyId,
        reason: parsed.data.reason.trim(),
        revertedBy: userId,
      })
      revalidatePath("/receivables")
      invalidateCustomerAffectedPaths({})
      return { installmentId: parsed.data.installmentId }
    },
    { mapError: toUnmarkActionError },
  )
}

export async function archiveActivePaymentPlanForSubmissionAction(input: {
  submissionId: string
}): Promise<ActionResult<undefined>> {
  const parsed = archivePlanInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalid_input }
  }

  // H5: payments mutations require owner/admin. RLS is the backstop;
  // the JS check returns a clean localized error before the repo.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.generic }
  }

  return runAction(
    "archiveActivePaymentPlanForSubmissionAction",
    async () => {
      await archiveActivePaymentPlanForSubmission({
        submissionId: parsed.data.submissionId,
        agencyId,
      })
      revalidatePath("/receivables")
      // Look up the submission's trip_group_id so the per-trip cache
      // layer revalidates too. The lookup is best-effort: a failure
      // falls back to the broad customer/dashboard invalidation rather
      // than failing the whole action — the archive already succeeded
      // server-side and the user should see a success toast.
      const ctx = await selectSubmissionContext(parsed.data.submissionId).catch(
        (err) => {
          console.error(
            "[archiveActivePaymentPlanForSubmissionAction] context lookup failed",
            err,
          )
          return null
        },
      )
      if (ctx?.trip_group_id) {
        invalidateCustomerAffectedPaths({ tripId: ctx.trip_group_id })
      } else {
        invalidateCustomerAffectedPaths({})
      }
      return undefined
    },
    { mapError: toActionError },
  )
}

/**
 * Create a payment plan for an already-won submission. The only path
 * that adds a plan without mutating `trip_submissions.status` and
 * without writing a `won → won` audit row (which the legacy
 * `updateSubmissionStatusAction → transition_to_won_with_payment_plan`
 * chain would produce for an already-won lead).
 *
 * `totalCents` MUST come from the won-lead's status history metadata
 * (`closed_value_cents`) — it is not stored as a first-class column
 * on the submission, the bundle, or the form. The drawer wires the
 * metadata-derived value via `findClosedValueFromHistory`.
 *
 * Returns the new plan id on success; static localized errors
 * otherwise (raw RPC messages are NEVER forwarded to the client).
 */
export async function createPaymentPlanForSubmissionAction(
  input: CreatePaymentPlanForSubmissionInput,
): Promise<ActionResult<{ planId: string }>> {
  const parsed = createPaymentPlanForSubmissionSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalid_input }
  }

  // H5: payments mutations require owner/admin. RLS is the backstop;
  // the JS check returns a clean localized error before the repo.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.generic }
  }

  return runAction(
    "createPaymentPlanForSubmissionAction",
    async () => {
      const { planId } = await createPaymentPlanForSubmission({
        submissionId: parsed.data.submissionId,
        totalCents: parsed.data.totalCents,
        agencyId,
        depositCents: parsed.data.paymentPlan.depositCents,
        installmentCount: parsed.data.paymentPlan.installmentCount,
        firstDueDate: parsed.data.paymentPlan.firstDueDate,
        paymentMethod: parsed.data.paymentPlan.paymentMethod,
        notes: parsed.data.paymentPlan.notes,
        // Cycle 1 — T6: forward the optional paid-deposit payload. The
        // schema guarantees a fully-valid PriorDepositPaid shape when
        // this is set. We convert the date-only string into a noon-UTC
        // Date so the generated installment carries the right
        // timezone-anchored value (mirrors `parseLocalISODate`).
        // `paidAmountCents` mirrors the form's depositCents — the
        // RPC asserts equality with `amountCents` server-side, so we
        // could pick either; depositCents is what the form already
        // validated, and it is the value that ends up on the plan
        // column anyway.
        ...(parsed.data.paymentPlan.priorDepositPaid && {
          priorDepositPaid: {
            paidAt: (() => {
              const d = parseLocalISODate(
                parsed.data.paymentPlan.priorDepositPaid.paidAt,
              )
              if (!d) {
                throw new PaymentValidationError("paidAt inválido.")
              }
              return d
            })(),
            paidMethod:
              parsed.data.paymentPlan.priorDepositPaid.paidMethod,
            paidAmountCents: parsed.data.paymentPlan.depositCents,
            ...(parsed.data.paymentPlan.priorDepositPaid.receiptUrl && {
              receiptUrl:
                parsed.data.paymentPlan.priorDepositPaid.receiptUrl,
            }),
            ...(parsed.data.paymentPlan.priorDepositPaid.notes && {
              notes: parsed.data.paymentPlan.priorDepositPaid.notes,
            }),
          },
        }),
       })
      revalidatePath("/receivables")
      // Best-effort trip-scoped invalidation: the per-trip cache layer
      // matters for the submissions drawer + receivables detail view,
      // and the lookup is already wrapped in `.catch()` by sibling
      // actions so a context lookup failure cannot mask the success.
      const ctx = await selectSubmissionContext(parsed.data.submissionId).catch(
        (err) => {
          console.error(
            "[createPaymentPlanForSubmissionAction] context lookup failed",
            err,
          )
          return null
        },
      )
      if (ctx?.trip_group_id) {
        invalidateCustomerAffectedPaths({ tripId: ctx.trip_group_id })
      } else {
        invalidateCustomerAffectedPaths({})
      }
      return { planId }
    },
    { mapError: toActionError },
  )
}
