"use server"

import { revalidatePath } from "next/cache"
import {
  invalidateCustomerAffectedPaths,
} from "@/domains/_shared/cache-tags"
import { isActionError } from "@/domains/_shared/action-result"

type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string }
import {
  getCurrentAgencyId,
} from "@/domains/_shared/current-agency"
import { markInstallmentPaidSchema, type MarkInstallmentPaidInput } from "@/domains/payments/schemas/installment"
import { archivePlanInputSchema } from "@/domains/payments/schemas/payment-plan"
import { updateInstallmentAsPaid } from "@/domains/payments/repositories/payment-installments"
import { archiveActivePaymentPlanForSubmission } from "@/domains/payments/repositories/payment-plans"
import { selectSubmissionContext } from "@/domains/leads/repositories/submissions"
import {
  normalizePaymentError,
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
  return STATIC_ERRORS.generic
}

export async function payInstallment(
  input: MarkInstallmentPaidInput
): Promise<ActionResult<{ installmentId: string }>> {
  const parsed = markInstallmentPaidSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalid_input }
  }

  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return { ok: false, error: STATIC_ERRORS.unauthenticated }
  }

  try {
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
    return { ok: true, data: { installmentId: parsed.data.installmentId } }
  } catch (e) {
    console.error("[payInstallment] update failed", e)
    return { ok: false, error: toActionError(e) }
  }
}

export async function archiveActivePaymentPlanForSubmissionAction(input: {
  submissionId: string
}): Promise<ActionResult<undefined>> {
  const parsed = archivePlanInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalid_input }
  }

  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return { ok: false, error: STATIC_ERRORS.unauthenticated }
  }

  try {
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
    return { ok: true, data: undefined }
  } catch (e) {
    console.error("[archiveActivePaymentPlanForSubmissionAction] failed", e)
    return { ok: false, error: toActionError(e) }
  }
}
