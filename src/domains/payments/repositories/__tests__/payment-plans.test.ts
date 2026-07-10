import { describe, it, expect, vi } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  selectWonSubmissionsWithoutActivePlan,
  selectPaymentPlanBundleForSubmission,
  selectSubmissionIdsWithActivePlan,
  archiveActivePaymentPlanForSubmission,
  type WonSubmissionWithoutPlan,
  type PaymentPlanBundle,
} from "../payment-plans"

const AGENCY_ID = "agency-1"
const SUBMISSION_ID = "sub-1"

/**
 * Chain recorder shared by every "select"/"update" mock. Chainable eq/is/order
 * return the same chain; the terminal (await or .maybeSingle/.single) resolves
 * the supplied result. Each method call is pushed onto `calls`.
 */
function createRecorder() {
  const calls: Array<{ method: string; col?: string; val?: unknown; body?: unknown }> = []
  const chain: Record<string, unknown> = {}
  // Default `select` that returns the chain; individual setups override
  // it when they need to assert the projection string.
  chain.select = () => chain
  for (const m of ["eq", "is", "order", "in", "gte", "lte"]) {
    chain[m] = (col: string, val: unknown) => {
      calls.push({ method: m, col, val })
      return chain
    }
  }
  // PostgREST `.not(col, op, val)` — used to exclude active-plan submission ids
  // before LIMIT so older unplanned won leads still surface.
  chain.not = (col: string, op: string, val: unknown) => {
    calls.push({ method: "not", col, val: { op, val } })
    return chain
  }
  // `limit()` takes a single number; record it as `{ method: "limit", val: n }`.
  chain.limit = (n: number) => {
    calls.push({ method: "limit", val: n })
    return chain
  }
  return { chain, calls }
}

function attachTerminal(
  chain: Record<string, unknown>,
  getResult: () => { data?: unknown; error: unknown }
) {
  chain.maybeSingle = () => Promise.resolve(getResult())
  chain.single = () => Promise.resolve(getResult())
  chain.then = (resolve: (v: unknown) => void) =>
    Promise.resolve(getResult()).then(resolve)
}

function eqCalls(calls: ReturnType<typeof createRecorder>["calls"]) {
  return calls
    .filter((c) => c.method === "eq")
    .map((c) => [c.col, c.val] as [string, unknown])
}
function isCalls(calls: ReturnType<typeof createRecorder>["calls"]) {
  return calls
    .filter((c) => c.method === "is")
    .map((c) => [c.col, c.val] as [string, unknown])
}

describe("selectWonSubmissionsWithoutActivePlan", () => {
  /**
   * Server-side anti-join RPC. No client-built `.not("id","in",…)` and no
   * multi-table `.from` chain — Postgres applies NOT EXISTS before LIMIT.
   */
  function setupRpcMock(opts: { rows?: unknown[]; error?: unknown }) {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = []
    const fromFn = vi.fn()
    const rpc = vi.fn((name: string, args: Record<string, unknown>) => {
      calls.push({ name, args })
      return Promise.resolve({
        data: opts.error ? null : (opts.rows ?? []),
        error: opts.error ?? null,
      })
    })
    createClientMock.mockResolvedValue({ rpc, from: fromFn })
    return { rpc, calls, fromFn }
  }

  const flatRow = (overrides: Record<string, unknown> = {}) => ({
    id: "won-1",
    trip_group_id: "tg-1",
    traveler_id: "tv-1",
    status: "won",
    submitted_at: "2026-07-01T00:00:00.000Z",
    traveler_full_name: "Ana",
    trip_group_name: "Trip",
    ...overrides,
  })

  it("calls list_won_submissions_without_active_plan with agency and default limit 50", async () => {
    const { calls } = setupRpcMock({ rows: [] })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.name).toBe("list_won_submissions_without_active_plan")
    expect(calls[0]?.args).toEqual({
      p_agency_id: AGENCY_ID,
      p_limit: 50,
    })
  })

  it("honors a custom limit when provided", async () => {
    const { calls } = setupRpcMock({ rows: [] })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID, { limit: 10 })
    expect(calls[0]?.args).toEqual({
      p_agency_id: AGENCY_ID,
      p_limit: 10,
    })
  })

  it("does not query trip_submissions/payment_plans via .from or build .not id IN list", async () => {
    const { fromFn, rpc } = setupRpcMock({ rows: [flatRow()] })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(fromFn).not.toHaveBeenCalled()
    expect(rpc).toHaveBeenCalledTimes(1)
    // No client-side PostgREST anti-join URL construction.
    const rpcArgs = JSON.stringify(rpc.mock.calls)
    expect(rpcArgs).not.toMatch(/\.not/)
    expect(rpcArgs).not.toMatch(/"in"/)
  })

  it("L1: returns older unplanned won when RPC anti-join surfaces it (no client IN list)", async () => {
    // Newest 50 won have active plans; server NOT EXISTS + LIMIT returns the
    // older unplanned row. Client must not assemble active-id exclusion lists.
    const olderUnplanned = flatRow({
      id: "sub-old",
      traveler_id: "tv-old",
      submitted_at: "2025-01-01T00:00:00.000Z",
      traveler_full_name: "Old Lead",
      trip_group_name: "Trip",
    })
    const { fromFn, rpc } = setupRpcMock({ rows: [olderUnplanned] })
    const result = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(result.map((r) => r.id)).toEqual(["sub-old"])
    expect(fromFn).not.toHaveBeenCalled()
    expect(rpc).toHaveBeenCalledWith(
      "list_won_submissions_without_active_plan",
      { p_agency_id: AGENCY_ID, p_limit: 50 },
    )
  })

  it("maps flat RPC columns to WonSubmissionWithoutPlan nested shape", async () => {
    setupRpcMock({ rows: [flatRow()] })
    const [row] = (await selectWonSubmissionsWithoutActivePlan(
      AGENCY_ID,
    )) as WonSubmissionWithoutPlan[]
    expect(row).toEqual({
      id: "won-1",
      trip_group_id: "tg-1",
      traveler_id: "tv-1",
      status: "won",
      submitted_at: "2026-07-01T00:00:00.000Z",
      travelers: { id: "tv-1", full_name: "Ana" },
      trip_groups: { name: "Trip" },
    })
  })

  it("returns all rows the RPC yields (server already filtered)", async () => {
    setupRpcMock({
      rows: [
        flatRow({ id: "won-1", traveler_full_name: "A", trip_group_name: "T" }),
        flatRow({
          id: "won-2",
          traveler_id: "tv-2",
          traveler_full_name: "B",
          trip_group_name: "T2",
        }),
      ],
    })
    const result = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(result.map((r) => r.id)).toEqual(["won-1", "won-2"])
  })

  it("returns an empty array when the RPC yields no rows", async () => {
    setupRpcMock({ rows: [] })
    const result = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(result).toEqual([])
  })

  it("coalesces null traveler/trip names to empty strings", async () => {
    setupRpcMock({
      rows: [
        flatRow({
          traveler_full_name: null,
          trip_group_name: null,
        }),
      ],
    })
    const [row] = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(row.travelers.full_name).toBe("")
    expect(row.trip_groups.name).toBe("")
  })

  it("propagates RPC errors", async () => {
    setupRpcMock({ error: { message: "rpc boom" } })
    await expect(selectWonSubmissionsWithoutActivePlan(AGENCY_ID)).rejects.toEqual({
      message: "rpc boom",
    })
  })
})

describe("selectPaymentPlanBundleForSubmission", () => {
  function setupBundleMock(data: unknown) {
    const rec = createRecorder()
    const selectProj: string[] = []
    rec.chain.select = (proj: string) => {
      selectProj.push(proj)
      return rec.chain
    }
    attachTerminal(rec.chain, () => ({ data, error: null }))
    const fromFn = vi.fn(() => rec.chain)
    createClientMock.mockResolvedValue({ from: fromFn })
    return { rec, selectProj, fromFn }
  }

  it("queries payment_plans for the submission scoped by agency with embedded installments", async () => {
    const { selectProj, rec } = setupBundleMock([])
    await selectPaymentPlanBundleForSubmission(SUBMISSION_ID, AGENCY_ID)
    expect(selectProj[0]).toMatch(/payment_installments/)
    expect(eqCalls(rec.calls)).toContainEqual(["submission_id", SUBMISSION_ID])
    expect(eqCalls(rec.calls)).toContainEqual(["agency_id", AGENCY_ID])
  })

  it("returns the active plan (archived_at null) and archived plans separately", async () => {
    const active = {
      id: "plan-1",
      submission_id: SUBMISSION_ID,
      archived_at: null,
      payment_installments: [],
    }
    const archived = {
      id: "plan-0",
      submission_id: SUBMISSION_ID,
      archived_at: "2026-06-01T00:00:00.000Z",
      payment_installments: [],
    }
    setupBundleMock([archived, active])
    const bundle = (await selectPaymentPlanBundleForSubmission(
      SUBMISSION_ID,
      AGENCY_ID
    )) as PaymentPlanBundle
    expect(bundle.activePlan?.id).toBe("plan-1")
    expect(bundle.archivedPlans.map((p) => p.id)).toEqual(["plan-0"])
  })

  it("returns activePlan null and empty archivedPlans when no rows", async () => {
    setupBundleMock([])
    const bundle = (await selectPaymentPlanBundleForSubmission(
      SUBMISSION_ID,
      AGENCY_ID
    )) as PaymentPlanBundle
    expect(bundle.activePlan).toBeNull()
    expect(bundle.archivedPlans).toEqual([])
  })

  it("keeps installments attached to their plan", async () => {
    setupBundleMock([
      {
        id: "plan-1",
        submission_id: SUBMISSION_ID,
        archived_at: null,
        payment_installments: [
          { id: "i1", position: 1, due_date: "2026-07-01", amount_cents: 100, status: "pending", paid_at: null, paid_amount_cents: null, paid_method: null },
        ],
      },
    ])
    const bundle = (await selectPaymentPlanBundleForSubmission(
      SUBMISSION_ID,
      AGENCY_ID
    )) as PaymentPlanBundle
    expect(bundle.activePlan?.payment_installments).toHaveLength(1)
    expect(bundle.activePlan?.payment_installments[0]?.amount_cents).toBe(100)
  })

  it("preserves the array shape of payment_installments (embedded one-to-many)", async () => {
    // `payment_installments` is a one-to-many embedded relation, so
    // PostgREST returns it as an array literal — the same shape the
    // `PaymentPlanWithInstallments` type already advertises. This
    // regression pins the contract so a future change to the
    // projection doesn't silently narrow it to a singular row.
    setupBundleMock([
      {
        id: "plan-1",
        submission_id: SUBMISSION_ID,
        archived_at: null,
        payment_installments: [
          { id: "i1", position: 1, due_date: "2026-07-01", amount_cents: 100, status: "pending", paid_at: null, paid_amount_cents: null, paid_method: null },
          { id: "i2", position: 2, due_date: "2026-08-01", amount_cents: 100, status: "pending", paid_at: null, paid_amount_cents: null, paid_method: null },
        ],
      },
    ])
    const bundle = (await selectPaymentPlanBundleForSubmission(
      SUBMISSION_ID,
      AGENCY_ID
    )) as PaymentPlanBundle
    expect(Array.isArray(bundle.activePlan?.payment_installments)).toBe(true)
    expect(bundle.activePlan?.payment_installments).toHaveLength(2)
  })

  it("propagates query errors", async () => {
    const rec = createRecorder()
    attachTerminal(rec.chain, () => ({ data: null, error: { message: "boom" } }))
    createClientMock.mockResolvedValue({ from: vi.fn(() => rec.chain) })

    await expect(
      selectPaymentPlanBundleForSubmission(SUBMISSION_ID, AGENCY_ID)
    ).rejects.toEqual({ message: "boom" })
  })
})

describe("archiveActivePaymentPlanForSubmission", () => {
  /**
   * Archive now runs in a single PL/pgSQL RPC, so the chain is
   * `.rpc(name, args)` only. The mock returns a `from`-shaped client
   * for the other suites, so we add a top-level `rpc` shim when needed.
   */
  function setupRpcMock(opts: {
    rpcError?: unknown
    rpcData?: unknown
  }) {
    const calls: Array<{ name: string; args: Record<string, unknown> }> = []
    const rpc = vi.fn((name: string, args: Record<string, unknown>) => {
      calls.push({ name, args })
      return Promise.resolve({ data: opts.rpcData ?? null, error: opts.rpcError ?? null })
    })
    createClientMock.mockResolvedValue({ rpc })
    return { rpc, calls }
  }

  it("calls the single atomic RPC with submission_id and agency_id only (no user_id)", async () => {
    const { calls } = setupRpcMock({ rpcData: "plan-1" })
    await archiveActivePaymentPlanForSubmission({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.name).toBe("archive_active_payment_plan_for_submission")
    expect(calls[0]?.args).toEqual({
      p_submission_id: SUBMISSION_ID,
      p_agency_id: AGENCY_ID,
    })
    expect(calls[0]?.args).not.toHaveProperty("p_user_id")
  })

  it("does not query payment_plans or payment_installments directly", async () => {
    const fromFn = vi.fn(() => ({ select: vi.fn(), update: vi.fn() }))
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    createClientMock.mockResolvedValue({ from: fromFn, rpc })
    await archiveActivePaymentPlanForSubmission({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
    })
    expect(fromFn).not.toHaveBeenCalled()
  })

  it("returns normally when the RPC reports no active plan (NULL data, no error)", async () => {
    setupRpcMock({ rpcData: null })
    await expect(
      archiveActivePaymentPlanForSubmission({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
      }),
    ).resolves.toBeUndefined()
  })

  it("returns normally on the happy path (RPC returns the archived planId)", async () => {
    setupRpcMock({ rpcData: "plan-1" })
    await expect(
      archiveActivePaymentPlanForSubmission({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
      }),
    ).resolves.toBeUndefined()
  })

  it("propagates RPC errors", async () => {
    setupRpcMock({ rpcError: { message: "rpc denied" } })
    await expect(
      archiveActivePaymentPlanForSubmission({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
      }),
    ).rejects.toEqual({ message: "rpc denied" })
  })
})

describe("selectSubmissionIdsWithActivePlan", () => {
  it("returns an empty Set without hitting Supabase when the input is empty", async () => {
    const fromFn = vi.fn()
    createClientMock.mockResolvedValue({ from: fromFn })
    await expect(
      selectSubmissionIdsWithActivePlan([], AGENCY_ID)
    ).resolves.toEqual(new Set<string>())
    expect(fromFn).not.toHaveBeenCalled()
  })

  it("throws when more than 1000 submission ids are passed (mirrors selectBulkSubmissionRows cap)", async () => {
    const fromFn = vi.fn()
    createClientMock.mockResolvedValue({ from: fromFn })
    const ids = Array.from({ length: 1001 }, (_, i) => `sub-${i}`)
    await expect(
      selectSubmissionIdsWithActivePlan(ids, AGENCY_ID)
    ).rejects.toThrow(/max 1000/)
    expect(fromFn).not.toHaveBeenCalled()
  })

  it("queries payment_plans scoped by agency when under the cap", async () => {
    const rec = createRecorder()
    rec.chain.select = (proj: string) => {
      rec.calls.push({ method: "select", val: proj })
      return rec.chain
    }
    attachTerminal(rec.chain, () => ({
      data: [{ submission_id: "sub-1" }, { submission_id: "sub-2" }],
      error: null,
    }))
    const fromFn = vi.fn(() => rec.chain)
    createClientMock.mockResolvedValue({ from: fromFn })

    const result = await selectSubmissionIdsWithActivePlan(
      ["sub-1", "sub-2"],
      AGENCY_ID
    )
    expect(result).toEqual(new Set(["sub-1", "sub-2"]))
    expect(fromFn).toHaveBeenCalledWith("payment_plans")
    expect(eqCalls(rec.calls)).toContainEqual(["agency_id", AGENCY_ID])
    expect(isCalls(rec.calls)).toContainEqual(["archived_at", null])
  })
})
