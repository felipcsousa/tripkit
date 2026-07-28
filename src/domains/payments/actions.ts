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
import { markInstallmentPaidSchema, type MarkInstallmentPaidInput } from "@/domains/payments/schemas/installment"
import {
  archivePlanInputSchema,
  createPaymentPlanForSubmissionSchema,
  type CreatePaymentPlanForSubmissionInput,
} from "@/domains/payments/schemas/payment-plan"
import { updateInstallmentAsPaid } from "@/domains/payments/repositories/payment-installments"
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

export { isActionError }

const STATIC_ERRORS = {
  unauthenticated: "Você precisa estar logado.",
  not_found: "Registro não encontrado.",
  invalid_input: "Dados inválidos.",
  forbidden: "Você não tem permissão para essa ação.",
  conflict:
    "Não foi possível registrar. A parcela pode já ter sido paga ou cancelada.",
  generic: "Não foi possível concluir a operação. Tente novamente.",
} as const

function toActionError(error: unknown): string {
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
  if (normalized instanceof PaymentConflictError) {
    return STATIC_ERRORS.conflict
  }
  return STATIC_ERRORS.generic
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
