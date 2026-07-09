import { describe, it, expect } from "vitest"
import { buildOnboardingSteps } from "../onboarding"
import type { DashboardData } from "../services/dashboard"

function makeData(overrides: Partial<DashboardData["metrics"]> = {}, trips: DashboardData["trips"] = []): DashboardData {
  return {
    trips,
    metrics: {
      newLeads: 0,
      pendingFollowUps: 0,
      closedPax: 0,
      monthlyRevenueCents: 0,
      revenueLast30dCents: 0,
      pipelineCount: 0,
      publishedCount: 0,
      leadConversionRate: null,
      pipelineValueCents: 0,
      lossBreakdown: [],
      qualifiedCount: 0,
      ...overrides,
    },
    upcomingInstallments: [],
    wonWithoutPlanCount: 0,
    isFirstRun: false,
    firstPlanCreated: false,
    deepLinkTargets: {},
  }
}

describe("buildOnboardingSteps — cumulative predicates", () => {
  it("all steps pending when agency is brand new", () => {
    const steps = buildOnboardingSteps(makeData())
    expect(steps.every((s) => !s.done)).toBe(true)
  })

  it("step 1 done when trip exists, but step 2 not done if unpublished", () => {
    const steps = buildOnboardingSteps(makeData({}, [{ id: "t1", name: "Test", destination: "x", departureDate: "", returnDate: "", totalSpots: 10, filledSpots: 0, interestedCount: 0, status: "draft", revenue: 0 }]))
    expect(steps[0].done).toBe(true)
    expect(steps[1].done).toBe(false)
  })

  it("BUG: closedPax >= 1 but no interestedCount — step 4 should still cascade from step 3", () => {
    // This is the bug: hasClosed=true but hasInterest=false.
    // The predicates are independent, producing a visually impossible state
    // (step 3 not-done but step 4 done). Fix: make them cumulative.
    const trips = [{ id: "t1", name: "Test", destination: "x", departureDate: "", returnDate: "", totalSpots: 10, filledSpots: 2, interestedCount: 0, status: "capturing" as const, revenue: 1000 }]
    const steps = buildOnboardingSteps(makeData({ closedPax: 2, publishedCount: 1 }, trips))
    // Step 3 (hasInterest) is false because interestedCount=0.
    // But step 4 (hasClosed) is true because closedPax=2.
    // Cumulative fix: step 4 should be done ONLY if step 3 is also done.
    expect(steps[3].done).toBe(true) // closedPax >= 1
    expect(steps[2].done).toBe(true) // should cascade: if 4 is done, 3 must be too
  })

  it("all steps done when full journey completed", () => {
    const trips = [{ id: "t1", name: "Test", destination: "x", departureDate: "", returnDate: "", totalSpots: 10, filledSpots: 2, interestedCount: 5, status: "confirmed" as const, revenue: 1000 }]
    const steps = buildOnboardingSteps(makeData({ closedPax: 2, publishedCount: 1 }, trips))
    expect(steps.every((s) => s.done)).toBe(true)
  })
})
