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

function setupSelectMock(terminateResult: { data: unknown; error: unknown }) {
  const eqCalls: Array<[string, unknown]> = []
  const isCalls: Array<[string, unknown]> = []
  const inCalls: Array<[string, unknown[]]> = []
  const orderCalls: Array<[string, { ascending: boolean }]> = []
  const limitCalls: Array<[number]> = []
  const fromCalls: string[] = []

  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
  }
  chain.select.mockImplementation(() => chain)
  chain.eq.mockImplementation((col: string, val: unknown) => {
    eqCalls.push([col, val])
    return chain
  })
  chain.is.mockImplementation((col: string, val: unknown) => {
    isCalls.push([col, val])
    return chain
  })
  chain.in.mockImplementation((col: string, vals: unknown[]) => {
    inCalls.push([col, vals])
    return chain
  })
  chain.order.mockImplementation((col: string, opts: { ascending: boolean }) => {
    orderCalls.push([col, opts])
    return chain
  })
  chain.limit.mockImplementation((n: number) => {
    limitCalls.push([n])
    return terminal(terminateResult)
  })

  const fromFn = vi.fn((table: string) => {
    fromCalls.push(table)
    return chain
  })
  createClientMock.mockResolvedValue({ from: fromFn })
  return { fromFn, chain, eqCalls, isCalls, inCalls, orderCalls, limitCalls, fromCalls }
}

const AGENCY_ID = "agency-1"
const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"

describe("selectUnpaidInstallmentsForTraveler", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("queries payment_installments_with_status scoped by traveler_id (via payment_plans join) and agency", async () => {
    const { fromFn, eqCalls } = setupSelectMock({ data: [], error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(fromFn).toHaveBeenCalledWith("payment_installments_with_status")
    const travelerCall = eqCalls.find(([col]) => col === "payment_plans.traveler_id")
    const agencyCall = eqCalls.find(([col]) => col === "payment_plans.agency_id")
    expect(travelerCall).toEqual(["payment_plans.traveler_id", TRAVELER_ID])
    expect(agencyCall).toEqual(["payment_plans.agency_id", AGENCY_ID])
  })

  it("never filters the view with a bare traveler_id column (regression: view lacks it)", async () => {
    const { eqCalls } = setupSelectMock({ data: [], error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    const bareTravelerCall = eqCalls.find(([col]) => col === "traveler_id")
    expect(bareTravelerCall).toBeUndefined()
  })

  it("excludes archived plans from traveler unpaid installments (.is archived_at null)", async () => {
    const { isCalls } = setupSelectMock({ data: [], error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(isCalls).toContainEqual(["payment_plans.archived_at", null])
  })

  it("filters via the same payment_plans alias used in the select (agency_id, not nested trip_group)", async () => {
    // Regression for the previous bug: the filter used
    // payment_plan.trip_group.agency_id (singular + nested path), but
    // the select used payment_plans!inner (plural). PostgREST filters
    // against an alias that is not in the select chain are silently
    // ignored — the query returned installments from ANY agency.
    const { chain } = setupSelectMock({ data: [], error: null })
    await import("../payment-installments").then((m) =>
      m.selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    )
    const selectArg = chain.select.mock.calls[0]?.[0] as string | undefined
    expect(selectArg).toContain("payment_plans!inner")
    const filters = chain.eq.mock.calls.map((c) => c[0])
    expect(filters).toContain("payment_plans.agency_id")
    expect(filters).not.toContain("payment_plan.trip_group.agency_id")
  })

  it("regression: select() projects payment_plans.traveler_id so the eq path resolves at runtime", async () => {
    // The previous bug shipped a query that filtered by `traveler_id` against
    // the view payment_installments_with_status. The view is defined as
    //   select i.* from payment_installments i
    // and payment_installments has no traveler_id column, so Postgres raised
    // 42703 ("column payment_installments_with_status.traveler_id does not
    // exist") at runtime. Unit tests that only mocked `.eq` without asserting
    // the select projection missed it. This test pins the SQL contract:
    // the select string MUST project payment_plans.traveler_id (so the
    // `payment_plans.traveler_id` eq filter has a column to resolve to).
    const { chain } = setupSelectMock({ data: [], error: null })
    await import("../payment-installments").then((m) =>
      m.selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    )
    const selectArg = chain.select.mock.calls[0]?.[0] as string | undefined
    expect(selectArg).toBeDefined()
    expect(selectArg).toMatch(/payment_plans!inner\([^)]*traveler_id[^)]*\)/)
    const filters = chain.eq.mock.calls.map((c) => c[0])
    expect(filters).toContain("payment_plans.traveler_id")
    expect(filters).not.toContain("traveler_id")
  })

  it("orders by due_date ascending", async () => {
    const { orderCalls } = setupSelectMock({ data: [], error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(orderCalls).toEqual([["due_date", { ascending: true }]])
  })

  it("defaults limit to 50 when options are omitted", async () => {
    const { limitCalls } = setupSelectMock({ data: [], error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(limitCalls).toEqual([[50]])
  })

  it("respects an explicit options.limit", async () => {
    const { limitCalls } = setupSelectMock({ data: [], error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID, { limit: 5 })
    expect(limitCalls).toEqual([[5]])
  })

  it("returns an empty array when the query returns no rows", async () => {
    setupSelectMock({ data: null, error: null })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    const rows = await selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    expect(rows).toEqual([])
  })

  it("propagates query errors", async () => {
    setupSelectMock({ data: null, error: { message: "boom" } })
    const { selectUnpaidInstallmentsForTraveler } = await import("../payment-installments")
    await expect(selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)).rejects.toEqual({ message: "boom" })
  })

  it("filters unpaid installments in the query (effective_status in ['pending', 'overdue']) instead of letting the adapter re-filter (perf)", async () => {
    // Regression for the perf fix: the previous adapter filter ran
    // after the full result came back, which meant paid + canceled
    // rows traveled over the wire just to be dropped. Customer 360
    // only renders unpaid installments; push the filter into the
    // query so the round-trip carries only the rows we need.
    const { inCalls } = setupSelectMock({ data: [], error: null })
    await import("../payment-installments").then((m) =>
      m.selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    )
    const inStatusCall = inCalls.find(([col]) => col === "effective_status")
    expect(inStatusCall).toBeDefined()
    if (inStatusCall) {
      expect(inStatusCall[1]).toEqual(expect.arrayContaining(["pending", "overdue"]))
    }
  })

  it("includes traveler phone in the unpaid-for-traveler projection", async () => {
    const { chain } = setupSelectMock({ data: [], error: null })
    await import("../payment-installments").then((m) =>
      m.selectUnpaidInstallmentsForTraveler(AGENCY_ID, TRAVELER_ID)
    )
    const projection = chain.select.mock.calls[0]?.[0] as string
    expect(projection).toContain("travelers(id, full_name, phone)")
  })
})