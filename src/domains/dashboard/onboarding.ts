import type { DashboardData } from "./services/dashboard"

/**
 * An onboarding step the dashboard can show to a new agency. `done` is
 * derived deterministically from `DashboardData` so the checklist never
 * carries internal state — callers re-derive on each render.
 */
export interface OnboardingStep {
  label: string
  done: boolean
  /** Where the agent goes to complete this step. */
  href: string
}

/**
 * Funnel-based onboarding steps for a brand-new agency:
 *
 *   1. Create the first trip.
 *   2. Publish the trip.
 *   3. Capture at least one interested traveler.
 *   4. Confirm (close) the first traveler.
 *
 * Centralized here so every "next step" surface (dashboard checklist,
 * settings banner, first-run alert) renders the same predicate.
 */
export function buildOnboardingSteps(data: DashboardData): OnboardingStep[] {
  const hasTrips = data.trips.length >= 1
  const hasPublished = data.metrics.publishedCount >= 1
  const hasInterest = data.trips.some((t) => t.interestedCount > 0)
  const hasClosed = data.metrics.closedPax >= 1
  // Cumulative: each step implies all previous ones. Without this,
  // `hasClosed=true` + `hasInterest=false` produces a visually impossible
  // state where step 4 is checked but step 3 is not. A closed lead
  // necessarily passed through "interested" at some point, even if
  // interestedCount has since dropped to 0 because all leads moved on.
  const step1Done = hasTrips
  const step2Done = step1Done && hasPublished
  const step3Done = step2Done && (hasInterest || hasClosed)
  const step4Done = step3Done && hasClosed
  return [
    { label: "Crie sua primeira viagem", done: step1Done, href: "/trips/new" },
    { label: "Publique sua viagem", done: step2Done, href: "/trips" },
    { label: "Capture interessados", done: step3Done, href: "/trips" },
    { label: "Confirme seu primeiro viajante", done: step4Done, href: "/travelers" },
  ]
}