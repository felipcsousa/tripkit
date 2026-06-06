import { describe, it, expect, vi, beforeEach } from "vitest"

const mocks = vi.hoisted(() => ({
  getCurrentAgencyId: vi.fn(),
  listTripGroups: vi.fn(),
  createClient: vi.fn(),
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

import { loadDashboardData } from "../dashboard"

function makeTripRow(overrides: Partial<{ id: string; name: string; status: string; departure_date: string; return_date: string; total_spots: number }> = {}) {
  return {
    id: "trip-1",
    name: "Jalapão Aventura",
    status: "capturing",
    departure_date: "2027-06-15",
    return_date: "2027-06-22",
    total_spots: 20,
    ...overrides,
  }
}

function makeSubmission(overrides: Partial<{ trip_id: string; status: string; amount_cents: number; created_at: string }> = {}) {
  return {
    trip_id: "trip-1",
    status: "new",
    amount_cents: 0,
    created_at: new Date().toISOString(),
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
    // The mock data showed "Novos interessados: 48, Follow-ups pendentes: 15"
    // even for accounts with no data. We must NOT regress to those numbers.
    expect(result.metrics.newLeads).toBe(0)
    expect(result.metrics.pendingFollowUps).toBe(0)
    expect(result.metrics.closedClients).toBe(0)
    expect(result.metrics.monthlyRevenueCents).toBe(0)
  })

  it("aggregates submissions into the monthly revenue metric", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSupabaseMock([
      makeSubmission({ amount_cents: 200000 }),
      makeSubmission({ amount_cents: 300000 }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.monthlyRevenueCents).toBe(500000)
  })

  it("counts new, pending_followup, and closed submissions separately", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([makeTripRow()])
    setupSupabaseMock([
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "new" }),
      makeSubmission({ status: "pending_followup" }),
      makeSubmission({ status: "closed" }),
    ])
    const result = await loadDashboardData()
    expect(result.metrics.newLeads).toBe(2)
    expect(result.metrics.pendingFollowUps).toBe(1)
    expect(result.metrics.closedClients).toBe(1)
  })
})
