import "server-only"
import { selectSubmissionIdsWithActivePlan } from "../repositories/payment-plans"

export class ActivePaymentPlansBlockStatusChangeError extends Error {
  readonly conflictingSubmissionIds: Set<string>

  constructor(conflictingSubmissionIds: Set<string>) {
    super(
      `${conflictingSubmissionIds.size} submissions have an active payment plan. ` +
        `Update them individually so the plan can be archived explicitly.`
    )
    this.name = "ActivePaymentPlansBlockStatusChangeError"
    this.conflictingSubmissionIds = conflictingSubmissionIds
  }
}

/**
 * Bulk-update guard. Throws if any submission in `submissionIds` has an
 * active (non-archived) payment plan, so the leads bulk action can be
 * sure the per-row transition will not silently orphan a plan.
 *
 * Lives in the payments domain because the data lives here; the leads
 * domain delegates to this service instead of reaching into the
 * payments repository directly. Short-circuits the repository call for
 * the empty-selection case so the guard is also a no-op when the caller
 * has already pruned the selection down to nothing.
 */
export async function assertNoPaymentPlansBlockStatusChange(input: {
  submissionIds: string[]
  agencyId: string
}): Promise<void> {
  if (input.submissionIds.length === 0) return
  const withActivePlan = await selectSubmissionIdsWithActivePlan(
    input.submissionIds,
    input.agencyId,
  )
  if (withActivePlan.size > 0) {
    throw new ActivePaymentPlansBlockStatusChangeError(withActivePlan)
  }
}
