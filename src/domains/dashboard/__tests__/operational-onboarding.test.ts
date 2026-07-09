import { describe, it, expect } from "vitest"
import { buildOperationalOnboarding } from "../operational-onboarding"
import type { DashboardData } from "../services/dashboard"

function makeData(overrides: Partial<DashboardData> = {}): DashboardData {
  return {
    trips: [],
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
    },
    upcomingInstallments: [],
    wonWithoutPlanCount: 0,
    isFirstRun: false,
    firstPlanCreated: false,
    deepLinkTargets: {},
    ...overrides,
  }
}

function makeTrip(
  overrides: Partial<DashboardData["trips"][number]> = {}
): DashboardData["trips"][number] {
  return {
    id: "trip-1",
    name: "Trip",
    destination: "x",
    departureDate: "",
    returnDate: "",
    totalSpots: 10,
    filledSpots: 0,
    interestedCount: 0,
    status: "capturing",
    revenue: 0,
    ...overrides,
  }
}

describe("buildOperationalOnboarding — milestone predicates (slice A)", () => {
  it("brand-new agency → currentMilestone=firstTrip, next-action-first-trip, /trips/new", () => {
    const state = buildOperationalOnboarding(makeData())
    expect(state.currentMilestone).toBe("firstTrip")
    expect(state.nextAction?.testId).toBe("next-action-first-trip")
    expect(state.nextAction?.href).toBe("/trips/new")
    expect(state.nextAction?.label).toBe("Crie sua primeira viagem")
  })

  it("trip exists but unpublished → currentMilestone=firstPublishedTrip, M1 done", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "draft" })],
      })
    )
    expect(state.currentMilestone).toBe("firstPublishedTrip")
    expect(state.milestones.firstTrip.done).toBe(true)
    expect(state.milestones.firstPublishedTrip.done).toBe(false)
  })

  it("published trip, no leads → currentMilestone=firstCapturedLead", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 0 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
        },
      })
    )
    expect(state.currentMilestone).toBe("firstCapturedLead")
    expect(state.milestones.firstPublishedTrip.done).toBe(true)
    expect(state.milestones.firstCapturedLead.done).toBe(false)
  })

  it("captured lead (new) pending qualification → currentMilestone=firstQualifiedLead", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 1 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
          newLeads: 1,
          qualifiedCount: 0,
        },
      })
    )
    expect(state.currentMilestone).toBe("firstQualifiedLead")
    expect(state.milestones.firstCapturedLead.done).toBe(true)
    expect(state.milestones.firstQualifiedLead.done).toBe(false)
  })

  it("first contacted lead → currentMilestone=firstWonLead (M4 done, M5 pending)", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 1 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
          newLeads: 1,
          qualifiedCount: 1,
        },
      })
    )
    expect(state.currentMilestone).toBe("firstWonLead")
    expect(state.milestones.firstQualifiedLead.done).toBe(true)
    expect(state.milestones.firstWonLead.done).toBe(false)
    expect(state.nextAction?.testId).toBe("next-action-first-won-lead")
    expect(state.nextAction?.label).toBe("Confirme seu primeiro viajante")
  })

  it("first won lead with no plan (wonWithoutPlanCount >= 1) → currentMilestone=firstPaymentPlan", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 1 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
          newLeads: 1,
          qualifiedCount: 1,
          closedPax: 1,
        },
        wonWithoutPlanCount: 1,
        firstPlanCreated: false,
      })
    )
    expect(state.currentMilestone).toBe("firstPaymentPlan")
    expect(state.milestones.firstWonLead.done).toBe(true)
    expect(state.milestones.firstPaymentPlan.done).toBe(false)
    expect(state.nextAction?.testId).toBe("next-action-first-payment-plan")
    expect(state.nextAction?.label).toBe("Crie seu primeiro plano")
  })

  it("first won lead with firstPlanCreated=true → currentMilestone=complete, nextAction=null", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 1 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
          newLeads: 1,
          qualifiedCount: 1,
          closedPax: 1,
        },
        wonWithoutPlanCount: 0,
        firstPlanCreated: true,
      })
    )
    expect(state.currentMilestone).toBe("complete")
    expect(state.nextAction).toBeNull()
    for (const milestone of Object.values(state.milestones)) {
      expect(milestone.done).toBe(true)
    }
  })

  it("cascade: won lead with qualifiedCount===0 still marks M4 done (won counts as qualified)", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 0 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
          newLeads: 0,
          qualifiedCount: 0,
          closedPax: 2,
        },
        wonWithoutPlanCount: 0,
        firstPlanCreated: true,
      })
    )
    // closedPax >= 1 implies M4 done via cascade from M5
    expect(state.milestones.firstQualifiedLead.done).toBe(true)
    expect(state.milestones.firstWonLead.done).toBe(true)
    expect(state.milestones.firstPaymentPlan.done).toBe(true)
    expect(state.currentMilestone).toBe("complete")
  })

  it("nextAction is null when currentMilestone is complete", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing", interestedCount: 1 })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
          newLeads: 1,
          qualifiedCount: 1,
          closedPax: 1,
        },
        wonWithoutPlanCount: 0,
        firstPlanCreated: true,
      })
    )
    expect(state.currentMilestone).toBe("complete")
    expect(state.nextAction).toBeNull()
  })

  it("labels per milestone match the spec's pt-BR strings", () => {
    const state = buildOperationalOnboarding(makeData())
    expect(state.milestones.firstTrip.label).toBe("Primeira viagem")
    expect(state.milestones.firstPublishedTrip.label).toBe(
      "Primeira viagem publicada"
    )
    expect(state.milestones.firstCapturedLead.label).toBe("Primeiro lead capturado")
    expect(state.milestones.firstQualifiedLead.label).toBe(
      "Primeiro lead qualificado"
    )
    expect(state.milestones.firstWonLead.label).toBe("Primeiro lead ganho")
    expect(state.milestones.firstPaymentPlan.label).toBe(
      "Primeiro plano de pagamento"
    )
  })

  it("milestone hrefs target the right route per spec", () => {
    const state = buildOperationalOnboarding(
      makeData({ trips: [makeTrip({ id: "trip-42" })] })
    )
    expect(state.milestones.firstTrip.href).toBe("/trips/new")
    expect(state.milestones.firstPublishedTrip.href).toBe("/trips")
    // Lead-related milestones target the trip submissions page; trip id
    // resolution lands in slice B (current slice asserts the path shape).
    expect(state.milestones.firstCapturedLead.href).toBe("/trips/trip-42/submissions")
    expect(state.milestones.firstQualifiedLead.href).toBe("/trips/trip-42/submissions")
    expect(state.milestones.firstWonLead.href).toBe("/trips/trip-42/submissions")
    expect(state.milestones.firstPaymentPlan.href).toBe("/trips/trip-42/submissions")
  })

  it("nextAction carries the spec's stable testId when not complete", () => {
    const state = buildOperationalOnboarding(makeData())
    expect(state.nextAction?.testId).toBe("next-action-first-trip")

    const state2 = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "draft" })],
      })
    )
    expect(state2.nextAction?.testId).toBe("next-action-first-published-trip")
  })
})

describe("buildOperationalOnboarding — ?submission= deep links", () => {
  it("appends ?submission=<id> to firstCapturedLead href when deepLinkTargets.firstCapturedLead is set", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1" })],
        deepLinkTargets: {
          firstCapturedLead: { tripId: "t1", submissionId: "s1" },
        },
      })
    )
    expect(state.milestones.firstCapturedLead.href).toBe(
      "/trips/t1/submissions?submission=s1"
    )
  })

  it("appends ?submission=<id> to firstQualifiedLead href when deepLinkTargets.firstQualifiedLead is set", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1" })],
        deepLinkTargets: {
          firstQualifiedLead: { tripId: "t1", submissionId: "s2" },
        },
      })
    )
    expect(state.milestones.firstQualifiedLead.href).toBe(
      "/trips/t1/submissions?submission=s2"
    )
  })

  it("appends ?submission=<id> to firstWonLead href when deepLinkTargets.firstWonLead is set", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1" })],
        deepLinkTargets: {
          firstWonLead: { tripId: "t1", submissionId: "s3" },
        },
      })
    )
    expect(state.milestones.firstWonLead.href).toBe(
      "/trips/t1/submissions?submission=s3"
    )
  })

  it("appends ?submission=<id> to firstPaymentPlan href when deepLinkTargets.firstPaymentPlan is set", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1" })],
        deepLinkTargets: {
          firstPaymentPlan: { tripId: "t1", submissionId: "s4" },
        },
      })
    )
    expect(state.milestones.firstPaymentPlan.href).toBe(
      "/trips/t1/submissions?submission=s4"
    )
  })

  it("falls back to /trips/<tripId>/submissions (no ?submission=) when no deepLinkTarget exists for a milestone", () => {
    const state = buildOperationalOnboarding(
      makeData({ trips: [makeTrip({ id: "t1" })] })
    )
    expect(state.milestones.firstCapturedLead.href).toBe(
      "/trips/t1/submissions"
    )
    expect(state.milestones.firstQualifiedLead.href).toBe(
      "/trips/t1/submissions"
    )
    expect(state.milestones.firstWonLead.href).toBe("/trips/t1/submissions")
    expect(state.milestones.firstPaymentPlan.href).toBe(
      "/trips/t1/submissions"
    )
  })

  it("nextAction.href for firstCapturedLead carries ?submission=<id> when currentMilestone=firstCapturedLead", () => {
    const state = buildOperationalOnboarding(
      makeData({
        trips: [makeTrip({ id: "t1", status: "capturing" })],
        metrics: {
          ...makeData().metrics,
          publishedCount: 1,
        },
        deepLinkTargets: {
          firstCapturedLead: { tripId: "t1", submissionId: "s1" },
        },
      })
    )
    expect(state.currentMilestone).toBe("firstCapturedLead")
    expect(state.nextAction?.href).toBe(
      "/trips/t1/submissions?submission=s1"
    )
  })
})
