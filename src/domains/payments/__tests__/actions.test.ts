import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const requireAgencyContextMock = vi.fn()
const revalidatePathMock = vi.fn()
const invalidateCustomerAffectedPathsMock = vi.fn()
const archiveActivePaymentPlanMock = vi.fn()
const createPaymentPlanForSubmissionMock = vi.fn()
const selectSubmissionContextMock = vi.fn()
const unmarkInstallmentAsPaidMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: (...args: unknown[]) => createClientMock(...args),
}))
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual =
    await vi.importActual<typeof import("@/domains/_shared/current-agency")>(
      "@/domains/_shared/current-agency",
    )
  return {
    ...actual,
    requireAgencyContext: (...args: unknown[]) =>
      requireAgencyContextMock(...args),
  }
})
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))
vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  archiveActivePaymentPlanForSubmission: (...args: unknown[]) =>
    archiveActivePaymentPlanMock(...args),
  createPaymentPlanForSubmission: (...args: unknown[]) =>
    createPaymentPlanForSubmissionMock(...args),
}))
vi.mock("@/domains/payments/repositories/payment-installments", async () => {
  const actual = await vi.importActual<
    typeof import("@/domains/payments/repositories/payment-installments")
  >("@/domains/payments/repositories/payment-installments")
  return {
    ...actual,
    unmarkInstallmentAsPaid: (...args: unknown[]) =>
      unmarkInstallmentAsPaidMock(...args),
  }
})
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionContext: (...args: unknown[]) =>
    selectSubmissionContextMock(...args),
}))

import { UnauthenticatedError } from "@/domains/_shared/current-agency"
import {
  unmarkInstallmentAsPaidAction,
  payInstallment,
  archiveActivePaymentPlanForSubmissionAction,
  createPaymentPlanForSubmissionAction,
} from "@/domains/payments/actions"

const INSTALLMENT_ID = "550e8400-e29b-41d4-a716-446655440000"
const AGENCY_ID = "ag-1"
const SUBMISSION_ID = "660e8400-e29b-41d4-a716-446655440000"

const STATIC_ERRORS = {
  unauthenticated: "Você precisa estar logado.",
  not_found: "Registro não encontrado.",
  invalid_input: "Dados inválidos.",
  forbidden: "Você não tem permissão para essa ação.",
  conflict:
    "Não foi possível registrar. A parcela pode já ter sido paga ou cancelada.",
  generic: "Não foi possível concluir a operação. Tente novamente.",
} as const

interface MockClient {
  from: ReturnType<typeof vi.fn>
  selectMock: ReturnType<typeof vi.fn>
  selectEqCalls: Array<[string, unknown]>
}

/**
 * Supabase mock for payInstallment's repository path:
 * - Read:  .select().eq().eq().is().single()
 * - Update: .update().eq().eq().select().maybeSingle()
 * - Re-read (zero-row update): .select().eq().eq().maybeSingle()
 */
function makeClient(opts: {
  amountCents?: number | null
  throwOnUpdateEq?: unknown
  updateData?: { id: string } | null
  /** Status returned by the post-update re-read (default canceled → conflict). */
  rereadStatus?: string
  rereadArchivedAt?: string | null
} = {}): MockClient {
  const {
    amountCents = 100_00,
    throwOnUpdateEq,
    updateData = { id: INSTALLMENT_ID },
    rereadStatus = "canceled",
    rereadArchivedAt = null,
  } = opts

  const selectEqCalls: Array<[string, unknown]> = []
  let selectCallCount = 0

  function makeFilterChain(terminal: {
    single: () => Promise<{ data: unknown; error: unknown }>
    maybeSingle: () => Promise<{ data: unknown; error: unknown }>
  }) {
    const filters = {
      eq: vi.fn(),
      is: vi.fn(),
      single: terminal.single,
      maybeSingle: terminal.maybeSingle,
    }
    filters.eq.mockImplementation((col: string, val: unknown) => {
      selectEqCalls.push([col, val])
      return filters
    })
    filters.is.mockImplementation(() => filters)
    return filters
  }

  const selectMock = vi.fn().mockImplementation(() => {
    selectCallCount += 1
    if (selectCallCount === 1) {
      const row =
        amountCents == null
          ? null
          : { amount_cents: amountCents, status: "pending" }
      return makeFilterChain({
        single: () => Promise.resolve({ data: row, error: null }),
        maybeSingle: () => Promise.resolve({ data: row, error: null }),
      })
    }
    // Re-read after zero-row update (idempotency / conflict discrimination).
    return makeFilterChain({
      single: () =>
        Promise.resolve({
          data: {
            status: rereadStatus,
            payment_plans: {
              agency_id: AGENCY_ID,
              archived_at: rereadArchivedAt,
            },
          },
          error: null,
        }),
      maybeSingle: () =>
        Promise.resolve({
          data: {
            status: rereadStatus,
            payment_plans: {
              agency_id: AGENCY_ID,
              archived_at: rereadArchivedAt,
            },
          },
          error: null,
        }),
    })
  })

  // Pay update: `.update().eq("id").eq("status","pending").select("id").maybeSingle()`
  const updateMaybeSingle = vi.fn().mockImplementation(() => {
    if (throwOnUpdateEq) throw throwOnUpdateEq
    return Promise.resolve({ data: updateData, error: null })
  })
  const updateSelect = vi.fn().mockReturnValue({ maybeSingle: updateMaybeSingle })
  const updateEq2 = vi.fn().mockReturnValue({ select: updateSelect })
  const updateEq1 = vi.fn().mockImplementation(() => {
    if (throwOnUpdateEq) throw throwOnUpdateEq
    return { eq: updateEq2 }
  })
  const updateMock = vi.fn().mockReturnValue({ eq: updateEq1 })

  const from = vi.fn().mockReturnValue({
    select: selectMock,
    update: updateMock,
  })
  return { from, selectMock, selectEqCalls }
}

describe("payInstallment action", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: AGENCY_ID,
      role: "owner",
    })
    createClientMock.mockImplementation(() => makeClient())
  })

  it("marks installment as paid and revalidates /receivables + delegates dashboard invalidation to the cache-tags helper", async () => {
    // /dashboard is no longer revalidated explicitly here — the cache-tags
    // helper covers it (revalidatePath("/dashboard", "layout")). payInstallment
    // keeps the explicit /receivables path because that's the receipt
    // detail screen the merchant just submitted from.
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.installmentId).toBe(INSTALLMENT_ID)
    }
    expect(revalidatePathMock).toHaveBeenCalledWith("/receivables")
    expect(revalidatePathMock).not.toHaveBeenCalledWith("/dashboard")
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({})
  })

  it("does not call any per-traveler cache invalidator (YAGNI removal)", async () => {
    // Regression for the YAGNI removal: invalidateTravelerAffectedTags
    // was deleted because no repository wraps a query in unstable_cache
    // with those tags (cookies() inside the cache scope is forbidden in
    // Next 16). payInstallment must invalidate the path layer only.
    const client = makeClient()
    createClientMock.mockImplementation(() => client)

    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(true)
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({})
    // Only ONE select call is issued on the happy path (the gated read);
    // no second lookup for traveler_id.
    expect(client.selectMock).toHaveBeenCalledTimes(1)
  })

  it("forwards agencyId to the repository for defense-in-depth", async () => {
    const client = makeClient()
    createClientMock.mockImplementationOnce(() => client)

    await payInstallment({ installmentId: INSTALLMENT_ID, paidMethod: "pix" })

    const agencyCall = client.selectEqCalls.find(
      (c) => c[0] === "payment_plans.agency_id"
    )
    expect(agencyCall).toBeDefined()
    expect(agencyCall?.[1]).toBe(AGENCY_ID)
  })

  it("returns invalid_input on bad uuid", async () => {
    const result = await payInstallment({
      installmentId: "not-a-uuid",
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Dados inválidos.")
  })

  it("returns forbidden when requireAgencyContext throws UnauthenticatedError (H5)", async () => {
    requireAgencyContextMock.mockRejectedValueOnce(new UnauthenticatedError())
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    // UnauthenticatedError falls through to the generic static message;
    // the raw "unauthenticated" string MUST NOT leak to the client.
    if (!result.ok) {
      expect(result.error).toBe(
        "Não foi possível concluir a operação. Tente novamente.",
      )
      expect(result.error).not.toMatch(/unauthenticated/i)
    }
  })

  it("returns not_found when installment does not exist (no row returned)", async () => {
    createClientMock.mockImplementationOnce(() => makeClient({ amountCents: null }))
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Registro não encontrado.")
  })

  it("returns not_found when installment belongs to another agency", async () => {
    // The agency filter on read returns no rows, so the repo throws not_found.
    createClientMock.mockImplementationOnce(() => makeClient({ amountCents: null }))
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Registro não encontrado.")
  })

  it("returns forbidden on PG 42501", async () => {
    createClientMock.mockImplementationOnce(() =>
      makeClient({
        throwOnUpdateEq: {
          code: "42501",
          message: "new row violates row-level security policy",
        },
      })
    )
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Você não tem permissão para essa ação.")
  })

  it("returns conflict when the installment is no longer pending", async () => {
    // Zero-row update + re-read status=canceled → PaymentConflictError.
    // (Already-paid re-read is idempotent success — see repository tests.)
    createClientMock.mockImplementationOnce(() =>
      makeClient({ updateData: null, rereadStatus: "canceled" })
    )
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.conflict)
    }
  })

  it("returns ok when re-read finds already paid (idempotent mark-as-paid)", async () => {
    createClientMock.mockImplementationOnce(() =>
      makeClient({ updateData: null, rereadStatus: "paid" })
    )
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.installmentId).toBe(INSTALLMENT_ID)
    }
  })

  it("returns generic error on unknown failure", async () => {
    createClientMock.mockImplementationOnce(() =>
      makeClient({ throwOnUpdateEq: new Error("totally unexpected") })
    )
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Não foi possível concluir a operação. Tente novamente."
      )
    }
  })
})

describe("archiveActivePaymentPlanForSubmissionAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: AGENCY_ID,
      role: "owner",
    })
    archiveActivePaymentPlanMock.mockResolvedValue(undefined)
    selectSubmissionContextMock.mockResolvedValue({
      traveler_id: "tv-1",
      trip_group_id: "tg-1",
      trip_groups: { agency_id: AGENCY_ID },
    })
  })

  it("calls archive repository with submission + agency (no user), then revalidates with the submission's trip context (CR5 M4)", async () => {
    const result = await archiveActivePaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
    })

    expect(result.ok).toBe(true)
    expect(archiveActivePaymentPlanMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
    })
    expect(archiveActivePaymentPlanMock.mock.calls[0]?.[0]).not.toHaveProperty("userId")
    expect(revalidatePathMock).toHaveBeenCalledWith("/receivables")
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: "tg-1",
    })
    expect(selectSubmissionContextMock).toHaveBeenCalledWith(SUBMISSION_ID)
  })

  it("falls back to the broad invalidation when selectSubmissionContext fails (best-effort)", async () => {
    selectSubmissionContextMock.mockRejectedValueOnce(new Error("db down"))
    const result = await archiveActivePaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
    })
    expect(result.ok).toBe(true)
    // The cache invalidator is best-effort — a failed context lookup
    // must NOT turn a successful archive into an error, and the
    // broad /dashboard + /travelers surfaces still need revalidation
    // so the next render sees the archive.
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({})
  })

  it("requires owner/admin (H5)", async () => {
    requireAgencyContextMock.mockRejectedValueOnce(
      new UnauthenticatedError(),
    )

    const result = await archiveActivePaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
    })

    expect(result.ok).toBe(false)
    // UnauthenticatedError falls through to the generic static message;
    // the raw "unauthenticated" string MUST NOT leak to the client.
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.generic)
      expect(result.error).not.toMatch(/unauthenticated/i)
    }
    expect(archiveActivePaymentPlanMock).not.toHaveBeenCalled()
  })
})

describe("createPaymentPlanForSubmissionAction", () => {
  // Explicit typing on `paymentMethod` keeps the literal union
  // (`PaymentMethod` = "pix" | "credit_card" | ...) so the test
  // payload matches the action's Zod schema at compile time. Without
  // the `as const` assertion, TypeScript widens `"pix"` to `string`
  // and the input object no longer satisfies
  // `PaymentPlanFormFieldsInput`.
  const validPlan: {
    depositCents: number
    installmentCount: number
    firstDueDate: string
    paymentMethod: "pix" | "credit_card" | "boleto" | "transfer" | "cash" | "other"
    notes: string
  } = {
    depositCents: 0,
    installmentCount: 3,
    firstDueDate: "2026-07-02",
    paymentMethod: "pix",
    notes: "Observação",
  }

  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: AGENCY_ID,
      role: "owner",
    })
    createPaymentPlanForSubmissionMock.mockResolvedValue({
      planId: "770e8400-e29b-41d4-a716-446655440000",
    })
    selectSubmissionContextMock.mockResolvedValue({
      traveler_id: "tv-1",
      trip_group_id: "tg-1",
      trip_groups: { agency_id: AGENCY_ID },
    })
  })

  it("calls the repository with submission + totalCents + plan fields, revalidates /receivables, and uses the submission's trip_id for the dashboard invalidation (M6 CR5)", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.planId).toBe(
        "770e8400-e29b-41d4-a716-446655440000",
      )
    }
    expect(createPaymentPlanForSubmissionMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      depositCents: 0,
      installmentCount: 3,
      firstDueDate: "2026-07-02",
      paymentMethod: "pix",
      notes: "Observação",
      agencyId: AGENCY_ID,
    })
    expect(revalidatePathMock).toHaveBeenCalledWith("/receivables")
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: "tg-1",
    })
    expect(selectSubmissionContextMock).toHaveBeenCalledWith(SUBMISSION_ID)
  })

  it("forwards null notes when the form payload omits notes", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: {
        ...validPlan,
        notes: undefined,
      },
    })

    expect(result.ok).toBe(true)
    const repoCall = createPaymentPlanForSubmissionMock.mock
      .calls[0]?.[0] as { notes?: string | null; agencyId?: string }
    expect(repoCall.notes).toBeUndefined()
  })

  it("forwards agencyId to the repository (BLOCKER 1: RPC agency parity check)", async () => {
    // BLOCKER 1: the create RPC now receives p_agency_id and asserts
    // it equals the submission's resolved agency (P0001 if not). The
    // action already computes agencyId via getCurrentAgencyId; the fix
    // is to forward it to the repository. Without this forwarding the
    // RPC would have no way to enforce cross-tenant parity and a
    // caller could forge a submission_id belonging to another
    // agency (the membership check inside the RPC is gated by the
    // caller-provided agency_id, so omitting it removes that gate).
    await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    const repoCall = createPaymentPlanForSubmissionMock.mock
      .calls[0]?.[0] as { agencyId?: string }
    expect(repoCall.agencyId).toBe(AGENCY_ID)
  })

  it("falls back to the broad invalidation when selectSubmissionContext fails (best-effort, mirrors archive pattern)", async () => {
    selectSubmissionContextMock.mockRejectedValueOnce(new Error("db down"))
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(true)
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({})
  })

  it("returns invalid_input on bad uuid submissionId", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: "not-a-uuid",
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.invalid_input)
    expect(createPaymentPlanForSubmissionMock).not.toHaveBeenCalled()
  })

  it("returns invalid_input on non-positive totalCents (closed value is required)", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 0,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.invalid_input)
    expect(createPaymentPlanForSubmissionMock).not.toHaveBeenCalled()
  })

  it("returns invalid_input when paymentPlan fails form validation (e.g. deposit > total)", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 100_000,
      paymentPlan: {
        ...validPlan,
        depositCents: 200_000,
      },
    })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.invalid_input)
    expect(createPaymentPlanForSubmissionMock).not.toHaveBeenCalled()
  })

  it("requires owner/admin (H5)", async () => {
    requireAgencyContextMock.mockRejectedValueOnce(
      new UnauthenticatedError(),
    )

    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    // UnauthenticatedError falls through to the generic static message;
    // the raw "unauthenticated" string MUST NOT leak to the client.
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.generic)
      expect(result.error).not.toMatch(/unauthenticated/i)
    }
    expect(createPaymentPlanForSubmissionMock).not.toHaveBeenCalled()
  })

  it("returns generic error when the repository throws (raw error is NOT leaked to the client)", async () => {
    createPaymentPlanForSubmissionMock.mockRejectedValueOnce(
      new Error("totally unexpected db panic with internal SQL hint"),
    )

    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.generic)
      // Raw error text MUST NOT appear in the user-facing string.
      expect(result.error).not.toMatch(/SQL|panic|internal/i)
    }
  })

  it("returns not_found when the RPC signals P0002 (submission not won / not found)", async () => {
    createPaymentPlanForSubmissionMock.mockRejectedValueOnce({
      code: "P0002",
      message: "Submission not in 'won' status",
    })

    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.not_found)
      expect(result.error).not.toMatch(/won/i)
    }
  })

  it("returns forbidden when the RPC signals 42501 (not a member of the agency)", async () => {
    createPaymentPlanForSubmissionMock.mockRejectedValueOnce({
      code: "42501",
      message: "Not authorized",
    })

    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.forbidden)
  })

  it("returns the generic static error when the RPC rejects the client-supplied totalCents (P0001, BLOCKER 2)", async () => {
    // BLOCKER 2: the RPC now derives total_cents server-side from the
    // most recent `won` row in `submission_status_history.metadata
    // .closed_value_cents`. If the client-supplied p_plan.totalCents
    // does not match (e.g., a forged total), the RPC raises P0001.
    // P0001 is intentionally NOT in the action's NOT_FOUND or FORBIDDEN
    // allowlists (errors.ts), so it falls through to the generic
    // static message — the raw "plan total_cents does not match
    // metadata.closed_value_cents" string MUST NOT leak to the client
    // (it's a server-side invariant, not a user-facing diagnostic).
    createPaymentPlanForSubmissionMock.mockRejectedValueOnce({
      code: "P0001",
      message: "plan total_cents does not match metadata.closed_value_cents",
    })

    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.generic)
      // Raw mismatch text MUST NOT appear in the user-facing string.
      expect(result.error).not.toMatch(/total_cents|metadata|closed_value/i)
    }
  })

  // Cycle 1 — T6: createPaymentPlanForSubmissionAction forwards
  // priorDepositPaid to the repository so the RPC payload carries
  // the paid-deposit metadata for position 1.
  it("forwards priorDepositPaid from the parsed input into the repository call (T6)", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: {
        ...validPlan,
        depositCents: 200_000,
        installmentCount: 3,
        priorDepositPaid: {
          paidAt: "2026-06-10",
          paidMethod: "pix",
          receiptUrl: "https://example.com/r",
          notes: "ok",
        },
      },
    })
    expect(result.ok).toBe(true)
    const repoCall = createPaymentPlanForSubmissionMock.mock
      .calls[0]?.[0] as { priorDepositPaid?: unknown }
    expect(repoCall.priorDepositPaid).toEqual({
      paidAt: new Date("2026-06-10T12:00:00.000Z"),
      paidMethod: "pix",
      paidAmountCents: 200_000,
      receiptUrl: "https://example.com/r",
      notes: "ok",
    })
  })

  it("omits priorDepositPaid from the repo call when the form payload omits it (T6)", async () => {
    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })
    expect(result.ok).toBe(true)
    const repoCall = createPaymentPlanForSubmissionMock.mock
      .calls[0]?.[0] as { priorDepositPaid?: unknown }
    expect(repoCall.priorDepositPaid).toBeUndefined()
  })

  // Cycle 1 — T10: when the RPC raises P0001 with the active-plan
  // conflict message, the action surfaces the localized
  // `STATIC_ERRORS.already_active_plan` instead of the generic
  // fallback. The raw "active payment plan already exists" string
  // MUST NOT leak to the client.
  it("surfaces STATIC_ERRORS.already_active_plan for P0001 active-plan conflicts (T10)", async () => {
    createPaymentPlanForSubmissionMock.mockRejectedValueOnce({
      code: "P0001",
      message: "An active payment plan already exists for this submission",
    })

    const result = await createPaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
      totalCents: 480_000,
      paymentPlan: validPlan,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Este lead já tem um plano ativo. Atualize o lead para visualizar o plano atual.",
      )
      // Raw conflict text MUST NOT appear in the user-facing string.
      expect(result.error).not.toMatch(/active payment plan/i)
    }
  })
})

describe("unmarkInstallmentAsPaidAction (T25)", () => {
  const UNMARK_REASON = "Operator reverted: amount double-counted"

  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: AGENCY_ID,
      role: "owner",
    })
    unmarkInstallmentAsPaidMock.mockResolvedValue(undefined)
  })

  it("calls the repository with the agencyId + trimmed reason + revertedBy (userId), revalidates /receivables, and runs the cache invalidator (T25)", async () => {
    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: `  ${UNMARK_REASON}  `,
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.installmentId).toBe(INSTALLMENT_ID)
    }
    expect(unmarkInstallmentAsPaidMock).toHaveBeenCalledWith({
      installmentId: INSTALLMENT_ID,
      agencyId: AGENCY_ID,
      reason: UNMARK_REASON,
      revertedBy: "u-1",
    })
    expect(revalidatePathMock).toHaveBeenCalledWith("/receivables")
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({})
  })

  it("returns unmark_invalid_payload on bad uuid (schema rejects malformed input)", async () => {
    const result = await unmarkInstallmentAsPaidAction({
      installmentId: "not-a-uuid",
      reason: UNMARK_REASON,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Motivo é obrigatório para estornar o pagamento.",
      )
    }
    expect(unmarkInstallmentAsPaidMock).not.toHaveBeenCalled()
  })

  it("returns unmark_invalid_payload on empty / whitespace-only reason", async () => {
    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: "   ",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Motivo é obrigatório para estornar o pagamento.",
      )
    }
    expect(unmarkInstallmentAsPaidMock).not.toHaveBeenCalled()
  })

  it("requires owner/admin (H5): rejects UnauthenticatedError without leaking the raw message", async () => {
    requireAgencyContextMock.mockRejectedValueOnce(new UnauthenticatedError())

    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: UNMARK_REASON,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Não foi possível concluir a operação. Tente novamente.",
      )
      expect(result.error).not.toMatch(/unauthenticated/i)
    }
    expect(unmarkInstallmentAsPaidMock).not.toHaveBeenCalled()
  })

  it("returns forbidden when the post-payment trigger gates a non-owner/admin caller (42501 from the repo)", async () => {
    // The privilege trigger (T13) raises 42501 for non-owner/admin
    // callers. The repository normalizes to PaymentForbiddenError;
    // the action must surface the localized "forbidden" message
    // without leaking the raw SQL hint.
    unmarkInstallmentAsPaidMock.mockRejectedValueOnce({
      code: "42501",
      message: "new row violates row-level security policy",
    })

    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: UNMARK_REASON,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Você não tem permissão para essa ação.",
      )
      expect(result.error).not.toMatch(/row-level|policy/i)
    }
  })

  it("returns not_found when the installment row does not exist (P0002 from the RPC)", async () => {
    unmarkInstallmentAsPaidMock.mockRejectedValueOnce({
      code: "P0002",
      message: "Installment not found",
    })

    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: UNMARK_REASON,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe("Registro não encontrado.")
    }
  })

  it("returns unmark_failed when the installment is not paid (P0001 from the repo)", async () => {
    // The repo rejects pending/canceled rows with PaymentConflictError.
    // The localized error message MUST NOT leak the raw DB strings.
    unmarkInstallmentAsPaidMock.mockRejectedValueOnce({
      code: "P0001",
      message: "Installment is not paid (current: pending)",
    })

    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: UNMARK_REASON,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Não foi possível estornar o pagamento. Tente novamente.",
      )
      expect(result.error).not.toMatch(/not paid|pending/i)
    }
  })

  it("returns unmark_failed when the parent plan is archived (P0001 from the RPC)", async () => {
    unmarkInstallmentAsPaidMock.mockRejectedValueOnce({
      code: "P0001",
      message: "Payment plan is archived",
    })

    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: UNMARK_REASON,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Não foi possível estornar o pagamento. Tente novamente.",
      )
      expect(result.error).not.toMatch(/archived/i)
    }
  })

  it("returns unmark_failed on unknown failure (raw error is NOT leaked)", async () => {
    unmarkInstallmentAsPaidMock.mockRejectedValueOnce(
      new Error("totally unexpected db panic with internal SQL hint"),
    )

    const result = await unmarkInstallmentAsPaidAction({
      installmentId: INSTALLMENT_ID,
      reason: UNMARK_REASON,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(
        "Não foi possível estornar o pagamento. Tente novamente.",
      )
      expect(result.error).not.toMatch(/SQL|panic|internal/i)
    }
  })
})
