import { describe, it, expect, vi, beforeEach } from "vitest"
import { PaymentNotFoundError } from "@/domains/payments/errors"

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
  single: ReturnType<typeof vi.fn>
  eqCalls: Array<[string, unknown]>
  isCalls: Array<[string, unknown]>
  orderCalls: Array<[string, { ascending: boolean }]>
  gteCalls: Array<[string, unknown]>
  lteCalls: Array<[string, unknown]>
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
  chain.single = vi.fn().mockResolvedValue(terminateResult)
  chain.select = vi.fn().mockReturnValue(chain)
  chain.then = (resolve) => Promise.resolve(terminateResult).then(resolve)
  const result = chain as ThenableChain
  result.eqCalls = eqCalls
  result.isCalls = isCalls
  result.orderCalls = orderCalls
  result.gteCalls = gteCalls
  result.lteCalls = lteCalls
  return result
}

import { selectInstallmentsForAgency, updateInstallmentAsPaid } from "../payment-installments"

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
})

describe("updateInstallmentAsPaid", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  function setupReadUpdateMock(opts: {
    readResult: { data: unknown; error: unknown }
    updateResult: { data?: unknown; error: unknown }
  }) {
    const eqCalls: Array<[string, unknown]> = []
    const fromFn = vi.fn((table: string) => {
      if (table === "payment_installments") {
        const selectChain = {
          eq: vi.fn().mockImplementation((col: string, val: unknown) => {
            eqCalls.push([col, val])
            return {
              eq: vi.fn().mockImplementation((col: string, val: unknown) => {
                eqCalls.push([col, val])
                return { single: () => Promise.resolve(opts.readResult) }
              }),
            }
          }),
        }
        const updateChain = {
          // The update is constrained by a single .eq("id", ...) — the
          // agency gate is the read above, so the update does not repeat
          // the embedded agency filter.
          eq: vi.fn().mockImplementation((col: string, val: unknown) => {
            eqCalls.push([col, val])
            return Promise.resolve(opts.updateResult)
          }),
        }
        return { select: () => selectChain, update: () => updateChain }
      }
      return {}
    })
    createClientMock.mockResolvedValue({ from: fromFn })
    return { fromFn, eqCalls }
  }

  it("gates agency ownership on the read and updates by id only", async () => {
    // PostgREST supports embedded filters (payment_plans.agency_id) on a
    // SELECT, so the read is the authoritative agency gate. Applying the
    // same embedded filter on an UPDATE is unreliable for mutations, so
    // the update must trust the installment id that was already read +
    // verified (RLS is the backstop). Assert the agency filter appears
    // exactly once (read) and the update is constrained by id.
    const { eqCalls } = setupReadUpdateMock({
      readResult: { data: { amount_cents: 50000 }, error: null },
      updateResult: { error: null },
    })

    await updateInstallmentAsPaid({
      installmentId: "inst-1",
      agencyId: AGENCY_ID,
      paidAt: "2026-06-15T12:00:00.000Z",
      paidMethod: "pix",
      receiptUrl: null,
      notes: null,
    })

    const agencyCalls = eqCalls.filter(([col]) => col === "payment_plans.agency_id")
    expect(agencyCalls).toHaveLength(1)
    expect(agencyCalls[0]?.[1]).toBe(AGENCY_ID)
    const idCalls = eqCalls.filter(([col]) => col === "id")
    expect(idCalls.length).toBeGreaterThanOrEqual(2)
  })

  it("returns void (no traveler_id leaking into the call site)", async () => {
    // After the YAGNI removal of invalidateTravelerAffectedTags, no
    // caller reads the return value. The function no longer queries
    // the (non-existent) payment_installments.traveler_id column,
    // which would have crashed at runtime with 42703.
    setupReadUpdateMock({
      readResult: { data: { amount_cents: 50000 }, error: null },
      updateResult: { error: null },
    })

    const out = await updateInstallmentAsPaid({
      installmentId: "inst-1",
      agencyId: AGENCY_ID,
      paidAt: "2026-06-15T12:00:00.000Z",
      paidMethod: "pix",
      receiptUrl: null,
      notes: null,
    })
    expect(out).toBeUndefined()
  })

  it("does not select traveler_id from payment_installments (the column does not exist)", async () => {
    // Regression for the latent runtime bug. The previous code shipped
    // `.select("amount_cents, traveler_id, payment_plans!inner(agency_id)")`
    // against payment_installments, but the Supabase Row schema has no
    // traveler_id column on that table. PostgREST would reject this at
    // runtime with 42703. Assert the select projection does NOT include
    // traveler_id at the top level.
    const calls: string[] = []
    const fromFn = vi.fn((table: string) => {
      if (table === "payment_installments") {
        const selectChain = {
          select: (proj: string) => {
            calls.push(proj)
            return {
              eq: () => ({
                eq: () => ({
                  single: () =>
                    Promise.resolve({ data: { amount_cents: 1000 }, error: null }),
                }),
              }),
            }
          },
          update: () => ({
            eq: () => ({
              eq: () => Promise.resolve({ error: null }),
            }),
          }),
        }
        return selectChain
      }
      return {}
    })
    createClientMock.mockResolvedValue({ from: fromFn })

    await updateInstallmentAsPaid({
      installmentId: "inst-1",
      agencyId: AGENCY_ID,
      paidAt: "2026-06-15T12:00:00.000Z",
      paidMethod: "pix",
      receiptUrl: null,
      notes: null,
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]).toBeDefined()
    expect(calls[0]).not.toMatch(/\btraveler_id\b/)
  })

  it("never applies .eq('traveler_id', ...) anywhere in the read or update chain", async () => {
    // Regression for the same latent bug as the select-projection
    // assertion above, but covering the eq chain (the read path AND
    // the update path). payment_installments has no traveler_id
    // column at all, so any `.eq('traveler_id', ...)` would crash
    // with 42703 at runtime.
    const eqCalls: Array<[string, unknown]> = []
    const fromFn = vi.fn((table: string) => {
      if (table === "payment_installments") {
        const chain = {
          select: () => ({
            eq: (col: string, val: unknown) => {
              eqCalls.push([col, val])
              return {
                eq: (col2: string, val2: unknown) => {
                  eqCalls.push([col2, val2])
                  return {
                    single: () =>
                      Promise.resolve({ data: { amount_cents: 50000 }, error: null }),
                  }
                },
              }
            },
          }),
          update: () => ({
            eq: (col: string, val: unknown) => {
              eqCalls.push([col, val])
              return {
                eq: (col2: string, val2: unknown) => {
                  eqCalls.push([col2, val2])
                  return Promise.resolve({ error: null })
                },
              }
            },
          }),
        }
        return chain
      }
      return {}
    })
    createClientMock.mockResolvedValue({ from: fromFn })

    await updateInstallmentAsPaid({
      installmentId: "inst-1",
      agencyId: AGENCY_ID,
      paidAt: "2026-06-15T12:00:00.000Z",
      paidMethod: "pix",
      receiptUrl: null,
      notes: null,
    })

    expect(eqCalls.find(([col]) => col === "traveler_id")).toBeUndefined()
    // sanity: the agency filter IS applied (so the eq filter works in
    // general — guards against an over-broad mock).
    expect(eqCalls.some(([col]) => col === "payment_plans.agency_id")).toBe(true)
  })

  it("throws PaymentNotFoundError when the installment row is missing (no amount)", async () => {
    setupReadUpdateMock({
      readResult: { data: null, error: null },
      updateResult: { error: null },
    })

    await expect(
      updateInstallmentAsPaid({
        installmentId: "missing-inst",
        agencyId: AGENCY_ID,
        paidAt: "2026-06-15T12:00:00.000Z",
        paidMethod: "pix",
        receiptUrl: null,
        notes: null,
      })
    ).rejects.toBeInstanceOf(PaymentNotFoundError)
  })

  it("treats cross-agency installment as not found (404 path)", async () => {
    // The agency filter on the read returns no rows → amount is null → 404.
    setupReadUpdateMock({
      readResult: { data: null, error: null },
      updateResult: { error: null },
    })

    await expect(
      updateInstallmentAsPaid({
        installmentId: "inst-from-other-agency",
        agencyId: AGENCY_ID,
        paidAt: "2026-06-15T12:00:00.000Z",
        paidMethod: "pix",
        receiptUrl: null,
        notes: null,
      })
    ).rejects.toBeInstanceOf(PaymentNotFoundError)
  })

  it("propagates read errors (does not swallow them)", async () => {
    setupReadUpdateMock({
      readResult: { data: null, error: { message: "permission denied" } },
      updateResult: { error: null },
    })

    await expect(
      updateInstallmentAsPaid({
        installmentId: "inst-1",
        agencyId: AGENCY_ID,
        paidAt: "2026-06-15T12:00:00.000Z",
        paidMethod: "pix",
        receiptUrl: null,
        notes: null,
      })
    ).rejects.toEqual({ message: "permission denied" })
  })

  it("propagates update errors", async () => {
    setupReadUpdateMock({
      readResult: { data: { amount_cents: 50000 }, error: null },
      updateResult: { error: { message: "RLS denied" } },
    })

    await expect(
      updateInstallmentAsPaid({
        installmentId: "inst-1",
        agencyId: AGENCY_ID,
        paidAt: "2026-06-15T12:00:00.000Z",
        paidMethod: "pix",
        receiptUrl: null,
        notes: null,
      })
    ).rejects.toEqual({ message: "RLS denied" })
  })
})
