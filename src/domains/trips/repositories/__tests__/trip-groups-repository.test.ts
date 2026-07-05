import { describe, it, expect, vi, beforeEach } from "vitest"
import { ZodError } from "zod"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import { selectTripGroupById, selectTripGroupsByAgency } from "../trip-groups"

interface Chain {
  from: ReturnType<typeof vi.fn>
  or: ReturnType<typeof vi.fn>
  orderCalls: Array<[string, { ascending: boolean }]>
  orArg: () => string | undefined
}

function setupSupabaseMock(): Chain {
  const orderCalls: Array<[string, { ascending: boolean }]> = []
  const or = vi.fn().mockResolvedValue({ data: [], error: null })
  const limit = vi.fn().mockReturnValue({ or })
  const order = vi.fn().mockImplementation((col: string, opts: { ascending: boolean }) => {
    orderCalls.push([col, opts])
    return { order, limit, or }
  })
  const is = vi.fn().mockReturnValue({ order })
  const eq = vi.fn().mockReturnValue({ is })
  const select = vi.fn().mockReturnValue({ eq })
  const from = vi.fn().mockReturnValue({ select })
  createClientMock.mockResolvedValue({ from })
  return {
    from,
    or,
    orderCalls,
    orArg: () => or.mock.calls[0]?.[0] as string | undefined,
  }
}

describe("selectTripGroupsByAgency (regression: ASC ordering + cursor direction)", () => {
  beforeEach(() => {
    createClientMock.mockReset()
  })

  it("orders by departure_date ASC and id ASC", async () => {
    const chain = setupSupabaseMock()
    await selectTripGroupsByAgency("agency-1")
    expect(chain.from).toHaveBeenCalledWith("trip_groups")
    expect(chain.orderCalls).toEqual([
      ["departure_date", { ascending: true }],
      ["id", { ascending: true }],
    ])
  })

  it("does NOT pass a cursor filter when no cursor is provided", async () => {
    const chain = setupSupabaseMock()
    await selectTripGroupsByAgency("agency-1")
    expect(chain.or).not.toHaveBeenCalled()
  })

  it("uses gt (not lt) for the next-page cursor filter (regression: the previous lt direction was a bug)", async () => {
    const chain = setupSupabaseMock()
    // Valid v4 UUID — must satisfy Zod's strict UUID pattern.
    const cursorId = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"
    await selectTripGroupsByAgency("agency-1", 20, {
      departureDate: "2026-06-15",
      id: cursorId,
    })
    const filter = chain.orArg()
    expect(filter).toBeDefined()
    // The bug used `lt` here, which returns rows BEFORE the cursor
    // even though the ordering is ASC — i.e. the previous page, not
    // the next one. The fix uses `gt` for both the date and the id.
    expect(filter).toContain("departure_date.gt.2026-06-15")
    expect(filter).toContain(`id.gt.${cursorId}`)
    expect(filter).not.toContain(".lt.")
  })

  it("rejects a malformed cursor instead of smuggling it into a PostgREST filter", async () => {
    const chain = setupSupabaseMock()
    await expect(
      selectTripGroupsByAgency("agency-1", 20, {
        // The comma + closing paren is a PostgREST filter injection attempt.
        // The cursor must be rejected before it reaches the query builder.
        departureDate: "2026-06-15',evil",
        id: "not-a-uuid",
      })
    ).rejects.toBeInstanceOf(ZodError)
    expect(chain.or).not.toHaveBeenCalled()
  })
})

describe("selectTripGroupById", () => {
  beforeEach(() => {
    createClientMock.mockReset()
  })

  it("returns null when Supabase reports no rows instead of throwing into the route error boundary", async () => {
    const single = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" },
    })
    const is = vi.fn().mockReturnValue({ single })
    const eq = vi.fn().mockReturnValue({ is })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from })

    await expect(selectTripGroupById("missing-trip")).resolves.toBeNull()
  })
})
