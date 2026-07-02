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

import { transitionToWonWithPaymentPlan } from "../transition-to-won"
import type { TransitionToWonWithPlanInput } from "../transition-to-won"

const baseInput: TransitionToWonWithPlanInput = {
  submissionId: "sub-1",
  metadata: { closed_value_cents: 480_000 },
  userId: "user-1",
  totalCents: 480_000,
  depositCents: 0,
  installmentCount: 3,
  firstDueDate: "2026-07-02",
  paymentMethod: "pix",
  notes: "Entrada por WhatsApp",
}

const PLAN_ID = "770e8400-e29b-41d4-a716-446655440000"

describe("transitionToWonWithPaymentPlan", () => {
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

    await transitionToWonWithPaymentPlan(baseInput)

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

  it("calls the RPC with the correct name and shaped args", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 160_000 },
      { position: 2, dueDate: new Date(Date.UTC(2026, 7, 2)), amountCents: 160_000 },
      { position: 3, dueDate: new Date(Date.UTC(2026, 8, 2)), amountCents: 160_000 },
    ])

    await transitionToWonWithPaymentPlan(baseInput)

    expect(rpcMock).toHaveBeenCalledTimes(1)
    const [rpcName, rpcArgs] = rpcMock.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ]
    expect(rpcName).toBe("transition_to_won_with_payment_plan")
    expect(rpcArgs.p_submission_id).toBe("sub-1")
    expect(rpcArgs.p_user_id).toBe("user-1")
    expect(rpcArgs.p_metadata).toEqual({ closed_value_cents: 480_000 })
    const plan = rpcArgs.p_plan as Record<string, unknown>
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
    expect(installments[1]?.dueDate).toBe("2026-08-02")
    expect(installments[2]?.dueDate).toBe("2026-09-02")
  })

  it("returns { planId } from the RPC result", async () => {
    setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    const result = await transitionToWonWithPaymentPlan(baseInput)
    expect(result).toEqual({ planId: PLAN_ID })
  })

  it("narrows the RPC return via the UUID schema", async () => {
    setupRpc({ data: "not-a-uuid", error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    await expect(transitionToWonWithPaymentPlan(baseInput)).rejects.toThrow()
  })

  it("formats installment due dates as YYYY-MM-DD (UTC)", async () => {
    const { rpcMock } = setupRpc({ data: PLAN_ID, error: null })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 11, 31)), amountCents: 100 },
      { position: 2, dueDate: new Date(Date.UTC(2027, 0, 1)), amountCents: 100 },
    ])

    await transitionToWonWithPaymentPlan(baseInput)

    const installments = (rpcMock.mock.calls[0]?.[1] as Record<string, unknown>)
      .p_installments as Array<Record<string, unknown>>
    expect(installments[0]?.dueDate).toBe("2026-12-31")
    expect(installments[1]?.dueDate).toBe("2027-01-01")
  })

  it("propagates RPC errors", async () => {
    setupRpc({ data: null, error: { message: "not authorized" } })
    generateInstallmentsMock.mockReturnValue([
      { position: 1, dueDate: new Date(Date.UTC(2026, 6, 2)), amountCents: 480_000 },
    ])

    await expect(transitionToWonWithPaymentPlan(baseInput)).rejects.toEqual({
      message: "not authorized",
    })
  })
})
