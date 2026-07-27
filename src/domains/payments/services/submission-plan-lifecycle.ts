import "server-only"

import { createPaymentPlanSchema } from "@/domains/payments/schemas/payment-plan"
import type { PaymentMethod } from "@/domains/payments/schemas/payment-plan"
import { parsePaymentPlanField } from "@/domains/payments/services/payment-plan-fields"
import {
  assertNoPaymentPlansBlockStatusChange,
  ActivePaymentPlansBlockStatusChangeError,
} from "@/domains/payments/services/active-plan-guard"
import { transitionToWonWithPaymentPlan } from "@/domains/payments/repositories/transition-to-won"
import { archiveActivePaymentPlanForSubmission } from "@/domains/payments/repositories/payment-plans"

/**
 * Stable error codes for the Submission plan lifecycle module.
 * Callers (leads actions) map these to localized user-facing copy.
 */
export const SUBMISSION_PLAN_LIFECYCLE_ERROR = {
  INVALID_PAYMENT_PLAN: "INVALID_PAYMENT_PLAN",
  ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM: "ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM",
} as const

export type SubmissionPlanLifecycleErrorCode =
  (typeof SUBMISSION_PLAN_LIFECYCLE_ERROR)[keyof typeof SUBMISSION_PLAN_LIFECYCLE_ERROR]

export type WonWithPlanCommitInput = {
  submissionId: string
  totalCents: number
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: PaymentMethod
  notes?: string
}

export type WonWithPlanIntent =
  | { kind: "absent" }
  | { kind: "invalid"; error: SubmissionPlanLifecycleErrorCode }
  | { kind: "ready"; input: WonWithPlanCommitInput }

export type RevenueExitDecision =
  | { ok: true; archiveAfter: null }
  | { ok: true; archiveAfter: { agencyId: string } }
  | { ok: false; error: SubmissionPlanLifecycleErrorCode }

/**
 * Parse + validate the FormData `paymentPlan` field for a won transition.
 * Does not touch the database. Three outcomes mirror the product contract:
 * absent → legacy won-without-plan RPC; invalid → hard fail; ready → commit.
 */
export function resolveWonWithPlanIntent(input: {
  rawPaymentPlan: FormDataEntryValue | null | undefined
  submissionId: string
  closedValueCents: unknown
}): WonWithPlanIntent {
  const parsed = parsePaymentPlanField(
    input.rawPaymentPlan,
    SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
  )
  if (parsed.status === "absent") {
    return { kind: "absent" }
  }
  if (parsed.status === "invalid") {
    return {
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    }
  }

  const totalCentsRaw = input.closedValueCents
  const totalCents = typeof totalCentsRaw === "number" ? totalCentsRaw : 0
  if (!Number.isFinite(totalCents) || totalCents <= 0) {
    return {
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    }
  }

  const planParsed = createPaymentPlanSchema.safeParse({
    ...parsed.value,
    submissionId: input.submissionId,
    totalCents,
  })
  if (!planParsed.success) {
    return {
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    }
  }

  return {
    kind: "ready",
    input: {
      submissionId: planParsed.data.submissionId,
      totalCents: planParsed.data.totalCents,
      depositCents: planParsed.data.depositCents,
      installmentCount: planParsed.data.installmentCount,
      firstDueDate: planParsed.data.firstDueDate,
      paymentMethod: planParsed.data.paymentMethod,
      notes: planParsed.data.notes,
    },
  }
}

/**
 * Atomic won + payment plan via the payments RPC.
 * Throws on infrastructure failure; callers map to a generic status error.
 */
export async function commitWonWithPlan(
  input: WonWithPlanCommitInput & { userId: string },
): Promise<{ planId: string }> {
  return transitionToWonWithPaymentPlan({
    submissionId: input.submissionId,
    userId: input.userId,
    totalCents: input.totalCents,
    depositCents: input.depositCents,
    installmentCount: input.installmentCount,
    firstDueDate: input.firstDueDate,
    paymentMethod: input.paymentMethod,
    notes: input.notes,
    metadata: { closed_value_cents: input.totalCents },
  })
}

/**
 * Plan-side policy for leaving a revenue status.
 * Caller must already know this transition is leaving revenue
 * (isRevenueStatus branching stays in leads). Does not load Submission rows.
 */
export async function prepareRevenueExit(input: {
  submissionId: string
  agencyId: string
  confirmArchive: boolean
}): Promise<RevenueExitDecision> {
  if (input.confirmArchive) {
    return { ok: true, archiveAfter: { agencyId: input.agencyId } }
  }

  try {
    await assertNoPaymentPlansBlockStatusChange({
      submissionIds: [input.submissionId],
      agencyId: input.agencyId,
    })
  } catch (e) {
    if (e instanceof ActivePaymentPlansBlockStatusChangeError) {
      return {
        ok: false,
        error: SUBMISSION_PLAN_LIFECYCLE_ERROR.ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM,
      }
    }
    throw e
  }

  return { ok: true, archiveAfter: null }
}

/** Idempotent archive after a confirmed revenue-exit status RPC. */
export async function archiveAfterRevenueExit(input: {
  submissionId: string
  agencyId: string
}): Promise<void> {
  await archiveActivePaymentPlanForSubmission({
    submissionId: input.submissionId,
    agencyId: input.agencyId,
  })
}

/**
 * Bulk status-change guard. Throws ActivePaymentPlansBlockStatusChangeError
 * when any selected submission still has a live plan.
 */
export async function assertNoActivePlansForStatusChange(input: {
  submissionIds: string[]
  agencyId: string
}): Promise<void> {
  await assertNoPaymentPlansBlockStatusChange(input)
}

export { ActivePaymentPlansBlockStatusChangeError }
