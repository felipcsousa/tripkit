import { describe, it, expect, vi, beforeEach } from "vitest"
import type { CurrentStateRow } from "@/domains/leads/repositories/current-state"

const mocks = vi.hoisted(() => ({
  getCurrentAgencyId: vi.fn(),
  listTripGroups: vi.fn(),
  selectAgencyCurrentState: vi.fn(),
  selectInstallmentsForAgency: vi.fn(),
  selectWonSubmissionsWithoutActivePlan: vi.fn(),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: () => mocks.getCurrentAgencyId(),
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  listTripGroups: (...args: unknown[]) => mocks.listTripGroups(...args),
}))

vi.mock("@/domains/leads/repositories/current-state", () => ({
  selectAgencyCurrentState: (...args: unknown[]) =>
    mocks.selectAgencyCurrentState(...args),
}))

vi.mock("@/domains/payments/repositories/payment-installments", () => ({
  selectInstallmentsForAgency: (...args: unknown[]) =>
    mocks.selectInstallmentsForAgency(...args),
}))

vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  selectWonSubmissionsWithoutActivePlan: (...args: unknown[]) =>
    mocks.selectWonSubmissionsWithoutActivePlan(...args),
}))

import { loadDashboardData } from "../dashboard"

function makeTripRow(overrides: Partial<{ id: string; name: string; destination: string; status: string; departure_date: string; return_date: string; total_spots: number; price_per_person_cents: number }> = {}) {
  return {
    id: "trip-1",
    name: "Jalapão Aventura",
    destination: "Tocantins",
    status: "capturing",
    departure_date: "2027-06-15",
    return_date: "2027-06-22",
    total_spots: 20,
    price_per_person_cents: 230000,
    ...overrides,
  }
}

let subIdCounter = 0
function makeSubmission(overrides: Partial<CurrentStateRow> = {}): CurrentStateRow {
  subIdCounter += 1
  return {
    submission_id: `sub-${subIdCounter}`,
    trip_group_id: "trip-1",
    agency_id: "agency-1",
    status: "new",
    submitted_at: new Date().toISOString(),
    last_transition_at: new Date().toISOString(),
    party_size: 1,
    metadata: null,
    ...overrides,
  }
}

function setupSubmissions(rows: CurrentStateRow[]) {
  mocks.selectAgencyCurrentState.mockResolvedValue(rows)
}

describe("loadDashboardData", () => {
  beforeEach(() => {
    subIdCounter = 0
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.selectAgencyCurrentState.mockReset()
    // Defaults for the payments-domain mocks: behave like the empty
    // fallback the loader gets when these queries throw in non-test
    // runs. Tests that need different behavior override per-test.
    mocks.selectInstallmentsForAgency.mockReset()
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockReset()
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])
  })

  it("returns zeros and isFirstRun=true when the user has no agency", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue(null)
    const result = await loadDashboardData()
    expect(result.isFirstRun).toBe(true)
    expect(result.trips).toEqual([])
    expect(result.metrics.newLeads).toBe(0)
    expect(result.metrics.monthlyRevenueCents).toBe(0)
    expect(result.metrics.pipelineValueCents).toBe(0)
    expect(result.metrics.lossBreakdown).toEqual([])
  })

  it("returns the user's actual trips, not hardcoded mock data", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow({ id: "real-trip" })])
    setupSubmissions([])
    const result = await loadDashboardData()
    expect(result.trips).toHaveLength(1)
    expect(result.trips[0].id).toBe("real-trip")
    expect(result.trips[0].name).toBe("Jalapão Aventura")
    expect(mocks.selectAgencyCurrentState).toHaveBeenCalledWith("agency-1")
  })

  it("does not return hardcoded mock metrics for a fresh account", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])
    setupSubmissions([])
    const result = await loadDashboardData()
    expect(result.metrics.newLeads).toBe(0)
    expect(result.metrics.closedPax).toBe(0)
    expect(result.metrics.monthlyRevenueCents).toBe(0)
    expect(result.metrics.pipelineValueCents).toBe(0)
    expect(result.metrics.lossBreakdown).toEqual([])
  })

  it("aggregates closed submissions into revenue from trip price × party_size", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 2 }),
      makeSubmission({ status: "won", party_size: 2 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.monthlyRevenueCents).toBe(400000)
  })

  it("ignores unsupported statuses while counting new and won submissions", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "pending_followup" }),
      makeSubmission({ status: "won", party_size: 1 }),
      makeSubmission({ status: "toString" }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.newLeads).toBe(2)
    expect(result.metrics).not.toHaveProperty("pendingFollowUps")
    expect(result.metrics.closedPax).toBe(1)
  })

  it("does NOT count lost submissions as newLeads (B2)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.newLeads).toBe(1)
  })

  it("does NOT count won or lost submissions as interestedCount (B3)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow({ id: "trip-A" })])
    setupSubmissions([
      makeSubmission({ trip_group_id: "trip-A", status: "new" }),
      makeSubmission({ trip_group_id: "trip-A", status: "won" }),
      makeSubmission({ trip_group_id: "trip-A", status: "lost" }),
      makeSubmission({ trip_group_id: "trip-A", status: "contacted" }),
    ])
    const result = await loadDashboardData()
    const trip = result.trips.find((t) => t.id === "trip-A")
    expect(trip?.interestedCount).toBe(2)
  })

  it("counts closedPax as total party_size, not submission count (B4)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow({ id: "trip-1" })])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 3 }),
      makeSubmission({ status: "won", party_size: 2 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.closedPax).toBe(5)
  })

  it("propagates interestedCount per trip so the groups table can render it", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-A" }),
      makeTripRow({ id: "trip-B" }),
    ])
    setupSubmissions([
      makeSubmission({ trip_group_id: "trip-A", status: "new" }),
      makeSubmission({ trip_group_id: "trip-A", status: "new" }),
      makeSubmission({ trip_group_id: "trip-A", status: "contacted" }),
      makeSubmission({ trip_group_id: "trip-B", status: "new" }),
    ])
    const result = await loadDashboardData()
    const tripA = result.trips.find((t) => t.id === "trip-A")
    const tripB = result.trips.find((t) => t.id === "trip-B")
    expect(tripA?.interestedCount).toBe(3)
    expect(tripB?.interestedCount).toBe(1)
  })
})

describe("loadDashboardData (nowProvider, single-pass, party_size fallback)", () => {
  beforeEach(() => {
    subIdCounter = 0
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.selectAgencyCurrentState.mockReset()
    mocks.selectInstallmentsForAgency.mockReset()
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockReset()
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])
  })

  it("falls back to party_size=1 when the column is null", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 50000 }),
    ])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: null as unknown as number }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.monthlyRevenueCents).toBe(50000)
    expect(result.trips[0].filledSpots).toBe(1)
  })

  it("counts 'won' submissions as closed (revenue + closedPax + filledSpots)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 3 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.closedPax).toBe(3)
    expect(result.metrics.monthlyRevenueCents).toBe(300000)
    expect(result.trips[0].filledSpots).toBe(3)
  })

  it("monthly revenue excludes closed submissions from previous months (nowProvider injection)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({
        status: "won",
        party_size: 2,
        submitted_at: "2026-01-15T10:00:00.000Z",
        last_transition_at: "2026-01-15T10:00:00.000Z",
      }),
    ])
    const result = await loadDashboardData(() => new Date("2026-02-15T10:00:00.000Z"))
    expect(result.metrics.monthlyRevenueCents).toBe(0)
    expect(result.metrics.closedPax).toBe(2)
    expect(result.trips[0].filledSpots).toBe(2)
  })

  it("monthly revenue includes closed submissions from the current month (nowProvider injection)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({
        status: "won",
        party_size: 2,
        submitted_at: "2026-02-10T10:00:00.000Z",
        last_transition_at: "2026-02-10T10:00:00.000Z",
      }),
    ])
    const result = await loadDashboardData(() => new Date("2026-02-15T10:00:00.000Z"))
    expect(result.metrics.monthlyRevenueCents).toBe(200000)
  })

  it("monthly revenue across multiple trips is the sum of each trip's monthly revenue", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-A", price_per_person_cents: 100000 }),
      makeTripRow({ id: "trip-B", price_per_person_cents: 200000 }),
    ])
    setupSubmissions([
      makeSubmission({ trip_group_id: "trip-A", status: "won", party_size: 2 }),
      makeSubmission({ trip_group_id: "trip-B", status: "won", party_size: 1 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.monthlyRevenueCents).toBe(400000)
  })

  it("pipelineCount excludes draft and closed trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "t1", status: "draft" }),
      makeTripRow({ id: "t2", status: "capturing" }),
      makeTripRow({ id: "t3", status: "negotiating" }),
      makeTripRow({ id: "t4", status: "confirmed" }),
      makeTripRow({ id: "t5", status: "closed" }),
    ])
    setupSubmissions([])
    const result = await loadDashboardData()
    expect(result.metrics.pipelineCount).toBe(3)
  })

  it("conversionRatePercent is 0 when there are no trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])
    setupSubmissions([])
    const result = await loadDashboardData()
    expect(result.metrics.leadConversionRate).toBeNull()
  })

  it("per-trip revenue is lifetime, not just current month (B8)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 1, submitted_at: "2025-12-15T10:00:00.000Z" }),
      makeSubmission({ status: "won", party_size: 1, submitted_at: "2026-02-10T10:00:00.000Z" }),
    ])
    const result = await loadDashboardData(() => new Date("2026-02-15T10:00:00.000Z"))
    expect(result.trips[0].revenue).toBe(2000)
  })

  it("monthly revenue correctly handles BRT timezone boundary at month start (B7)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({
        status: "won",
        party_size: 1,
        submitted_at: "2026-02-01T01:00:00.000Z",
        last_transition_at: "2026-02-01T01:00:00.000Z",
      }),
    ])
    const result = await loadDashboardData(() => new Date("2026-02-01T02:00:00.000Z"))
    expect(result.metrics.monthlyRevenueCents).toBe(100000)
  })

  it("monthly revenue correctly handles BRT timezone boundary at year start (B7)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({
        status: "won",
        party_size: 1,
        submitted_at: "2026-01-01T01:00:00.000Z",
        last_transition_at: "2026-01-01T01:00:00.000Z",
      }),
    ])
    const result = await loadDashboardData(() => new Date("2026-01-01T03:00:00.000Z"))
    expect(result.metrics.monthlyRevenueCents).toBe(0)
  })

  it("exposes destination on DashboardTrip (B21)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", name: "Jalapão", status: "capturing" }),
    ])
    setupSubmissions([])
    const result = await loadDashboardData()
    expect(result.trips[0].destination).toBeDefined()
  })

  it("filledSpots never exceeds totalSpots (visual cap)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", total_spots: 5, price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 4 }),
      makeSubmission({ status: "won", party_size: 4 }),
    ])
    const result = await loadDashboardData()
    expect(result.trips[0].filledSpots).toBe(5)
  })
})

describe("loadDashboardData (unified metrics: pipeline, conversion, loss breakdown)", () => {
  beforeEach(() => {
    subIdCounter = 0
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.selectAgencyCurrentState.mockReset()
    mocks.selectInstallmentsForAgency.mockReset()
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockReset()
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])
  })

  it("prefers metadata->>closed_value_cents over price×party_size", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({
        status: "won",
        party_size: 1,
        submitted_at: "2026-06-15T00:00:00Z",
        last_transition_at: "2026-06-15T00:00:00Z",
        metadata: { closed_value_cents: 250000 },
      }),
      makeSubmission({
        status: "won",
        party_size: 1,
        submitted_at: "2026-06-16T00:00:00Z",
        last_transition_at: "2026-06-16T00:00:00Z",
        metadata: null,
      }),
    ])
    const data = await loadDashboardData(() => new Date("2026-06-30T00:00:00Z"))
    expect(data.metrics.monthlyRevenueCents).toBe(350000)
  })

  it("falls back to price×party_size when closed_value_cents is zero or missing", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSubmissions([
      makeSubmission({
        status: "won",
        party_size: 2,
        submitted_at: "2026-06-15T00:00:00Z",
        last_transition_at: "2026-06-15T00:00:00Z",
        metadata: {},
      }),
    ])
    const data = await loadDashboardData(() => new Date("2026-06-30T00:00:00Z"))
    expect(data.metrics.monthlyRevenueCents).toBe(200000)
  })

  it("computes pipelineValueCents from negotiating submissions", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "negotiating", metadata: { quoted_value_cents: 420000 } }),
    ])
    const data = await loadDashboardData()
    expect(data.metrics.pipelineValueCents).toBe(420000)
  })

  it("computes lossBreakdown from lost submissions in the last 30 days", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "lost", metadata: { loss_reason: "price" } }),
      makeSubmission({ status: "lost", metadata: { loss_reason: "price" } }),
      makeSubmission({ status: "lost", metadata: { loss_reason: "price" } }),
      makeSubmission({ status: "lost", metadata: { loss_reason: "date" } }),
    ])
    const data = await loadDashboardData()
    expect(data.metrics.lossBreakdown).toEqual([
      { reason: "price", count: 3 },
      { reason: "date", count: 1 },
    ])
  })

  it("computes leadConversionRate as won/total in last 30 days", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    const now = new Date()
    setupSubmissions([
      makeSubmission({ status: "won" }),
      makeSubmission({ status: "won" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
      makeSubmission({ status: "lost" }),
    ])
    const data = await loadDashboardData()
    expect(data.metrics.leadConversionRate).toBe(0.25)
  })

  it("leadConversionRate is null when no submissions in last 30 days", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({
        status: "won",
        last_transition_at: "2020-01-01T00:00:00.000Z",
        submitted_at: "2020-01-01T00:00:00.000Z",
      }),
    ])
    const data = await loadDashboardData()
    expect(data.metrics.leadConversionRate).toBeNull()
  })

  it("isFirstRun is true when there are no trips and no submissions", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])
    setupSubmissions([])
    const data = await loadDashboardData()
    expect(data.isFirstRun).toBe(true)
  })

  it("isFirstRun is true when all trips are drafts and no submissions", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "t1", status: "draft" }),
      makeTripRow({ id: "t2", status: "draft" }),
    ])
    setupSubmissions([])
    const data = await loadDashboardData()
    expect(data.isFirstRun).toBe(true)
  })

  it("isFirstRun is false when there are published trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "t1", status: "capturing" }),
    ])
    setupSubmissions([])
    const data = await loadDashboardData()
    expect(data.isFirstRun).toBe(false)
  })
})

describe("loadDashboardData — firstPlanCreated query failure handling", () => {
  beforeEach(() => {
    subIdCounter = 0
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.selectAgencyCurrentState.mockReset()
    mocks.selectInstallmentsForAgency.mockReset()
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockReset()
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])
  })

  it("when selectWonSubmissionsWithoutActivePlan rejects, firstPlanCreated is false (no false positive)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 1 }),
    ])
    // Simulate a failure on the payments-domain query — the loader
    // already swallows the error and treats it as "no won-without-plan
    // submissions outstanding". Without a success flag, that defaults
    // `firstPlanCreated` to `true` — the bug we are fixing.
    mocks.selectWonSubmissionsWithoutActivePlan.mockRejectedValue(
      new Error("cookies unavailable")
    )

    const data = await loadDashboardData()

    // closedPax is 1, so a naive impl would set firstPlanCreated=true.
    // With the fix, the failed query means we don't know whether plans
    // exist — must stay false.
    expect(data.metrics.closedPax).toBe(1)
    expect(data.firstPlanCreated).toBe(false)
  })

  it("firstPlanCreated is true when the query succeeds AND closedPax>=1 AND no won-without-plan rows", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 1 }),
    ])
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])

    const data = await loadDashboardData()
    expect(data.firstPlanCreated).toBe(true)
  })

  it("firstPlanCreated is false when the query succeeds AND wonWithoutPlan has at least one row", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "won", party_size: 1 }),
    ])
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([
      {
        id: "sub-no-plan",
        trip_group_id: "trip-1",
        traveler_id: "trav-1",
        status: "won",
        submitted_at: "2026-01-01T00:00:00.000Z",
        travelers: { id: "trav-1", full_name: "Traveler" },
        trip_groups: { name: "Trip" },
      },
    ])

    const data = await loadDashboardData()
    expect(data.firstPlanCreated).toBe(false)
  })

  it("firstPlanCreated is false when closedPax is 0 regardless of query status", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSubmissions([
      makeSubmission({ status: "new" }),
    ])
    // Even if the query fails, no leads have been closed yet, so
    // firstPlanCreated must stay false. Guards against a backwards
    // regression where the flag flips to false-positive-true when the
    // test is restructured.
    mocks.selectWonSubmissionsWithoutActivePlan.mockRejectedValue(
      new Error("cookies unavailable")
    )

    const data = await loadDashboardData()
    expect(data.metrics.closedPax).toBe(0)
    expect(data.firstPlanCreated).toBe(false)
  })
})
