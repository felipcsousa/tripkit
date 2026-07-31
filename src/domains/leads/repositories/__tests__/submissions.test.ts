import { describe, it, expect, vi, beforeEach } from "vitest"
import type { Call } from "@/test/supabase-mock"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  selectSubmissionsByTrip,
  selectSubmissionsByTraveler,
  selectSubmissionById,
  getSubmissionStats,
} from "../submissions"

function terminal(result: { data: unknown; error: unknown }) {
  return {
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  }
}

function setupSupabaseMock(result: { data: unknown; error: unknown } = { data: [], error: null }) {
  const calls: Call[] = []
  const record = (method: string) =>
    vi.fn<(...args: unknown[]) => unknown>((...args: unknown[]) => {
      calls.push({ method, args })
      return null
    })

  const eqMock = record("eq")
  const orderMock = record("order")
  const neqMock = record("neq")
  const singleMock = record("single")
  const selectMock = record("select")
  const fromMock = record("from")

  // Build the chain shape. Each mock returns a different shape based on the
  // call, so the function under test sees a coherent fluent query.
  fromMock.mockImplementation(() => ({ select: selectMock }))
  selectMock.mockImplementation(() => ({
    eq: eqMock,
    order: orderMock,
    neq: neqMock,
    single: singleMock,
  }))
  eqMock.mockImplementation(() => ({
    order: orderMock,
    neq: neqMock,
    single: singleMock,
    ...terminal(result),
  }))
  orderMock.mockImplementation(() => ({
    neq: neqMock,
    ...terminal(result),
  }))
  neqMock.mockImplementation(() => ({
    order: orderMock,
    ...terminal(result),
  }))
  singleMock.mockImplementation(() => terminal(result))

  createClientMock.mockResolvedValue({ from: fromMock })
  return { calls, from: fromMock, select: selectMock, eq: eqMock, order: orderMock, neq: neqMock, single: singleMock }
}

describe("submissions repository", () => {
  beforeEach(() => {
    createClientMock.mockReset()
  })

  describe("selectSubmissionsByTrip", () => {
    it("queries trip_submissions with embedded travelers and orders by submitted_at DESC", async () => {
      const { from, select, eq, order } = setupSupabaseMock({ data: [], error: null })
      const result = await selectSubmissionsByTrip("trip-1")
      expect(from).toHaveBeenCalledWith("trip_submissions")
      expect(select).toHaveBeenCalledWith("*, travelers(id, full_name, email, phone)")
      expect(eq).toHaveBeenCalledWith("trip_group_id", "trip-1")
      expect(order).toHaveBeenCalledWith("submitted_at", { ascending: false })
      expect(result).toEqual([])
    })

    it("returns data when present", async () => {
      const rows = [
        { id: "s1", trip_group_id: "trip-1", status: "new", travelers: { id: "t1", full_name: "Ana", email: "a@a.com", phone: "11" } },
      ]
      setupSupabaseMock({ data: rows, error: null })
      const result = await selectSubmissionsByTrip("trip-1")
      expect(result).toEqual(rows)
    })

    it("throws when the query errors", async () => {
      setupSupabaseMock({ data: null, error: { message: "db down" } })
      await expect(selectSubmissionsByTrip("trip-1")).rejects.toEqual({ message: "db down" })
    })
  })

  describe("selectSubmissionsByTraveler", () => {
    it("queries with trip_groups join and orders DESC", async () => {
      const { select, eq, order } = setupSupabaseMock({ data: [], error: null })
      const result = await selectSubmissionsByTraveler("traveler-1")
      expect(select).toHaveBeenCalledWith("id, trip_group_id, status, submitted_at, trip_groups!inner(name, slug, agency_id)")
      expect(eq).toHaveBeenCalledWith("traveler_id", "traveler-1")
      expect(order).toHaveBeenCalledWith("submitted_at", { ascending: false })
      expect(result).toEqual([])
    })

    it("applies neq filter when excludeTripId is provided", async () => {
      const { neq } = setupSupabaseMock({ data: [], error: null })
      await selectSubmissionsByTraveler("traveler-1", "trip-exclude")
      expect(neq).toHaveBeenCalledWith("trip_group_id", "trip-exclude")
    })

    it("does not apply neq filter when excludeTripId is omitted", async () => {
      const { neq } = setupSupabaseMock({ data: [], error: null })
      await selectSubmissionsByTraveler("traveler-1")
      expect(neq).not.toHaveBeenCalled()
    })
  })

  describe("selectSubmissionById", () => {
    it("queries with travelers(*) join and uses single()", async () => {
      const { select, eq, single } = setupSupabaseMock({ data: { id: "s1" }, error: null })
      const result = await selectSubmissionById("s1")
      expect(select).toHaveBeenCalledWith("*, travelers(*)")
      expect(eq).toHaveBeenCalledWith("id", "s1")
      expect(single).toHaveBeenCalled()
      expect(result).toEqual({ id: "s1" })
    })

    it("throws when the single-row query errors", async () => {
      setupSupabaseMock({ data: null, error: { message: "not found" } })
      await expect(selectSubmissionById("missing")).rejects.toEqual({ message: "not found" })
    })
  })

  describe("getSubmissionStats", () => {
    it("returns zeros when there are no rows", async () => {
      setupSupabaseMock({ data: [], error: null })
      const stats = await getSubmissionStats("trip-1")
      expect(stats).toEqual({ total: 0, won: 0, conversionRate: 0, partySizeSum: 0 })
    })

    it("counts party size only for won submissions when calculating filled spots", async () => {
      const rows = [
        { status: "won", party_size: 2 },
        { status: "won", party_size: 3 },
        { status: "lost", party_size: 4 },
        { status: "new", party_size: 1 },
      ]
      setupSupabaseMock({ data: rows, error: null })
      const stats = await getSubmissionStats("trip-1")
      expect(stats.total).toBe(4)
      expect(stats.won).toBe(2)
      expect(stats.conversionRate).toBe(0.5)
      expect(stats.partySizeSum).toBe(5)
    })

    it("returns conversionRate 0 when total is 0", async () => {
      setupSupabaseMock({ data: [], error: null })
      const stats = await getSubmissionStats("trip-1")
      expect(stats.conversionRate).toBe(0)
    })

    it("throws on error", async () => {
      setupSupabaseMock({ data: null, error: { message: "db down" } })
      await expect(getSubmissionStats("trip-1")).rejects.toEqual({ message: "db down" })
    })
  })
})
