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
  function setupMock(opts: {
    submissions: unknown[]
    activePlanSubmissionIds: string[]
  }) {
    const submissionRec = createRecorder()
    submissionRec.chain.select = (proj: string) => {
      submissionRec.calls.push({ method: "select", val: proj })
      return submissionRec.chain
    }
    attachTerminal(submissionRec.chain, () => ({
      data: opts.submissions,
      error: null,
    }))

    const planRec = createRecorder()
    planRec.chain.select = (proj: string) => {
      planRec.calls.push({ method: "select", val: proj })
      return planRec.chain
    }
    attachTerminal(planRec.chain, () => ({
      data: opts.activePlanSubmissionIds.map((id) => ({ submission_id: id })),
      error: null,
    }))

    const fromCalls: string[] = []
    const fromFn = vi.fn((table: string) => {
      fromCalls.push(table)
      if (table === "trip_submissions") return submissionRec.chain
      if (table === "payment_plans") return planRec.chain
      return {}
    })
    createClientMock.mockResolvedValue({ from: fromFn })
    return { fromCalls, submissionRec, planRec }
  }

  it("queries won submissions scoped by agency via trip_groups!inner join", async () => {
    const { submissionRec } = setupMock({ submissions: [], activePlanSubmissionIds: [] })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    const selectArg = submissionRec.calls.find((c) => c.method === "select")?.val as
      | string
      | undefined
    expect(selectArg).toMatch(/trip_groups!inner/)
    expect(eqCalls(submissionRec.calls)).toContainEqual(["status", "won"])
    expect(eqCalls(submissionRec.calls)).toContainEqual([
      "trip_groups.agency_id",
      AGENCY_ID,
    ])
  })

  it("fetches active payment plans (archived_at is null) scoped by agency to exclude", async () => {
    const { fromCalls, planRec } = setupMock({
      submissions: [],
      activePlanSubmissionIds: [],
    })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(fromCalls).toContain("payment_plans")
    expect(eqCalls(planRec.calls)).toContainEqual(["agency_id", AGENCY_ID])
    expect(isCalls(planRec.calls)).toContainEqual(["archived_at", null])
  })

  it("caps the won-submissions query at the default limit (50)", async () => {
    const { submissionRec } = setupMock({
      submissions: [],
      activePlanSubmissionIds: [],
    })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    const limitCall = submissionRec.calls.find((c) => c.method === "limit")
    expect(limitCall).toBeDefined()
    expect(limitCall?.val).toBe(50)
  })

  it("honors a custom limit when provided", async () => {
    const { submissionRec } = setupMock({
      submissions: [],
      activePlanSubmissionIds: [],
    })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID, { limit: 10 })
    const limitCall = submissionRec.calls.find((c) => c.method === "limit")
    expect(limitCall?.val).toBe(10)
  })

  it("issues both queries in parallel (Promise.all)", async () => {
    // Track in-flight counts: each query increments on entry and
    // decrements on exit; if they ran sequentially the second
    // observer would never see the first while it was pending.
    let inFlight = 0
    let maxInFlight = 0
    const wrap = (chain: Record<string, unknown>) => {
      const originalThen = chain.then as
        | ((resolve: (v: unknown) => void) => unknown)
        | undefined
      chain.then = (resolve: (v: unknown) => void) => {
        inFlight++
        if (inFlight > maxInFlight) maxInFlight = inFlight
        return Promise.resolve()
          .then(() => {
            if (originalThen) return originalThen.call(chain, resolve)
            resolve(undefined)
            return undefined
          })
          .finally(() => {
            inFlight--
          })
      }
      return chain
    }
    const { submissionRec, planRec } = setupMock({
      submissions: [],
      activePlanSubmissionIds: [],
    })
    wrap(submissionRec.chain)
    wrap(planRec.chain)
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(maxInFlight).toBe(2)
  })

  it("returns only won submissions that have no active plan", async () => {
    setupMock({
      submissions: [
        {
          id: "won-1",
          trip_group_id: "tg-1",
          traveler_id: "tv-1",
          status: "won",
          submitted_at: "2026-07-01",
          travelers: { id: "tv-1", full_name: "A", email: "a@x.com", phone: "" },
          trip_groups: { id: "tg-1", name: "T", agency_id: AGENCY_ID },
        },
        {
          id: "won-2",
          trip_group_id: "tg-1",
          traveler_id: "tv-2",
          status: "won",
          submitted_at: "2026-07-02",
          travelers: { id: "tv-2", full_name: "B", email: "b@x.com", phone: "" },
          trip_groups: { id: "tg-1", name: "T", agency_id: AGENCY_ID },
        },
      ],
      activePlanSubmissionIds: ["won-2"],
    })
    const result = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(result.map((r) => r.id)).toEqual(["won-1"])
  })

  it("returns all won submissions when none have active plans", async () => {
    setupMock({
      submissions: [
        {
          id: "won-1",
          trip_group_id: "tg-1",
          traveler_id: "tv-1",
          status: "won",
          submitted_at: "2026-07-01",
          travelers: { id: "tv-1", full_name: "A", email: "a@x.com", phone: "" },
          trip_groups: { id: "tg-1", name: "T", agency_id: AGENCY_ID },
        },
      ],
      activePlanSubmissionIds: [],
    })
    const result = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(result.map((r) => r.id)).toEqual(["won-1"])
  })

  it("returns an empty array when every won submission has an active plan", async () => {
    setupMock({
      submissions: [
        {
          id: "won-1",
          trip_group_id: "tg-1",
          traveler_id: "tv-1",
          status: "won",
          submitted_at: "2026-07-01",
          travelers: { id: "tv-1", full_name: "A", email: "a@x.com", phone: "" },
          trip_groups: { id: "tg-1", name: "T", agency_id: AGENCY_ID },
        },
      ],
      activePlanSubmissionIds: ["won-1"],
    })
    const result = await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    expect(result).toEqual([])
  })

  it("returns the traveler + trip_group payload untouched for matches", async () => {
    setupMock({
      submissions: [
        {
          id: "won-1",
          trip_group_id: "tg-1",
          traveler_id: "tv-1",
          status: "won",
          submitted_at: "2026-07-01",
          travelers: { id: "tv-1", full_name: "Ana", email: "a@x.com", phone: "11" },
          trip_groups: { id: "tg-1", name: "Trip", agency_id: AGENCY_ID },
        },
      ],
      activePlanSubmissionIds: [],
    })
    const [row] = (await selectWonSubmissionsWithoutActivePlan(
      AGENCY_ID
    )) as WonSubmissionWithoutPlan[]
    expect(row.travelers.full_name).toBe("Ana")
    expect(row.trip_groups.name).toBe("Trip")
  })

  it("unwraps array-shaped travelers and trip_groups to the singular shape (PostgREST boundary)", async () => {
    // PostgREST returns every embedded resource as an array, even for
    // one-to-one joins. The repository must unwrap them so the
    // caller's downstream code can read `travelers.full_name` instead
    // of `travelers[0].full_name`.
    setupMock({
      submissions: [
        {
          id: "won-1",
          trip_group_id: "tg-1",
          traveler_id: "tv-1",
          status: "won",
          submitted_at: "2026-07-01",
          travelers: [{ id: "tv-1", full_name: "Ana", email: "a@x.com", phone: "11" }],
          trip_groups: [{ id: "tg-1", name: "Trip", agency_id: AGENCY_ID }],
        },
      ],
      activePlanSubmissionIds: [],
    })
    const [row] = (await selectWonSubmissionsWithoutActivePlan(
      AGENCY_ID
    )) as WonSubmissionWithoutPlan[]
    expect(row.travelers).not.toBeInstanceOf(Array)
    expect(row.trip_groups).not.toBeInstanceOf(Array)
    expect(row.travelers.full_name).toBe("Ana")
    expect(row.trip_groups.name).toBe("Trip")
  })

  it("only selects the traveler + trip_group columns the panel renders (PII over-fetch guard)", async () => {
    const { submissionRec } = setupMock({ submissions: [], activePlanSubmissionIds: [] })
    await selectWonSubmissionsWithoutActivePlan(AGENCY_ID)
    const selectArg = submissionRec.calls.find((c) => c.method === "select")?.val as
      | string
      | undefined
    // travelers must drop email/phone
    expect(selectArg).toMatch(/travelers\(id, full_name\)/)
    expect(selectArg).not.toMatch(/email/)
    expect(selectArg).not.toMatch(/phone/)
    // trip_groups must drop id and agency_id (agency scoping lives on the outer eq)
    expect(selectArg).toMatch(/trip_groups!inner\(name\)/)
    expect(selectArg).not.toMatch(/trip_groups!\([^)]*agency_id/)
  })

  it("propagates errors from the submissions query", async () => {
    const submissionRec = createRecorder()
    attachTerminal(submissionRec.chain, () => ({
      data: null,
      error: { message: "submissions boom" },
    }))
    const fromFn = vi.fn((table: string) =>
      table === "trip_submissions" ? submissionRec.chain : createRecorder().chain
    )
    createClientMock.mockResolvedValue({ from: fromFn })

    await expect(selectWonSubmissionsWithoutActivePlan(AGENCY_ID)).rejects.toEqual({
      message: "submissions boom",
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
