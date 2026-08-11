import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

const generateInstallmentsMock = vi.fn()
vi.mock("@/domains/payments/services/generate-installments", () => ({
  generateInstallments: (...args: unknown[]) => generateInstallmentsMock(...args),
}))

import { createPaymentPlanForSubmission } from "../payment-plans"
import type { CreatePaymentPlanForSubmissionInput } from "../payment-plans"

const AGENCY_ID = "ag-1"
const baseInput: CreatePaymentPlanForSubmissionInput = {
  submissionId: "550e8400-e29b-41d4-a716-446655440000",
  totalCents: 480_000,
  depositCents: 0,
  installmentCount: 3,
  firstDueDate: "2026-07-02",
  paymentMethod: "pix",
  notes: "Entrada por WhatsApp",
  agencyId: AGENCY_ID,
}

const PLAN_ID = "770e8400-e29b-41d4-a716-446655440000"

describe("createPaymentPlanForSubmission", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  function setupRpc(result: { data: unknown; error: unknown }) {
    const rpcMock = vi.fn().mockResolvedValue(result)
    createClientMock.mockResolvedValue({ rpc: rpcMock })
    return { rpcMock }
  }

  it("generates installments server-side with today = new Date()", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 160_000 },
      { position: 2, dueDate: new Date(Date.UTC(2026, 6, 3)), amountCents: 160_000 },
    ])

    await createPaymentPlanForSubmission(baseInput)

    expect(generateInstallmentsMock).toHaveBeenCalledTimes(1)
    const passed = generateInstallmentsMock.mock.calls[0]?.[0] as {
      today: Date
      firstDueDate: Date
      totalCents: number
      depositCents: number
      installmentCount: number
    }
    expect(passed.today).toBeInstanceOf(Date)
    expect(passed.totalCents).toBe(480_000)
    expect(passed.depositCents).toBe(0)
    expect(passed.installmentCount).toBe(3)
    expect(passed.firstDueDate.toISOString().substring(0, 10)).toBe("2026-07-02")
    expect(rpcMock).toHaveBeenCalled()
  })

  it("calls create_payment_plan_for_submission RPC with shaped args (no status mutation)", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2, 12)), amountCents: 160_000 },
      { position: 2, dueDate: new Date(Date.UTC(2026, 7, 2, 12)), amountCents: 160_000 },
      { position: 3, dueDate: new Date(Date.UTC(2026, 8, 2, 12)), amountCents: 160_000 },
    ])

    await createPaymentPlanForSubmission(baseInput)

    expect(rpcMock).toHaveBeenCalledTimes(1)
    const [rpcName, rpcArgs] = rpcMock.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ]
    // The new RPC for already-won submissions is named differently from
    // transition_to_won_with_payment_plan. This is the new contract.
    expect(rpcName).toBe("create_payment_plan_for_submission")
    expect(rpcArgs.p_submission_id).toBe(baseInput.submissionId)
    // BLOCKER 1: agencyId is now forwarded so the RPC can assert
    // submission ↔ agency parity (P0001 if mismatch).
    expect(rpcArgs.p_agency_id).toBe(AGENCY_ID)
    const plan = rpcArgs.p_plan as Record<string, unknown>
    // BLOCKER 2: totalCents is still forwarded by the repository so
    // the RPC can assert it against the server-derived closed value
    // (P0001 on mismatch — defense in depth). The RPC ignores the
    // client value when computing v_plan_total but uses it for the
    // parity assertion; both must be present in the payload.
    expect(plan.totalCents).toBe(480_000)
    expect(plan.depositCents).toBe(0)
    expect(plan.installmentCount).toBe(3)
    expect(plan.firstDueDate).toBe("2026-07-02")
    expect(plan.paymentMethod).toBe("pix")
    expect(plan.notes).toBe("Entrada por WhatsApp")
    const installments = rpcArgs.p_installments as Array<Record<string, unknown>>
    expect(installments).toHaveLength(3)
    expect(installments[0]).toEqual({
      position: 1,
      dueDate: "2026-07-02",
      amountCents: 160_000,
    })
  })

  it("forwards null notes when omitted", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    await createPaymentPlanForSubmission({
      ...baseInput,
      notes: undefined,
    })

    const [, rpcArgs] = rpcMock.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ]
    const plan = rpcArgs.p_plan as Record<string, unknown>
    expect(plan.notes).toBeNull()
  })

  it("returns { planId } from the RPC result narrowed as a UUID", async () => {
    setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    const result = await createPaymentPlanForSubmission(baseInput)
    expect(result).toEqual({ planId: PLAN_ID })
  })

  it("rejects a non-UUID RPC return value", async () => {
    setupRpc({ data: "not-a-uuid", error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    await expect(createPaymentPlanForSubmission(baseInput)).rejects.toThrow()
  })

  it("formats installment due dates as YYYY-MM-DD in São Paulo civil time", async () => {
    // Cycle 1 — T9 review: the legacy date serialization used
    // `toIsoString().substring(0, 10)` (UTC). A São Paulo operator at
    // 22:00 BRT saw a `dueDate` for *tomorrow* in the preview. The fix
    // pins the format to the SP civil-date via `formatLocalDate`.
    //
    // The assertions use dates whose UTC substrings disagree with the
    // SP civil date so any regression to the UTC path would change the
    // produced string.
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      // 2026-12-31T00:00:00Z = 2026-12-30T21:00:00-03:00 → SP civil 2026-12-30
      { position: 1, dueDate: new Date(Date.UTC(2026, 11, 31)), amountCents: 100 },
      // 2027-01-01T00:00:00Z = 2026-12-31T21:00:00-03:00 → SP civil 2026-12-31
      { position: 2, dueDate: new Date(Date.UTC(2027, 0, 1)), amountCents: 100 },
    ])

    await createPaymentPlanForSubmission(baseInput)

    const installments = (rpcMock.mock.calls[0]?.[1] as Record<string, unknown>)
      .p_installments as Array<Record<string, unknown>>
    expect(installments[0]?.dueDate).toBe("2026-12-30")
    expect(installments[1]?.dueDate).toBe("2026-12-31")
  })

  it("propagates RPC errors", async () => {
    setupRpc({ data: null, error: { message: "submission must be won" } })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    await expect(createPaymentPlanForSubmission(baseInput)).rejects.toEqual({
      message: "submission must be won",
    })
  })

  // Cycle 1 — T4: priorDepositPaid is forwarded to the RPC's
  // p_installments element for position 1; positions 2..N stay flat.
  it("forwards priorDepositPaid into the position-1 p_installments element", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      {
        position: 1,
        dueDate: new Date(Date.UTC(2026, 6, 2, 12)),
        amountCents: 200_000,
        paidAt: new Date("2026-06-10T12:00:00.000Z"),
        paidMethod: "pix",
        paidAmountCents: 200_000,
        receiptUrl: "https://example.com/r",
        notes: "ok",
      },
      { position: 2, dueDate: new Date(Date.UTC(2026, 7, 2, 12)), amountCents: 280_000 },
    ])

    await createPaymentPlanForSubmission({
      ...baseInput,
      depositCents: 200_000,
      installmentCount: 2,
      priorDepositPaid: {
        paidAt: new Date("2026-06-10T12:00:00.000Z"),
        paidMethod: "pix",
        paidAmountCents: 200_000,
        receiptUrl: "https://example.com/r",
        notes: "ok",
      },
    })

    const [, rpcArgs] = rpcMock.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ]
    const installments = rpcArgs.p_installments as Array<Record<string, unknown>>
    expect(installments[0]).toMatchObject({
      position: 1,
      dueDate: "2026-07-02",
      amountCents: 200_000,
      paidAt: "2026-06-10",
      paidMethod: "pix",
      paidAmountCents: 200_000,
      receiptUrl: "https://example.com/r",
      notes: "ok",
    })
    expect(installments[1]).toEqual({
      position: 2,
      dueDate: "2026-08-02",
      amountCents: 280_000,
    })
  })

  it("omits paid* fields from p_installments when priorDepositPaid is undefined (legacy behavior)", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 160_000 },
      { position: 2, dueDate: new Date(Date.UTC(2026, 7, 2)), amountCents: 160_000 },
      { position: 3, dueDate: new Date(Date.UTC(2026, 8, 2)), amountCents: 160_000 },
    ])

    await createPaymentPlanForSubmission(baseInput)

    const installments = (rpcMock.mock.calls[0]?.[1] as Record<string, unknown>)
      .p_installments as Array<Record<string, unknown>>
    for (const inst of installments) {
      expect(inst).not.toHaveProperty("paidAt")
      expect(inst).not.toHaveProperty("paidMethod")
      expect(inst).not.toHaveProperty("paidAmountCents")
      expect(inst).not.toHaveProperty("receiptUrl")
      expect(inst).not.toHaveProperty("notes")
    }
  })
})