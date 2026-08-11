import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  PaymentConflictError,
  PaymentForbiddenError,
  PaymentNotFoundError,
} from "@/domains/payments/errors"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

interface Chain {
  select: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  is: ReturnType<typeof vi.fn>
  gte: ReturnType<typeof vi.fn>
  lte: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  limit: ReturnType<typeof vi.fn>
  single: ReturnType<typeof vi.fn>
  eqCalls: Array<[string, unknown]>
  isCalls: Array<[string, unknown]>
  orderCalls: Array<[string, { ascending: boolean }]>
  gteCalls: Array<[string, unknown]>
  lteCalls: Array<[string, unknown]>
  limitCalls: number[]
}

interface ThenableChain extends Chain {
  then: <T>(
    resolve: (value: { data: unknown; error: unknown }) => T | PromiseLike<T>
  ) => PromiseLike<T>
}

function setupSelectMock(terminateResult: { data: unknown; error: unknown }): ThenableChain {
  const chain: Partial<ThenableChain> = {}
  const eqCalls: Array<[string, unknown]> = []
  const isCalls: Array<[string, unknown]> = []
  const orderCalls: Array<[string, { ascending: boolean }]> = []
  const gteCalls: Array<[string, unknown]> = []
  const lteCalls: Array<[string, unknown]> = []
  const limitCalls: number[] = []

  chain.gte = vi.fn().mockImplementation((col: string, val: unknown) => {
    gteCalls.push([col, val])
    return chain
  })
  chain.lte = vi.fn().mockImplementation((col: string, val: unknown) => {
    lteCalls.push([col, val])
    return chain
  })
  chain.order = vi.fn().mockImplementation((col: string, opts: { ascending: boolean }) => {
    orderCalls.push([col, opts])
    return chain
  })
  chain.eq = vi.fn().mockImplementation((col: string, val: unknown) => {
    eqCalls.push([col, val])
    return chain
  })
  chain.is = vi.fn().mockImplementation((col: string, val: unknown) => {
    isCalls.push([col, val])
    return chain
  })
  chain.limit = vi.fn().mockImplementation((n: number) => {
    limitCalls.push(n)
    return chain
  })
  chain.single = vi.fn().mockResolvedValue(terminateResult)
  chain.select = vi.fn().mockReturnValue(chain)
  chain.then = (resolve) => Promise.resolve(terminateResult).then(resolve)
  const result = chain as ThenableChain
  result.eqCalls = eqCalls
  result.isCalls = isCalls
  result.orderCalls = orderCalls
  result.gteCalls = gteCalls
  result.lteCalls = lteCalls
  result.limitCalls = limitCalls
  return result
}

import {
  selectInstallmentsForAgency,
  selectOverdueTotalsForAgency,
  selectPaidInstallmentsForAgencyInMonth,
  unmarkInstallmentAsPaid,
  updateInstallmentAsPaid,
} from "../payment-installments"

const AGENCY_ID = "agency-1"
const TRIP_GROUP_ID = "00000000-0000-4000-8000-000000000001"

describe("selectInstallmentsForAgency", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("queries payment_installments_with_status scoped by agency_id", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID)

    expect(chain.eq).toHaveBeenCalledWith("payment_plans.agency_id", AGENCY_ID)
  })

  it("includes traveler phone in the receivable projection", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID)

    const projection = chain.select.mock.calls[0]?.[0] as string
    expect(projection).toContain("travelers(id, full_name, phone)")
  })

  it("excludes archived plans from active receivables (.is archived_at null)", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID)

    expect(chain.isCalls).toContainEqual(["payment_plans.archived_at", null])
  })

  it("filters by status via the effective_status column (not raw status)", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { status: "pending" })

    const effectiveStatusCall = chain.eqCalls.find(([col]) => col === "effective_status")
    expect(effectiveStatusCall).toEqual(["effective_status", "pending"])
    expect(chain.eqCalls.find(([col]) => col === "status")).toBeUndefined()
  })

  it("filters by tripGroupId via payment_plans.trip_group_id", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { tripGroupId: TRIP_GROUP_ID })

    const tripGroupCall = chain.eqCalls.find(([col]) => col === "payment_plans.trip_group_id")
    expect(tripGroupCall).toEqual(["payment_plans.trip_group_id", TRIP_GROUP_ID])
  })

  it("filters dateFrom with due_date >= dateFrom", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { dateFrom: "2026-06-01" })

    expect(chain.gteCalls).toEqual([["due_date", "2026-06-01"]])
  })

  it("filters dateTo with due_date <= dateTo", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { dateTo: "2026-06-30" })

    expect(chain.lteCalls).toEqual([["due_date", "2026-06-30"]])
  })

  it("orders by due_date ascending", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID)

    expect(chain.orderCalls).toEqual([["due_date", { ascending: true }]])
  })

  it("returns an empty array when the query returns no rows", async () => {
    const chain = setupSelectMock({ data: null, error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    const rows = await selectInstallmentsForAgency(AGENCY_ID)

    expect(rows).toEqual([])
  })

  it("propagates query errors", async () => {
    const chain = setupSelectMock({ data: null, error: { message: "boom" } })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await expect(selectInstallmentsForAgency(AGENCY_ID)).rejects.toEqual({ message: "boom" })
  })

  it("global overdue filter does not constrain due_date", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { status: "overdue" })

    expect(chain.eqCalls).toContainEqual(["effective_status", "overdue"])
    expect(chain.gteCalls).toEqual([])
    expect(chain.lteCalls).toEqual([])
  })

  it("pending-this-month applies effective_status + due_date bounds", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, {
      status: "pending",
      dateFrom: "2026-07-01",
      dateTo: "2026-07-31",
    })

    expect(chain.eqCalls).toContainEqual(["effective_status", "pending"])
    expect(chain.gteCalls).toEqual([["due_date", "2026-07-01"]])
    expect(chain.lteCalls).toEqual([["due_date", "2026-07-31"]])
  })

  it("applies optional limit for bounded overdue list", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { status: "overdue", limit: 50 })

    expect(chain.limitCalls).toEqual([50])
    expect(chain.eqCalls).toContainEqual(["effective_status", "overdue"])
    expect(chain.orderCalls).toEqual([["due_date", { ascending: true }]])
  })

  it("does not call limit when limit is omitted", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { status: "pending" })

    expect(chain.limitCalls).toEqual([])
  })

  it("does not apply payment_plans.traveler_id when travelerId is omitted", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { status: "pending" })

    const travelerCall = chain.eqCalls.find(
      ([col]) => col === "payment_plans.traveler_id",
    )
    expect(travelerCall).toBeUndefined()
  })

  it("filters by payment_plans.traveler_id when travelerId is set", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
    await selectInstallmentsForAgency(AGENCY_ID, {
      status: "overdue",
      travelerId: TRAVELER_ID,
    })

    const travelerCall = chain.eqCalls.find(
      ([col]) => col === "payment_plans.traveler_id",
    )
    expect(travelerCall).toEqual(["payment_plans.traveler_id", TRAVELER_ID])
  })

  it("select projection includes payment_plans.traveler_id so the eq path resolves at runtime", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, { status: "pending" })

    const projection = chain.select.mock.calls[0]?.[0] as string
    expect(projection).toMatch(
      /payment_plans!inner\([^)]*traveler_id[^)]*\)/,
    )
  })

  it("combines travelerId with other filters (status, dateFrom, dateTo, limit)", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
    await selectInstallmentsForAgency(AGENCY_ID, {
      status: "pending",
      dateFrom: "2026-07-01",
      dateTo: "2026-07-31",
      limit: 10,
      travelerId: TRAVELER_ID,
    })

    expect(chain.eqCalls).toContainEqual([
      "payment_plans.traveler_id",
      TRAVELER_ID,
    ])
    expect(chain.eqCalls).toContainEqual(["effective_status", "pending"])
    expect(chain.gteCalls).toEqual([["due_date", "2026-07-01"]])
    expect(chain.lteCalls).toEqual([["due_date", "2026-07-31"]])
    expect(chain.limitCalls).toEqual([10])
  })

  it("does not apply a bare traveler_id column (regression: view lacks it)", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectInstallmentsForAgency(AGENCY_ID, {
      travelerId: "11111111-1111-4111-8111-111111111111",
    })

    const bareTravelerCall = chain.eqCalls.find(([col]) => col === "traveler_id")
    expect(bareTravelerCall).toBeUndefined()
  })
})

describe("selectOverdueTotalsForAgency", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("calls overdue_installment_totals RPC with agency id", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ count: 0, amount_cents: 0 }],
      error: null,
    })
    createClientMock.mockResolvedValue({ rpc })

    await selectOverdueTotalsForAgency(AGENCY_ID)

    expect(rpc).toHaveBeenCalledWith("overdue_installment_totals", {
      p_agency_id: AGENCY_ID,
    })
  })

  it("maps SQL SUM/COUNT into count and amountCents", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ count: 3, amount_cents: 40_00 }],
      error: null,
    })
    createClientMock.mockResolvedValue({ rpc })

    const totals = await selectOverdueTotalsForAgency(AGENCY_ID)

    expect(totals).toEqual({ count: 3, amountCents: 40_00 })
  })

  it("returns zero totals when RPC yields empty", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null })
    createClientMock.mockResolvedValue({ rpc })

    const totals = await selectOverdueTotalsForAgency(AGENCY_ID)

    expect(totals).toEqual({ count: 0, amountCents: 0 })
  })

  it("propagates query errors", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "boom" } })
    createClientMock.mockResolvedValue({ rpc })

    await expect(selectOverdueTotalsForAgency(AGENCY_ID)).rejects.toEqual({
      message: "boom",
    })
  })
})

describe("selectPaidInstallmentsForAgencyInMonth", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("scopes by agency and excludes archived plans", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    expect(chain.eq).toHaveBeenCalledWith("payment_plans.agency_id", AGENCY_ID)
    expect(chain.isCalls).toContainEqual(["payment_plans.archived_at", null])
  })

  it("includes traveler phone in the paid-in-month projection", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    const projection = chain.select.mock.calls[0]?.[0] as string
    expect(projection).toContain("travelers(id, full_name, phone)")
  })

  it("filters paid via effective_status and paid_at SP month bounds", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    expect(chain.eqCalls).toContainEqual(["effective_status", "paid"])
    // Brazil has no DST: fixed -03:00 on date-only month bounds.
    expect(chain.gteCalls).toEqual([["paid_at", "2026-07-01T00:00:00-03:00"]])
    expect(chain.lteCalls).toEqual([["paid_at", "2026-07-31T23:59:59.999-03:00"]])
  })

  it("does not filter by due_date", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    expect(chain.gteCalls.find(([col]) => col === "due_date")).toBeUndefined()
    expect(chain.lteCalls.find(([col]) => col === "due_date")).toBeUndefined()
  })

  it("orders by paid_at descending (most recent first)", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    expect(chain.orderCalls).toEqual([["paid_at", { ascending: false }]])
  })

  it("returns an empty array when the query returns no rows", async () => {
    const chain = setupSelectMock({ data: null, error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    const rows = await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    expect(rows).toEqual([])
  })

  it("propagates query errors", async () => {
    const chain = setupSelectMock({ data: null, error: { message: "boom" } })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await expect(
      selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
        monthStart: "2026-07-01",
        monthEnd: "2026-07-31",
      }),
    ).rejects.toEqual({ message: "boom" })
  })

  it("does not apply payment_plans.traveler_id when travelerId is omitted", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
    })

    const travelerCall = chain.eqCalls.find(
      ([col]) => col === "payment_plans.traveler_id",
    )
    expect(travelerCall).toBeUndefined()
  })

  it("filters by payment_plans.traveler_id when range.travelerId is set", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
      travelerId: TRAVELER_ID,
    })

    const travelerCall = chain.eqCalls.find(
      ([col]) => col === "payment_plans.traveler_id",
    )
    expect(travelerCall).toEqual(["payment_plans.traveler_id", TRAVELER_ID])
  })

  it("paid-in-month select projection includes payment_plans.traveler_id", async () => {
    const chain = setupSelectMock({ data: [], error: null })
    createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

    await selectPaidInstallmentsForAgencyInMonth(AGENCY_ID, {
      monthStart: "2026-07-01",
      monthEnd: "2026-07-31",
      travelerId: "11111111-1111-4111-8111-111111111111",
    })

    const projection = chain.select.mock.calls[0]?.[0] as string
    expect(projection).toMatch(
      /payment_plans!inner\([^)]*traveler_id[^)]*\)/,
    )
  })
})

describe("updateInstallmentAsPaid", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  /**
   * Flexible read/update mock.
   *
   * Read chain: .select().eq().eq().is().single()
   * Update: .update().eq().eq().select().maybeSingle()
   * Re-read (zero-row update): .select().eq().eq().maybeSingle()
   */
  function setupReadUpdateMock(opts: {
    readResult: { data: unknown; error: unknown }
    updateResult: { data?: unknown; error: unknown }
    rereadResult?: { data: unknown; error: unknown }
  }) {
    const eqCalls: Array<[string, unknown]> = []
    const isCalls: Array<[string, unknown]> = []
    const selectProjections: string[] = []
    let selectCallCount = 0

    const fromFn = vi.fn((table: string) => {
      if (table !== "payment_installments") return {}

      return {
        select: (proj?: string) => {
          selectCallCount += 1
          if (proj) selectProjections.push(proj)
          // First select = gated read; later = re-read after zero-row update.
          const resultForSelect =
            selectCallCount === 1
              ? opts.readResult
              : (opts.rereadResult ?? { data: null, error: null })

          // Fluent filter chain ends in maybeSingle for both paths.
          const filters: {
            eq: ReturnType<typeof vi.fn>
            is: ReturnType<typeof vi.fn>
            maybeSingle: () => Promise<{ data: unknown; error: unknown }>
          } = {
            eq: vi.fn(),
            is: vi.fn(),
            maybeSingle: () => Promise.resolve(resultForSelect),
          }
          filters.eq.mockImplementation((col: string, val: unknown) => {
            eqCalls.push([col, val])
            return filters
          })
          filters.is.mockImplementation((col: string, val: unknown) => {
            isCalls.push([col, val])
            return filters
          })

          return filters
        },
        update: () => {
          const filters: {
            eq: ReturnType<typeof vi.fn>
            select: ReturnType<typeof vi.fn>
          } = {
            eq: vi.fn(),
            select: vi.fn().mockReturnValue({
              maybeSingle: () => Promise.resolve(opts.updateResult),
            }),
          }
          filters.eq.mockImplementation((col: string, val: unknown) => {
            eqCalls.push([col, val])
            return filters
          })
          return filters
        },
      }
    })
    createClientMock.mockResolvedValue({ from: fromFn })
    return { fromFn, eqCalls, isCalls, selectProjections }
  }

  const paidInput = {
    installmentId: "inst-1",
    agencyId: AGENCY_ID,
    paidAt: "2026-06-15T12:00:00.000Z" as const,
    paidMethod: "pix" as const,
    receiptUrl: null,
    notes: null,
  }

  it("gates agency ownership + non-archived plan on the read and updates by id + pending status", async () => {
    // PostgREST supports embedded filters on a SELECT, so the read is
    // the authoritative agency + active-plan gate. The update trusts
    // the installment id already verified (RLS is the backstop).
    const { eqCalls, isCalls } = setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: { id: "inst-1" }, error: null },
    })

    await updateInstallmentAsPaid(paidInput)

    const agencyCalls = eqCalls.filter(([col]) => col === "payment_plans.agency_id")
    expect(agencyCalls).toHaveLength(1)
    expect(agencyCalls[0]?.[1]).toBe(AGENCY_ID)
    expect(isCalls).toContainEqual(["payment_plans.archived_at", null])
    const idCalls = eqCalls.filter(([col]) => col === "id")
    expect(idCalls.length).toBeGreaterThanOrEqual(2)
    const statusCalls = eqCalls.filter(([col, val]) => col === "status" && val === "pending")
    expect(statusCalls).toHaveLength(1)
  })

  it("returns void on successful pending → paid (no traveler_id leak)", async () => {
    setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: { id: "inst-1" }, error: null },
    })

    const out = await updateInstallmentAsPaid(paidInput)
    expect(out).toBeUndefined()
  })

  it("does not select traveler_id from payment_installments (the column does not exist)", async () => {
    const { selectProjections } = setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 1000, status: "pending" },
        error: null,
      },
      updateResult: { data: { id: "inst-1" }, error: null },
    })

    await updateInstallmentAsPaid(paidInput)
    expect(selectProjections.length).toBeGreaterThanOrEqual(1)
    expect(selectProjections[0]).not.toMatch(/\btraveler_id\b/)
    expect(selectProjections[0]).toMatch(/archived_at/)
  })

  it("never applies .eq('traveler_id', ...) anywhere in the read or update chain", async () => {
    const { eqCalls } = setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: { id: "inst-1" }, error: null },
    })

    await updateInstallmentAsPaid(paidInput)

    expect(eqCalls.find(([col]) => col === "traveler_id")).toBeUndefined()
    expect(eqCalls.some(([col]) => col === "payment_plans.agency_id")).toBe(true)
  })

  it("throws PaymentNotFoundError when the installment row is missing (no amount)", async () => {
    setupReadUpdateMock({
      readResult: { data: null, error: null },
      updateResult: { data: { id: "x" }, error: null },
    })

    await expect(
      updateInstallmentAsPaid({ ...paidInput, installmentId: "missing-inst" })
    ).rejects.toBeInstanceOf(PaymentNotFoundError)
  })

  it("treats cross-agency installment as not found (404 path)", async () => {
    setupReadUpdateMock({
      readResult: { data: null, error: null },
      updateResult: { data: { id: "x" }, error: null },
    })

    await expect(
      updateInstallmentAsPaid({
        ...paidInput,
        installmentId: "inst-from-other-agency",
      })
    ).rejects.toBeInstanceOf(PaymentNotFoundError)
  })

  it("treats archived plan as not found on the read gate", async () => {
    // .is("payment_plans.archived_at", null) filters the row out → no data.
    setupReadUpdateMock({
      readResult: { data: null, error: null },
      updateResult: { data: { id: "x" }, error: null },
    })

    await expect(updateInstallmentAsPaid(paidInput)).rejects.toBeInstanceOf(
      PaymentNotFoundError
    )
  })

  it("returns success (void, no throw) when already paid — idempotent double-click", async () => {
    setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: null, error: null },
      rereadResult: {
        data: {
          status: "paid",
          payment_plans: { agency_id: AGENCY_ID, archived_at: null },
        },
        error: null,
      },
    })

    await expect(updateInstallmentAsPaid(paidInput)).resolves.toBeUndefined()
  })

  it("throws PaymentConflictError when re-read finds canceled installment", async () => {
    setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: null, error: null },
      rereadResult: {
        data: {
          status: "canceled",
          payment_plans: { agency_id: AGENCY_ID, archived_at: null },
        },
        error: null,
      },
    })

    await expect(updateInstallmentAsPaid(paidInput)).rejects.toBeInstanceOf(
      PaymentConflictError
    )
  })

  it("throws PaymentConflictError when re-read finds archived parent plan", async () => {
    setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: null, error: null },
      rereadResult: {
        data: {
          status: "pending",
          payment_plans: {
            agency_id: AGENCY_ID,
            archived_at: "2026-06-15T12:00:00.000Z",
          },
        },
        error: null,
      },
    })

    await expect(updateInstallmentAsPaid(paidInput)).rejects.toMatchObject({
      name: "PaymentConflictError",
      message: expect.stringMatching(/archiv/i),
    })
  })

  it("throws PaymentConflictError when zero-row update and status still unresolved", async () => {
    setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: null, error: null },
      rereadResult: {
        data: {
          status: "pending",
          payment_plans: { agency_id: AGENCY_ID, archived_at: null },
        },
        error: null,
      },
    })

    await expect(updateInstallmentAsPaid(paidInput)).rejects.toBeInstanceOf(
      PaymentConflictError
    )
  })

  it("propagates read errors (does not swallow them)", async () => {
    setupReadUpdateMock({
      readResult: { data: null, error: { message: "permission denied" } },
      updateResult: { data: { id: "x" }, error: null },
    })

    await expect(updateInstallmentAsPaid(paidInput)).rejects.toEqual({
      message: "permission denied",
    })
  })

  it("propagates update errors", async () => {
    setupReadUpdateMock({
      readResult: {
        data: { amount_cents: 50000, status: "pending" },
        error: null,
      },
      updateResult: { data: null, error: { message: "RLS denied" } },
    })

    await expect(updateInstallmentAsPaid(paidInput)).rejects.toEqual({
      message: "RLS denied",
    })
  })
})

describe("unmarkInstallmentAsPaid (T25 cycle 3 — reversibility)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  /**
   * Cycle 3 — T25: the unmark path is test-asserted against the
   * `unmark_installment_as_paid` RPC, not against a direct
   * `payment_installments` update. The mock simulates the RPC's
   * outcome (success or one of the three Postgres errcodes).
   */
  function setupUnmarkRpc(opts: { error: { code?: string; message?: string } | null }) {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: opts.error })
    createClientMock.mockResolvedValue({ rpc })
    return { rpc }
  }

  const unmarkInput = {
    installmentId: "inst-1",
    agencyId: AGENCY_ID,
    reason: "Cobrança duplicada",
    revertedBy: "user-1",
  }

  it("invokes `unmark_installment_as_paid` RPC with the four named arguments", async () => {
    const { rpc } = setupUnmarkRpc({ error: null })
    await unmarkInstallmentAsPaid(unmarkInput)
    expect(rpc).toHaveBeenCalledWith("unmark_installment_as_paid", {
      p_installment_id: "inst-1",
      p_agency_id: AGENCY_ID,
      p_user_id: "user-1",
      p_reason: "Cobrança duplicada",
    })
  })

  it("returns void on success", async () => {
    setupUnmarkRpc({ error: null })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).resolves.toBeUndefined()
  })

  it("maps 42501 (auth/agency) to PaymentForbiddenError", async () => {
    setupUnmarkRpc({ error: { code: "42501", message: "Not authorized to mutate payment installments" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toBeInstanceOf(PaymentForbiddenError)
  })

  it("maps 42501 (cross-agency) to PaymentForbiddenError", async () => {
    setupUnmarkRpc({ error: { code: "42501", message: "Installment does not belong to the supplied agency" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toBeInstanceOf(PaymentForbiddenError)
  })

  it("maps P0002 (not found) to PaymentNotFoundError", async () => {
    setupUnmarkRpc({ error: { code: "P0002", message: "Installment not found" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toBeInstanceOf(PaymentNotFoundError)
  })

  it("maps P0001 (already pending) to PaymentConflictError", async () => {
    setupUnmarkRpc({ error: { code: "P0001", message: "Installment is not paid (current: pending)" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toBeInstanceOf(PaymentConflictError)
  })

  it("maps P0001 (archived plan) to PaymentConflictError", async () => {
    setupUnmarkRpc({ error: { code: "P0001", message: "Payment plan is archived" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toBeInstanceOf(PaymentConflictError)
  })

  it("maps P0001 (empty reason) to PaymentConflictError", async () => {
    setupUnmarkRpc({ error: { code: "P0001", message: "reason is required for reversibility" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toBeInstanceOf(PaymentConflictError)
  })

  it("rethrows unknown Postgres errors (does not swallow them)", async () => {
    setupUnmarkRpc({ error: { code: "42P01", message: "undefined_table" } })
    await expect(unmarkInstallmentAsPaid(unmarkInput)).rejects.toEqual({
      code: "42P01",
      message: "undefined_table",
    })
  })

  it("forbids reason > 500 chars at the schema layer (audit budget)", async () => {
    const { unmarkInstallmentPaidSchema } = await import("@/domains/payments/schemas/installment")
    const long = "a".repeat(501)
    const parsed = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "inst-1",
      reason: long,
    })
    expect(parsed.success).toBe(false)
  })

  it("forbids whitespace-only reason at the schema layer", async () => {
    const { unmarkInstallmentPaidSchema } = await import("@/domains/payments/schemas/installment")
    const parsed = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "inst-1",
      reason: "   ",
    })
    expect(parsed.success).toBe(false)
  })
})

