import type {
  DashboardData,
  DashboardDeepLinkTarget,
} from "./services/dashboard"

/**
 * The six operational milestones an agency passes through on the way to
 * its first end-to-end proof of value. Each is a predicate over the
 * dashboard data the request already loads — no new schema, no new
 * pipeline status, no analytics call.
 */
export type OperationalMilestone =
  | "firstTrip"
  | "firstPublishedTrip"
  | "firstCapturedLead"
  | "firstQualifiedLead"
  | "firstWonLead"
  | "firstPaymentPlan"

/** State of one milestone the dashboard can show. */
export interface OperationalMilestoneEntry {
  /** True once the predicate for this milestone is satisfied. */
  done: boolean
  /** pt-BR label that names the milestone for the user. */
  label: string
  /** Where the operator goes to complete this milestone. Lead-related
   *  milestones carry `?submission=<id>` whenever `deepLinkTargets`
   *  exposes a target for them. */
  href: string
}

/**
 * The actionable hint that follows the milestone list. `null` when the
 * agency has crossed every milestone and the panel should disappear.
 */
export interface OperationalNextAction {
  /** pt-BR verb + count + object ("Crie sua primeira viagem", etc.). */
  label: string
  /** Same target as the milestone's `href`. */
  href: string
  /** Stable `data-testid` for the dashboard's next-action affordance. */
  testId: string
}

/**
 * What the dashboard panel needs to render the operational onboarding
 * widget. Computed from `DashboardData` so the panel can stay
 * presentational and the source of truth stays here.
 */
export interface OperationalOnboardingState {
  /** The lowest milestone that is still pending, or "complete" once
   *  every milestone is done. Drives the panel's headline. */
  currentMilestone: OperationalMilestone | "complete"
  /** Per-milestone state. Keys exhaust `OperationalMilestone`. */
  milestones: Record<OperationalMilestone, OperationalMilestoneEntry>
  /** The action the operator can take to finish the current milestone.
   *  `null` when `currentMilestone === "complete"` (the panel renders
   *  nothing in that case). */
  nextAction: OperationalNextAction | null
}

const MILESTONE_ORDER: OperationalMilestone[] = [
  "firstTrip",
  "firstPublishedTrip",
  "firstCapturedLead",
  "firstQualifiedLead",
  "firstWonLead",
  "firstPaymentPlan",
]

const MILESTONE_LABELS: Record<OperationalMilestone, string> = {
  firstTrip: "Primeira viagem",
  firstPublishedTrip: "Primeira viagem publicada",
  firstCapturedLead: "Primeiro lead capturado",
  firstQualifiedLead: "Primeiro lead qualificado",
  firstWonLead: "Primeiro lead ganho",
  firstPaymentPlan: "Primeiro plano de pagamento",
}

/** Next-action labels (verb + count + object). Match the existing
 *  `buildOnboardingSteps` voice ("Crie sua primeira viagem"). Per
 *  spec §7.3, the label for `firstQualifiedLead` is "Confirme seu
 *  primeiro viajante"; the same label is reused for `firstWonLead`
 *  (the action that completes a qualified lead is the same: close the
 *  traveler — the spec/plan dots the difference in `href`, not label). */
const MILESTONE_NEXT_ACTION_LABELS: Record<OperationalMilestone, string> = {
  firstTrip: "Crie sua primeira viagem",
  firstPublishedTrip: "Publique sua viagem",
  firstCapturedLead: "Qualifique seu primeiro lead",
  firstQualifiedLead: "Confirme seu primeiro viajante",
  firstWonLead: "Confirme seu primeiro viajante",
  firstPaymentPlan: "Crie seu primeiro plano",
}

/**
 * Build the `?submission=<id>` suffix when the deep-link target is
 * present. Returns an empty string otherwise, so the trip-level path
 * is the only path component when no target exists.
 */
function submissionQuery(
  target: DashboardDeepLinkTarget | undefined
): string {
  return target ? `?submission=${target.submissionId}` : ""
}

/**
 * Per-milestone href. Lead-related milestones append `?submission=<id>`
 * when `data.deepLinkTargets` exposes a target for that milestone, so
 * the dashboard's next-action deep links directly into the submissions
 * drawer with the right lead selected.
 */
function milestoneHref(milestone: OperationalMilestone, data: DashboardData): string {
  const targets = data.deepLinkTargets ?? {}
  switch (milestone) {
    case "firstTrip":
      return "/trips/new"
    case "firstPublishedTrip":
      return "/trips"
    case "firstCapturedLead": {
      const tripId = targets.firstCapturedLead?.tripId ?? data.trips[0]?.id ?? null
      if (!tripId) return "/trips"
      return `/trips/${tripId}/submissions${submissionQuery(
        targets.firstCapturedLead
      )}`
    }
    case "firstQualifiedLead": {
      const tripId =
        targets.firstQualifiedLead?.tripId ?? data.trips[0]?.id ?? null
      if (!tripId) return "/trips"
      return `/trips/${tripId}/submissions${submissionQuery(
        targets.firstQualifiedLead
      )}`
    }
    case "firstWonLead": {
      const tripId =
        targets.firstWonLead?.tripId ?? data.trips[0]?.id ?? null
      if (!tripId) return "/trips"
      return `/trips/${tripId}/submissions${submissionQuery(
        targets.firstWonLead
      )}`
    }
    case "firstPaymentPlan": {
      const tripId =
        targets.firstPaymentPlan?.tripId ?? data.trips[0]?.id ?? null
      if (!tripId) return "/trips"
      return `/trips/${tripId}/submissions${submissionQuery(
        targets.firstPaymentPlan
      )}`
    }
  }
}

/** Stable `data-testid` for the next-action affordance per milestone. */
function testIdFor(milestone: OperationalMilestone): string {
  return `next-action-${milestone.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`
}

/**
 * Build the operational-onboarding state for the dashboard. Pure: the
 * same `DashboardData` plus `now` always yields the same shape. The
 * `now` argument is reserved for future time-windowed predicates (a
 * future "first paid installment" milestone, for example); slice A
 * does not depend on it.
 */
export function buildOperationalOnboarding(
  data: DashboardData,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _now?: Date
): OperationalOnboardingState {
  // Predicate per spec §4.1. Each milestone's raw signal cascades the
  // "downstream" signals: `won` (m5Raw) implies `qualified` (a won
  // lead was first qualified), which in turn implies `captured` (a
  // qualified lead was first captured). Folding the cascade in here is
  // what lets the test "won with no active qualified lead" still mark
  // M3 + M4 done.
  const m1Raw = data.trips.length >= 1
  const m2Raw = data.metrics.publishedCount >= 1
  const m3Raw = data.metrics.newLeads + data.metrics.pendingFollowUps >= 1
  const m4Raw = data.metrics.qualifiedCount >= 1
  const m5Raw = data.metrics.closedPax >= 1
  const m6Raw = data.firstPlanCreated === true

  const captured = m3Raw || m5Raw
  const qualified = m4Raw || m5Raw

  const m1Done = m1Raw
  const m2Done = m1Done && m2Raw
  const m3Done = m2Done && captured
  const m4Done = m3Done && qualified
  const m5Done = m4Done && m5Raw
  const m6Done = m5Done && m6Raw

  const rawByMilestone: Record<OperationalMilestone, boolean> = {
    firstTrip: m1Done,
    firstPublishedTrip: m2Done,
    firstCapturedLead: m3Done,
    firstQualifiedLead: m4Done,
    firstWonLead: m5Done,
    firstPaymentPlan: m6Done,
  }

  const milestones = {} as Record<OperationalMilestone, OperationalMilestoneEntry>
  for (const milestone of MILESTONE_ORDER) {
    milestones[milestone] = {
      done: rawByMilestone[milestone],
      label: MILESTONE_LABELS[milestone],
      href: milestoneHref(milestone, data),
    }
  }

  const currentMilestone = pickCurrentMilestone(rawByMilestone)

  if (currentMilestone === "complete") {
    return { currentMilestone, milestones, nextAction: null }
  }

  return {
    currentMilestone,
    milestones,
    nextAction: {
      label: MILESTONE_NEXT_ACTION_LABELS[currentMilestone],
      href: milestoneHref(currentMilestone, data),
      testId: testIdFor(currentMilestone),
    },
  }
}

function pickCurrentMilestone(
  done: Record<OperationalMilestone, boolean>
): OperationalMilestone | "complete" {
  for (const milestone of MILESTONE_ORDER) {
    if (!done[milestone]) return milestone
  }
  return "complete"
}
