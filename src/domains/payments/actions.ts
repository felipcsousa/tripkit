"use server"

import { revalidatePath } from "next/cache"
import {
  invalidateCustomerAffectedPaths,
} from "@/domains/_shared/cache-tags"
import {
  type ActionResult,
  isActionError,
} from "@/domains/_shared/action-result"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { markInstallmentPaidSchema, type MarkInstallmentPaidInput } from "@/domains/payments/schemas/installment"
import { updateInstallmentAsPaid } from "@/domains/payments/repositories/payment-installments"
import {
  normalizePaymentError,
  PaymentForbiddenError,
  PaymentNotFoundError,
  PaymentUnauthenticatedError,
  PaymentValidationError,
} from "@/domains/payments/errors"

export type { ActionResult }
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
