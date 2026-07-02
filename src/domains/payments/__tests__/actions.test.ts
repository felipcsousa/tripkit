import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const getCurrentAgencyIdMock = vi.fn()
const revalidatePathMock = vi.fn()
const invalidateCustomerAffectedPathsMock = vi.fn()
const archiveActivePaymentPlanMock = vi.fn()
const selectSubmissionContextMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: (...args: unknown[]) => createClientMock(...args),
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: (...args: unknown[]) => getCurrentAgencyIdMock(...args),
}))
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
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionContext: (...args: unknown[]) =>
    selectSubmissionContextMock(...args),
}))

import {
  payInstallment,
  archiveActivePaymentPlanForSubmissionAction,
} from "@/domains/payments/actions"

const INSTALLMENT_ID = "550e8400-e29b-41d4-a716-446655440000"
const AGENCY_ID = "ag-1"
const SUBMISSION_ID = "660e8400-e29b-41d4-a716-446655440000"

const STATIC_ERRORS = {
  unauthenticated: "Você precisa estar logado.",
  not_found: "Registro não encontrado.",
  invalid_input: "Dados inválidos.",
  forbidden: "Você não tem permissão para essa ação.",
  generic: "Não foi possível concluir a operação. Tente novamente.",
} as const

interface MockClient {
  from: ReturnType<typeof vi.fn>
}

function makeClient(opts: {
  amountCents?: number | null
  throwOnUpdateEq?: unknown
  travelerId?: string | null
} = {}): MockClient {
  const { amountCents = 100_00, throwOnUpdateEq, travelerId = null } = opts
  const selectSingle = vi
    .fn()
    .mockResolvedValue({ data: { amount_cents: amountCents }, error: null })
  const selectMaybeSingle = vi
    .fn()
    .mockResolvedValue({ data: { traveler_id: travelerId }, error: null })
  // Two query shapes are used across `payInstallment`:
  //   1. read paid installment: `.select().eq().eq().single()`
  //   2. lookup traveler for cache invalidation: `.select().eq().maybeSingle()`
  // Both chains share a terminal `{ single, maybeSingle }` so the mock
  // works regardless of which `.eq()` depth the code stops at.
  const terminal = { single: selectSingle, maybeSingle: selectMaybeSingle }
  const selectEq2 = vi.fn().mockReturnValue(terminal)
  const selectEq1 = vi.fn().mockReturnValue({ eq: selectEq2, ...terminal })
  const selectMock = vi.fn().mockReturnValue({ eq: selectEq1 })

  // The update is constrained by a single `.eq("id", ...)` — the agency
  // gate is the read, so the update does not repeat the embedded agency
  // filter. `throwOnUpdateEq` fires on that sole update `.eq`.
  const updateEq1 = vi.fn().mockImplementation(() => {
    if (throwOnUpdateEq) throw throwOnUpdateEq
    return Promise.resolve({ error: null })
  })
  const updateMock = vi.fn().mockReturnValue({ eq: updateEq1 })

  const from = vi.fn().mockReturnValue({
    select: selectMock,
    update: updateMock,
  })
  return { from }
}

describe("payInstallment action", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCurrentAgencyIdMock.mockResolvedValue(AGENCY_ID)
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
    const selectSingle = vi.fn().mockResolvedValue({
      data: { amount_cents: 100_00, traveler_id: "trav-99" },
      error: null,
    })
    const terminal = { single: selectSingle }
    const selectEq2 = vi.fn().mockReturnValue(terminal)
    const selectEq1 = vi.fn().mockReturnValue({ eq: selectEq2, ...terminal })
    const selectMock = vi.fn().mockReturnValue({ eq: selectEq1 })
    const updateEq1 = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: updateEq1 })
    const fromMock = vi.fn().mockReturnValue({
      select: selectMock,
      update: updateMock,
    })
    createClientMock.mockImplementation(() => ({ from: fromMock }))

    const result = await payInstallment({ installmentId: INSTALLMENT_ID, paidMethod: "pix" })
    expect(result.ok).toBe(true)
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({})
    // Only ONE select call is issued (the read inside the repository);
    // the previous lookup that re-read the installment just for
    // traveler_id is gone.
    expect(selectMock).toHaveBeenCalledTimes(1)
  })

  it("forwards agencyId to the repository for defense-in-depth", async () => {
    const selectSingle = vi
      .fn()
      .mockResolvedValue({ data: { amount_cents: 100_00 }, error: null })
    const selectEq2 = vi.fn().mockReturnValue({ single: selectSingle })
    const selectEq1 = vi.fn().mockReturnValue({ eq: selectEq2 })
    const selectMock = vi.fn().mockReturnValue({ eq: selectEq1 })
    const updateEq1 = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: updateEq1 })
    const fromMock = vi.fn().mockReturnValue({
      select: selectMock,
      update: updateMock,
    })
    createClientMock.mockImplementationOnce(() => ({ from: fromMock }))

    await payInstallment({ installmentId: INSTALLMENT_ID, paidMethod: "pix" })

    const allCalls = [...selectEq1.mock.calls, ...selectEq2.mock.calls]
    const agencyCall = allCalls.find(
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

  it("returns unauthenticated when getCurrentAgencyId returns null", async () => {
    getCurrentAgencyIdMock.mockResolvedValueOnce(null)
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Você precisa estar logado.")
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
    getCurrentAgencyIdMock.mockResolvedValue(AGENCY_ID)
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

  it("requires authentication", async () => {
    getCurrentAgencyIdMock.mockResolvedValueOnce(null)

    const result = await archiveActivePaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.unauthenticated)
    }
    expect(archiveActivePaymentPlanMock).not.toHaveBeenCalled()
  })

  it("returns generic error when archive repository throws", async () => {
    archiveActivePaymentPlanMock.mockRejectedValueOnce(new Error("db down"))

    const result = await archiveActivePaymentPlanForSubmissionAction({
      submissionId: SUBMISSION_ID,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe(STATIC_ERRORS.generic)
    }
  })
})
