import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const getCurrentAgencyIdMock = vi.fn()
const revalidatePathMock = vi.fn()
const invalidateSubmissionAffectedPathsMock = vi.fn()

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
  invalidateSubmissionAffectedPaths: (...args: unknown[]) =>
    invalidateSubmissionAffectedPathsMock(...args),
}))

import { payInstallment } from "@/domains/payments/actions"

const INSTALLMENT_ID = "550e8400-e29b-41d4-a716-446655440000"
const AGENCY_ID = "ag-1"

interface MockClient {
  from: ReturnType<typeof vi.fn>
}

function makeClient(opts: {
  amountCents?: number | null
  throwOnUpdateEq?: unknown
} = {}): MockClient {
  const { amountCents = 100_00, throwOnUpdateEq } = opts
  const selectSingle = vi
    .fn()
    .mockResolvedValue({ data: { amount_cents: amountCents }, error: null })
  // The select chain is `.eq().eq().single()` (id + agency filter). The mock
  // returns `this`-like objects so additional `.eq` calls remain chainable
  // until `.single()` is finally invoked.
  const selectEq2 = vi.fn().mockReturnValue({ single: selectSingle })
  const selectEq1 = vi.fn().mockReturnValue({ eq: selectEq2 })
  const selectMock = vi.fn().mockReturnValue({ eq: selectEq1 })

  const updateEq2 = vi.fn().mockImplementation(() => {
    if (throwOnUpdateEq) throw throwOnUpdateEq
    return Promise.resolve({ error: null })
  })
  const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 })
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

  it("marks installment as paid and revalidates /receivables + /dashboard", async () => {
    const result = await payInstallment({
      installmentId: INSTALLMENT_ID,
      paidMethod: "pix",
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.installmentId).toBe(INSTALLMENT_ID)
    }
    expect(revalidatePathMock).toHaveBeenCalledWith("/receivables")
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard")
    expect(invalidateSubmissionAffectedPathsMock).toHaveBeenCalledWith({})
  })

  it("forwards agencyId to the repository for defense-in-depth", async () => {
    const selectSingle = vi
      .fn()
      .mockResolvedValue({ data: { amount_cents: 100_00 }, error: null })
    const selectEq2 = vi.fn().mockReturnValue({ single: selectSingle })
    const selectEq1 = vi.fn().mockReturnValue({ eq: selectEq2 })
    const selectMock = vi.fn().mockReturnValue({ eq: selectEq1 })
    const updateEq2 = vi.fn().mockResolvedValue({ error: null })
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 })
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
