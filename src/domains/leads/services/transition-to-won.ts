import "server-only"
import { transitionToWonWithPaymentPlan } from "@/domains/payments/repositories/transition-to-won"
import type { PaymentMethod } from "@/domains/payments/schemas/payment-plan"

export interface TransitionLeadToWonWithPaymentPlanInput {
  submissionId: string
  userId: string
  totalCents: number
  paymentPlan: {
    depositCents: number
    installmentCount: number
    firstDueDate: string
    paymentMethod: PaymentMethod
    notes?: string
  }
}

/**
 * Orchestration helper for the "won + create plan now" branch of
 * `updateSubmissionStatusAction`. Composes the payment RPC into a
 * single-shaped helper so the action stays flat and the helper is
 * testable in isolation with a mocked repository.
 *
 * The `metadata.closed_value_cents` audit value is the same number as
 * the payment total — the submission moves to "won" with that value as
 * its closed deal, and the plan's installments sum to it (the SQL RPC
 * enforces this invariant via `sum-check`).
 */
export async function transitionLeadToWonWithPaymentPlan(
  input: TransitionLeadToWonWithPaymentPlanInput
): Promise<{ planId: string }> {
  const { paymentPlan, ...rest } = input
  return transitionToWonWithPaymentPlan({
    submissionId: rest.submissionId,
    userId: rest.userId,
    totalCents: rest.totalCents,
    depositCents: paymentPlan.depositCents,
    installmentCount: paymentPlan.installmentCount,
    firstDueDate: paymentPlan.firstDueDate,
    paymentMethod: paymentPlan.paymentMethod,
    notes: paymentPlan.notes,
    metadata: { closed_value_cents: rest.totalCents },
  })
}
