import { describe, it, expect, vi, beforeEach } from "vitest"

const { mockSelectAgencyCurrentState, mockSelectTripCurrentState } = vi.hoisted(() => ({
  mockSelectAgencyCurrentState: vi.fn(),
  mockSelectTripCurrentState: vi.fn(),
}))

vi.mock("../../repositories/current-state", () => ({
  selectAgencyCurrentState: mockSelectAgencyCurrentState,
  selectTripCurrentState: mockSelectTripCurrentState,
}))
vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))

import { getAgencyMetrics, getTripMetrics } from "../metrics"

describe("getAgencyMetrics", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("aggregates pipeline, revenue, conversion, loss breakdown, and lead count", async () => {
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000
    mockSelectAgencyCurrentState.mockResolvedValue([
      // pipeline: 2 negotiating, 100000 + 50000. These are OLD leads
      // (submitted >7d ago) that were touched recently — they must NOT
      // count toward totalLeadsLast7d, which keys off submitted_at.
      { submission_id: "s1", status: "negotiating", metadata: { quoted_value_cents: 100000 }, submitted_at: new Date(now - 20 * day).toISOString(), last_transition_at: new Date(now - 1 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      { submission_id: "s2", status: "negotiating", metadata: { quoted_value_cents: 50000 }, submitted_at: new Date(now - 25 * day).toISOString(), last_transition_at: new Date(now - 2 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      // revenue: 1 won in last 30d, 80000
      { submission_id: "s3", status: "won", metadata: { closed_value_cents: 80000 }, submitted_at: new Date(now - 10 * day).toISOString(), last_transition_at: new Date(now - 5 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      // losses: 2 price, 1 competitor, all in last 30d
      { submission_id: "s4", status: "lost", metadata: { loss_reason: "price" }, submitted_at: new Date(now - 8 * day).toISOString(), last_transition_at: new Date(now - 4 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      { submission_id: "s5", status: "lost", metadata: { loss_reason: "price" }, submitted_at: new Date(now - 9 * day).toISOString(), last_transition_at: new Date(now - 6 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      { submission_id: "s6", status: "lost", metadata: { loss_reason: "competitor" }, submitted_at: new Date(now - 10 * day).toISOString(), last_transition_at: new Date(now - 7 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      // 1 new lead created in last 7d
      { submission_id: "s7", status: "new", metadata: {}, submitted_at: new Date(now - 1 * day).toISOString(), last_transition_at: new Date(now - 1 * day).toISOString(), trip_group_id: "t1", agency_id: "a1", party_size: 1 },
    ])

    const m = await getAgencyMetrics("a-1")
    expect(m.pipelineValueCents).toBe(150000)
    expect(m.revenueLast30dCents).toBe(80000)
    expect(m.conversionRate).toBeCloseTo(1 / 7) // 1 won / 7 non-pipeline in last 30d
    expect(m.totalLeadsLast7d).toBe(1)
    expect(m.lossBreakdown).toEqual([
      { reason: "price", count: 2 },
      { reason: "competitor", count: 1 },
    ])
  })

  it("returns null conversionRate when no leads in period", async () => {
    mockSelectAgencyCurrentState.mockResolvedValue([])
    const m = await getAgencyMetrics("a-1")
    expect(m.conversionRate).toBeNull()
    expect(m.pipelineValueCents).toBe(0)
    expect(m.revenueLast30dCents).toBe(0)
    expect(m.lossBreakdown).toEqual([])
    expect(m.totalLeadsLast7d).toBe(0)
  })

  it("handles lexicographic ISO string boundary at exactly 30 days", async () => {
    const now = new Date("2024-06-25T12:00:00.000Z").getTime()
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000
    const exactly30DaysAgoISO = new Date(now - THIRTY_DAYS_MS).toISOString()
    const slightlyOlderISO = new Date(now - THIRTY_DAYS_MS - 1).toISOString()
    const slightlyNewerISO = new Date(now - THIRTY_DAYS_MS + 1).toISOString()

    mockSelectAgencyCurrentState.mockResolvedValue([
      { submission_id: "s1", status: "won", metadata: { closed_value_cents: 1000 }, submitted_at: exactly30DaysAgoISO, last_transition_at: exactly30DaysAgoISO, trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      { submission_id: "s2", status: "won", metadata: { closed_value_cents: 2000 }, submitted_at: slightlyOlderISO, last_transition_at: slightlyOlderISO, trip_group_id: "t1", agency_id: "a1", party_size: 1 },
      { submission_id: "s3", status: "won", metadata: { closed_value_cents: 4000 }, submitted_at: slightlyNewerISO, last_transition_at: slightlyNewerISO, trip_group_id: "t1", agency_id: "a1", party_size: 1 },
    ])

    const m = await getAgencyMetrics("a-1", () => new Date(now))
    // Only s1 and s3 should be included (>= 30 days ago)
    expect(m.revenueLast30dCents).toBe(5000)
  })
})

describe("getTripMetrics", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("aggregates funnel, revenue, ticket, pipeline, top method/reason", async () => {
    mockSelectTripCurrentState.mockResolvedValue([
      { submission_id: "s1", status: "new", metadata: {}, submitted_at: "2026-06-15T00:00:00Z", last_transition_at: "2026-06-15T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s2", status: "new", metadata: {}, submitted_at: "2026-06-15T00:00:00Z", last_transition_at: "2026-06-15T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s3", status: "contacted", metadata: { contact_method: "whatsapp" }, submitted_at: "2026-06-16T00:00:00Z", last_transition_at: "2026-06-16T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s4", status: "negotiating", metadata: { quoted_value_cents: 100000 }, submitted_at: "2026-06-16T00:00:00Z", last_transition_at: "2026-06-16T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s5", status: "won", metadata: { closed_value_cents: 80000 }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s6", status: "won", metadata: { closed_value_cents: 120000 }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s7", status: "lost", metadata: { loss_reason: "price" }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
    ])

    const m = await getTripMetrics("t-1", 0)
    expect(m.funnel).toMatchObject({ new: 2, contacted: 1, negotiating: 1, won: 2, lost: 1 })
    expect(m.closedRevenueCents).toBe(200000)
    expect(m.averageTicketCents).toBe(100000)
    expect(m.pipelineQuotedCents).toBe(100000)
    expect(m).not.toHaveProperty("bookingConfirmed")
    expect(m.topContactMethod).toEqual({ method: "whatsapp", count: 1 })
    expect(m.topLossReason).toEqual({ reason: "price", count: 1 })
  })

  it("omits bookingConfirmed from trip metrics", async () => {
    mockSelectTripCurrentState.mockResolvedValue([
      { submission_id: "s1", status: "won", metadata: { closed_value_cents: 80000 }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
      { submission_id: "s2", status: "won", metadata: { closed_value_cents: 120000 }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 1 },
    ])

    const m = await getTripMetrics("t-1", 0)

    expect(m).not.toHaveProperty("bookingConfirmed")
  })

  it("uses the trip price when legacy won submissions lack a positive closed value", async () => {
    mockSelectTripCurrentState.mockResolvedValue([
      { submission_id: "legacy-null", status: "won", metadata: null, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 2 },
      { submission_id: "legacy-zero", status: "won", metadata: { closed_value_cents: 0 }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 2 },
      { submission_id: "legacy-negative", status: "won", metadata: { closed_value_cents: -1 }, submitted_at: "2026-06-17T00:00:00Z", last_transition_at: "2026-06-17T00:00:00Z", trip_group_id: "t-1", agency_id: "a-1", party_size: 2 },
    ])

    const m = await getTripMetrics("t-1", 50000)

    expect(m.closedRevenueCents).toBe(300000)
    expect(m.averageTicketCents).toBe(100000)
  })

  it("handles empty trip gracefully", async () => {
    mockSelectTripCurrentState.mockResolvedValue([])
    const m = await getTripMetrics("t-empty", 0)
    expect(m.closedRevenueCents).toBe(0)
    expect(m.averageTicketCents).toBeNull()
    expect(m).not.toHaveProperty("bookingConfirmed")
    expect(m.topContactMethod).toBeNull()
    expect(m.topLossReason).toBeNull()
  })
})
