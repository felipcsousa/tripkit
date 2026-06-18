import { describe, it, expect, vi, beforeEach } from "vitest"

const mocks = vi.hoisted(() => ({
  getCurrentAgencyId: vi.fn(),
  listTripGroups: vi.fn(),
  createClient: vi.fn(),
  getAgencyMetrics: vi.fn(),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: () => mocks.getCurrentAgencyId(),
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  listTripGroups: (...args: unknown[]) => mocks.listTripGroups(...args),
}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => mocks.createClient(),
}))

vi.mock("@/domains/leads/services/metrics", () => ({
  getAgencyMetrics: (...args: unknown[]) => mocks.getAgencyMetrics(...args),
}))

import { loadDashboardData } from "../dashboard"

function makeTripRow(overrides: Partial<{ id: string; name: string; status: string; departure_date: string; return_date: string; total_spots: number; price_per_person_cents: number }> = {}) {
  return {
    id: "trip-1",
    name: "Jalapão Aventura",
    status: "capturing",
    departure_date: "2027-06-15",
    return_date: "2027-06-22",
    total_spots: 20,
    price_per_person_cents: 230000,
    ...overrides,
  }
}

// IMPORTANT: trip_submissions schema uses `trip_group_id` (not `trip_id`)
// and does NOT have an `amount_cents` column. Revenue is computed from the
// trip's price_per_person_cents × closed_count.
function makeSubmission(overrides: Partial<{ trip_group_id: string; status: string; submitted_at: string; party_size: number; metadata: Record<string, unknown> | null }> = {}) {
  return {
    trip_group_id: "trip-1",
    status: "new",
    submitted_at: new Date().toISOString(),
    party_size: 1,
    ...overrides,
  }
}

function setupSupabaseMock(rows: unknown[]) {
  const from = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({
      in: vi.fn().mockResolvedValue({ data: rows }),
    }),
  })
  mocks.createClient.mockResolvedValue({ from })
}

describe("loadDashboardData (regression: dogfood bug #3 — dashboard must show real data, not mocks)", () => {
  beforeEach(() => {
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.createClient.mockReset()
    mocks.getAgencyMetrics.mockReset()
    // Default: no advanced metrics. Tests that exercise the new fields
    // override this with explicit mockResolvedValue.
    mocks.getAgencyMetrics.mockResolvedValue({
      pipelineValueCents: 0,
      lossBreakdown: [],
      revenueLast30dCents: 0,
      conversionRate: null,
      totalLeadsLast7d: 0,
    })
  })

  it("returns zeros and hasData=false when the user has no agency", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue(null)
    const result = await loadDashboardData()
    expect(result.hasData).toBe(false)
    expect(result.trips).toEqual([])
    expect(result.metrics.newLeads).toBe(0)
    expect(result.metrics.monthlyRevenueCents).toBe(0)
    expect(result.metrics.pendingFollowUps).toBe(0)
    expect(result.metrics.closedClients).toBe(0)
    expect(result.metrics.pipelineValueCents).toBe(0)
    expect(result.metrics.lossBreakdown).toEqual([])
  })

  it("returns the user's actual trips, not hardcoded mock data", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow({ id: "real-trip" })])
    setupSupabaseMock([])
    const result = await loadDashboardData()
    expect(result.trips).toHaveLength(1)
    expect(result.trips[0].id).toBe("real-trip")
    expect(result.trips[0].name).toBe("Jalapão Aventura")
  })

  it("does not return the previous hardcoded mock metrics for a fresh account", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])
    setupSupabaseMock([])
    const result = await loadDashboardData()
    expect(result.metrics.newLeads).toBe(0)
    expect(result.metrics.pendingFollowUps).toBe(0)
    expect(result.metrics.closedClients).toBe(0)
    expect(result.metrics.monthlyRevenueCents).toBe(0)
    expect(result.metrics.pipelineValueCents).toBe(0)
    expect(result.metrics.lossBreakdown).toEqual([])
  })

  it("queries submission_current_state view by trip_group_id (NOT trip_id) — schema correctness", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    const fromSpy = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockResolvedValue({ data: [] }),
      }),
    })
    mocks.createClient.mockResolvedValue({ from: fromSpy })

    await loadDashboardData()

    // from() must target the submission_current_state view (which exposes
    // trip_submissions + the latest history row's metadata), NOT the raw
    // trip_submissions table (which has no metadata column).
    expect(fromSpy).toHaveBeenCalledWith("submission_current_state")
    // The select() string must include trip_group_id, not trip_id
    const selectArg = fromSpy.mock.results[0].value.select.mock.calls[0][0] as string
    expect(selectArg).toContain("trip_group_id")
    expect(selectArg).not.toContain("trip_id")
    // And must NOT request amount_cents (it doesn't exist on the view)
    expect(selectArg).not.toContain("amount_cents")
    // Must request metadata so we can prefer closed_value_cents over price×party_size
    expect(selectArg).toContain("metadata")
  })

  it("aggregates closed submissions into revenue from trip price × party_size", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      // 2 won submissions of party_size=2 → 4 pax × R$ 1.000,00 = R$ 4.000,00
      makeSubmission({ status: "won", party_size: 2 }),
      makeSubmission({ status: "won", party_size: 2 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.monthlyRevenueCents).toBe(400000)
  })

  it("counts new, pending_followup, and won submissions separately", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSupabaseMock([
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "pending_followup" }),
      makeSubmission({ status: "won" }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.newLeads).toBe(2)
    expect(result.metrics.pendingFollowUps).toBe(1)
    expect(result.metrics.closedClients).toBe(1)
  })

  it("propagates interestedCount per trip so the groups table can render it", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-A" }),
      makeTripRow({ id: "trip-B" }),
    ])
    setupSupabaseMock([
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
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.createClient.mockReset()
    mocks.getAgencyMetrics.mockReset()
    mocks.getAgencyMetrics.mockResolvedValue({
      pipelineValueCents: 0,
      lossBreakdown: [],
      revenueLast30dCents: 0,
      conversionRate: null,
      totalLeadsLast7d: 0,
    })
  })

  it("falls back to party_size=1 when the column is null (closed submissions still count for revenue)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 50000 }),
    ])
    setupSupabaseMock([
      makeSubmission({ status: "won", party_size: null as unknown as number }),
    ])
    const result = await loadDashboardData()
    // 1 pax (null fallback) × R$ 500,00 = R$ 500,00 = 50000 cents
    expect(result.metrics.monthlyRevenueCents).toBe(50000)
    const trip = result.trips[0]
    expect(trip.filledSpots).toBe(1)
  })

  it("counts 'won' submissions as closed (revenue + closedClients + filledSpots)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      makeSubmission({ status: "won", party_size: 3 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.closedClients).toBe(1)
    expect(result.metrics.monthlyRevenueCents).toBe(300000)
    expect(result.trips[0].filledSpots).toBe(3)
  })

  it("monthly revenue excludes closed submissions from previous months (nowProvider injection)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      // 2026-01-15 is in January — when "now" is February, it should be excluded
      makeSubmission({
        status: "won",
        party_size: 2,
        submitted_at: "2026-01-15T10:00:00.000Z",
      }),
    ])
    // "Now" is fixed at Feb 15 2026 → January is previous month → revenue must be 0
    const result = await loadDashboardData(() => new Date("2026-02-15T10:00:00.000Z"))
    expect(result.metrics.monthlyRevenueCents).toBe(0)
    // closedClients and filledSpots still count (the submission did happen, just not this month)
    expect(result.metrics.closedClients).toBe(1)
    expect(result.trips[0].filledSpots).toBe(2)
  })

  it("monthly revenue includes closed submissions from the current month (nowProvider injection)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      // Feb 10 — same month as "now" (Feb 15) → revenue must be counted
      makeSubmission({
        status: "won",
        party_size: 2,
        submitted_at: "2026-02-10T10:00:00.000Z",
      }),
    ])
    const result = await loadDashboardData(() => new Date("2026-02-15T10:00:00.000Z"))
    expect(result.metrics.monthlyRevenueCents).toBe(200000)
  })

  it("monthly revenue across multiple trips is the sum of each trip's monthly revenue (single pass)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-A", price_per_person_cents: 100000 }),
      makeTripRow({ id: "trip-B", price_per_person_cents: 200000 }),
    ])
    setupSupabaseMock([
      makeSubmission({ trip_group_id: "trip-A", status: "won", party_size: 2 }),
      makeSubmission({ trip_group_id: "trip-B", status: "won", party_size: 1 }),
    ])
    const result = await loadDashboardData()
    // 2 × R$ 1.000 + 1 × R$ 2.000 = R$ 4.000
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
    setupSupabaseMock([])
    const result = await loadDashboardData()
    // capturing, negotiating, confirmed = 3 in pipeline
    expect(result.metrics.pipelineCount).toBe(3)
  })

  it("conversionRatePercent is 0 when there are no trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])
    setupSupabaseMock([])
    const result = await loadDashboardData()
    expect(result.metrics.conversionRatePercent).toBe(0)
  })

  it("conversionRatePercent counts confirmed+closed trips against total trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "t1", status: "confirmed" }),
      makeTripRow({ id: "t2", status: "closed" }),
      makeTripRow({ id: "t3", status: "capturing" }),
      makeTripRow({ id: "t4", status: "draft" }),
    ])
    setupSupabaseMock([])
    const result = await loadDashboardData()
    // 2 closed-or-confirmed / 4 total = 50.0
    expect(result.metrics.conversionRatePercent).toBe(50)
  })

  it("filledSpots never exceeds totalSpots (visual cap)", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", total_spots: 5, price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      makeSubmission({ status: "won", party_size: 4 }),
      makeSubmission({ status: "won", party_size: 4 }),
    ])
    const result = await loadDashboardData()
    // 4+4=8 closed, but totalSpots=5, so filledSpots is capped at 5
    expect(result.trips[0].filledSpots).toBe(5)
  })
})

describe("loadDashboardData (metadata-derived revenue + new fields)", () => {
  beforeEach(() => {
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.createClient.mockReset()
    mocks.getAgencyMetrics.mockReset()
  })

  it("prefers metadata->>closed_value_cents over price×party_size when both are available", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      // Won with explicit closed_value_cents in metadata → use it (overrides fallback)
      makeSubmission({
        status: "won",
        party_size: 1,
        submitted_at: "2026-06-15T00:00:00Z",
        metadata: { closed_value_cents: 250000 },
      }),
      // Won with no metadata → fall back to price × party_size = 100000 × 1
      makeSubmission({
        status: "won",
        party_size: 1,
        submitted_at: "2026-06-16T00:00:00Z",
        metadata: null,
      }),
    ])
    mocks.getAgencyMetrics.mockResolvedValue({
      pipelineValueCents: 0,
      lossBreakdown: [],
      revenueLast30dCents: 0,
      conversionRate: null,
      totalLeadsLast7d: 0,
    })
    const data = await loadDashboardData(() => new Date("2026-06-30T00:00:00Z"))
    expect(data.metrics.monthlyRevenueCents).toBe(350000)
  })

  it("falls back to price×party_size when closed_value_cents is zero or missing", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([
      makeTripRow({ id: "trip-1", price_per_person_cents: 100000 }),
    ])
    setupSupabaseMock([
      // Won with empty metadata → fall back to price × party_size = 200000
      makeSubmission({
        status: "won",
        party_size: 2,
        submitted_at: "2026-06-15T00:00:00Z",
        metadata: {},
      }),
    ])
    mocks.getAgencyMetrics.mockResolvedValue({
      pipelineValueCents: 0,
      lossBreakdown: [],
      revenueLast30dCents: 0,
      conversionRate: null,
      totalLeadsLast7d: 0,
    })
    const data = await loadDashboardData(() => new Date("2026-06-30T00:00:00Z"))
    expect(data.metrics.monthlyRevenueCents).toBe(200000)
  })

  it("exposes pipelineValueCents and lossBreakdown from getAgencyMetrics", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSupabaseMock([])
    mocks.getAgencyMetrics.mockResolvedValue({
      pipelineValueCents: 420000,
      lossBreakdown: [
        { reason: "price", count: 3 },
        { reason: "date", count: 1 },
      ],
      revenueLast30dCents: 0,
      conversionRate: null,
      totalLeadsLast7d: 0,
    })
    const data = await loadDashboardData()
    expect(data.metrics.pipelineValueCents).toBe(420000)
    expect(data.metrics.lossBreakdown).toEqual([
      { reason: "price", count: 3 },
      { reason: "date", count: 1 },
    ])
  })

  it("returns zero defaults for new fields when agency has no data", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])
    setupSupabaseMock([])
    mocks.getAgencyMetrics.mockResolvedValue({
      pipelineValueCents: 0,
      lossBreakdown: [],
      revenueLast30dCents: 0,
      conversionRate: null,
      totalLeadsLast7d: 0,
    })
    const data = await loadDashboardData()
    expect(data.metrics.pipelineValueCents).toBe(0)
    expect(data.metrics.lossBreakdown).toEqual([])
  })
})
