import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

function terminal(result: { data: unknown; error: unknown }) {
  return {
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  }
}

function setupSupabaseMock(result: { data: unknown; error: unknown } = { data: [], error: null }) {
  const eqMock = vi.fn()
  const orderMock = vi.fn()
  const limitMock = vi.fn()
  const selectMock = vi.fn()
  const fromMock = vi.fn()

  const chain = {
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
  }
  fromMock.mockImplementation(() => ({ select: selectMock }))
  selectMock.mockImplementation(() => chain)
  chain.eq.mockImplementation((col: string, val: unknown) => {
    eqMock(col, val)
    return chain
  })
  chain.order.mockImplementation((col: string, opts: { ascending: boolean }) => {
    orderMock(col, opts)
    return chain
  })
  chain.limit.mockImplementation((n: number) => {
    limitMock(n)
    return terminal(result)
  })

  createClientMock.mockResolvedValue({ from: fromMock })
  return { from: fromMock, select: selectMock, eq: eqMock, order: orderMock, limit: limitMock, chain }
}

const AGENCY_ID = "agency-1"
const TRAVELER_ID = "traveler-1"

describe("selectSubmissionsForTraveler", () => {
  beforeEach(() => {
    createClientMock.mockReset()
  })

  it("queries trip_submissions scoped by traveler_id and trip_groups.agency_id", async () => {
    const { from, select, eq } = setupSupabaseMock({ data: [], error: null })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    await selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(from).toHaveBeenCalledWith("trip_submissions")
    expect(select).toHaveBeenCalledWith(
      expect.stringContaining("trip_groups!inner"),
    )
    const eqCalls = eq.mock.calls.map((c) => c as unknown[])
    const travelerCall = eqCalls.find(([col]) => col === "traveler_id")
    const agencyCall = eqCalls.find(([col]) => col === "trip_group.agency_id")
    expect(travelerCall).toEqual(["traveler_id", TRAVELER_ID])
    expect(agencyCall).toEqual(["trip_group.agency_id", AGENCY_ID])
  })

  it("orders by submitted_at DESC", async () => {
    const { order } = setupSupabaseMock({ data: [], error: null })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    await selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(order).toHaveBeenCalledWith("submitted_at", { ascending: false })
  })

  it("defaults limit to 50 when options are omitted", async () => {
    const { limit } = setupSupabaseMock({ data: [], error: null })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    await selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(limit).toHaveBeenCalledWith(50)
  })

  it("respects an explicit options.limit", async () => {
    const { limit } = setupSupabaseMock({ data: [], error: null })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    await selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID, { limit: 5 })
    expect(limit).toHaveBeenCalledWith(5)
  })

  it("returns an empty array when the query returns no rows", async () => {
    setupSupabaseMock({ data: null, error: null })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    const result = await selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(result).toEqual([])
  })

  it("propagates query errors", async () => {
    setupSupabaseMock({ data: null, error: { message: "boom" } })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    await expect(selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID)).rejects.toEqual({ message: "boom" })
  })

  it("projects trip_group.status, destination, total_spots, price_per_person_cents so the detail adapter can read real values (regression C3)", async () => {
    // The Customer 360 detail adapter needs the joined trip_group
    // columns (status / destination / total_spots / price_per_person_cents)
    // to avoid the "Rascunho / blank / 0 vagas / —" lie. Pin the select
    // projection so a future cleanup cannot silently drop those columns
    // and reintroduce the bug.
    const { select } = setupSupabaseMock({ data: [], error: null })
    const { selectSubmissionsForTraveler } = await import("../submissions")
    await selectSubmissionsForTraveler(AGENCY_ID, TRAVELER_ID)
    const projection = select.mock.calls[0]?.[0] as string | undefined
    expect(projection).toBeDefined()
    expect(projection).toMatch(/status/)
    expect(projection).toMatch(/destination/)
    expect(projection).toMatch(/total_spots/)
    expect(projection).toMatch(/price_per_person_cents/)
  })
})