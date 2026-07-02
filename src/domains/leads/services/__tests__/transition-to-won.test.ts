import { describe, it, expect, vi, beforeEach } from "vitest"

const rpcMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/payments/repositories/transition-to-won", () => ({
  transitionToWonWithPaymentPlan: (...args: unknown[]) => rpcMock(...args),
}))

import { transitionLeadToWonWithPaymentPlan } from "../transition-to-won"

const SUBMISSION_ID = "660e8400-e29b-41d4-a716-446655440000"
const PLAN_ID = "770e8400-e29b-41d4-a716-446655440000"

const baseInput = {
  submissionId: SUBMISSION_ID,
  userId: "user-1",
  totalCents: 480_000,
  paymentPlan: {
    depositCents: 0,
    installmentCount: 3,
    firstDueDate: "2026-07-02",
    paymentMethod: "pix" as const,
  },
}

describe("transitionLeadToWonWithPaymentPlan", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("forwards submissionId + userId + totalCents to the repository RPC", async () => {
    rpcMock.mockResolvedValue({ planId: PLAN_ID })

    const result = await transitionLeadToWonWithPaymentPlan(baseInput)

    expect(rpcMock).toHaveBeenCalledTimes(1)
    const args = rpcMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(args.submissionId).toBe(SUBMISSION_ID)
    expect(args.userId).toBe("user-1")
    expect(args.totalCents).toBe(480_000)
    expect(result).toEqual({ planId: PLAN_ID })
  })

  it("flattens paymentPlan fields into the top-level RPC payload", async () => {
    rpcMock.mockResolvedValue({ planId: PLAN_ID })

    await transitionLeadToWonWithPaymentPlan(baseInput)

    const args = rpcMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(args.depositCents).toBe(0)
    expect(args.installmentCount).toBe(3)
    expect(args.firstDueDate).toBe("2026-07-02")
    expect(args.paymentMethod).toBe("pix")
    expect(args.notes).toBeUndefined()
  })

  it("passes plan notes through when provided", async () => {
    rpcMock.mockResolvedValue({ planId: PLAN_ID })

    await transitionLeadToWonWithPaymentPlan({
      ...baseInput,
      paymentPlan: { ...baseInput.paymentPlan, notes: "Entrada por WhatsApp" },
    })

    const args = rpcMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(args.notes).toBe("Entrada por WhatsApp")
  })

  it("sets the audit metadata to the closed value only (no notes, no other keys)", async () => {
    rpcMock.mockResolvedValue({ planId: PLAN_ID })

    await transitionLeadToWonWithPaymentPlan(baseInput)

    const args = rpcMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(args.metadata).toEqual({ closed_value_cents: 480_000 })
  })

  it("preserves the literal-union paymentMethod type end-to-end", async () => {
    rpcMock.mockResolvedValue({ planId: PLAN_ID })
    const boletoInput = {
      ...baseInput,
      paymentPlan: { ...baseInput.paymentPlan, paymentMethod: "boleto" as const },
    }

    await transitionLeadToWonWithPaymentPlan(boletoInput)

    const args = rpcMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(args.paymentMethod).toBe("boleto")
  })

  it("propagates repository errors", async () => {
    rpcMock.mockRejectedValueOnce(new Error("rpc denied"))
    await expect(
      transitionLeadToWonWithPaymentPlan(baseInput),
    ).rejects.toThrow("rpc denied")
  })
})
