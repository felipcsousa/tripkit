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
  return [
    { label: "Crie sua primeira viagem", done: hasTrips, href: "/trips/new" },
    { label: "Publique sua viagem", done: hasPublished, href: "/trips" },
    { label: "Capture interessados", done: hasInterest, href: "/trips" },
    { label: "Confirme seu primeiro viajante", done: hasClosed, href: "/travelers" },
  ]
}