import { describe, it, expect, vi, beforeEach } from "vitest"

type MockFn = ReturnType<typeof vi.fn>

interface MockChain {
  select: MockFn
  eq: MockFn
  gte: MockFn
  in: MockFn
  order: MockFn
  then: MockFn | undefined
}

const mockChain: MockChain = {
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  gte: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  then: undefined,
}

vi.mock("server-only", () => ({}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve({ from: () => mockChain }),
}))

import { selectAgencyCurrentState, selectTripCurrentState } from "../current-state"

describe("current-state repository", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockChain.select.mockReturnThis()
    mockChain.eq.mockReturnThis()
    mockChain.gte.mockReturnThis()
    mockChain.in.mockReturnThis()
    mockChain.order.mockReturnThis()
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: [], error: null }).then(resolve))
  })

  it("selectAgencyCurrentState filters by agency_id and since date", async () => {
    await selectAgencyCurrentState("agency-1", new Date("2026-06-01T00:00:00Z"))
    expect(mockChain.eq).toHaveBeenCalledWith("agency_id", "agency-1")
    expect(mockChain.gte).toHaveBeenCalledWith("last_transition_at", "2026-06-01T00:00:00.000Z")
  })

  it("selectAgencyCurrentState without since does not call gte", async () => {
    await selectAgencyCurrentState("agency-1")
    expect(mockChain.eq).toHaveBeenCalledWith("agency_id", "agency-1")
    expect(mockChain.gte).not.toHaveBeenCalled()
  })

  it("selectTripCurrentState filters by trip_group_id", async () => {
    await selectTripCurrentState("trip-1")
    expect(mockChain.eq).toHaveBeenCalledWith("trip_group_id", "trip-1")
  })

  it("returns rows when the query succeeds", async () => {
    const rows = [{ submission_id: "s1", status: "new" }]
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: rows, error: null }).then(resolve))
    const result = await selectAgencyCurrentState("agency-1")
    expect(result).toEqual(rows)
  })

  it("returns an empty array when data is null", async () => {
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: null, error: null }).then(resolve))
    const result = await selectAgencyCurrentState("agency-1")
    expect(result).toEqual([])
  })

  it("throws when the query errors", async () => {
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: null, error: { message: "db down" } }).then(resolve))
    await expect(selectAgencyCurrentState("agency-1")).rejects.toEqual({ message: "db down" })
  })

  it("selectTripCurrentState returns rows on success", async () => {
    const rows = [{ submission_id: "s1", status: "new", trip_group_id: "trip-1" }]
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: rows, error: null }).then(resolve))
    const result = await selectTripCurrentState("trip-1")
    expect(result).toEqual(rows)
  })

  it("selectTripCurrentState throws on error", async () => {
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: null, error: { message: "boom" } }).then(resolve))
    await expect(selectTripCurrentState("trip-1")).rejects.toEqual({ message: "boom" })
  })
})
