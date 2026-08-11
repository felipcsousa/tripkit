import "server-only"

/**
 * Server-only public surface for the payments domain.
 * Cross-domain callers (e.g. leads status actions) must import from here
 * rather than from payments repositories or internal services.
 */
export {
  resolveWonWithPlanIntent,
  commitWonWithPlan,
  prepareRevenueExit,
  archiveAfterRevenueExit,
  assertNoActivePlansForStatusChange,
  ActivePaymentPlansBlockStatusChangeError,
  SUBMISSION_PLAN_LIFECYCLE_ERROR,
  type WonWithPlanCommitInput,
  type WonWithPlanIntent,
  type RevenueExitDecision,
  type SubmissionPlanLifecycleErrorCode,
} from "./services/submission-plan-lifecycle"
export { transitionOutOfRevenueWithArchive } from "./repositories/transition-out-of-revenue"
