import { describe, it, expect, vi, beforeEach } from "vitest"

const transitionToWonMock = vi.fn()
const archiveActivePlanMock = vi.fn()
const selectWithActivePlanMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/payments/repositories/transition-to-won", () => ({
  transitionToWonWithPaymentPlan: (...args: unknown[]) => transitionToWonMock(...args),
}))
vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  archiveActivePaymentPlanForSubmission: (...args: unknown[]) =>
    archiveActivePlanMock(...args),
  selectSubmissionIdsWithActivePlan: (...args: unknown[]) =>
    selectWithActivePlanMock(...args),
}))

import {
  resolveWonWithPlanIntent,
  commitWonWithPlan,
  prepareRevenueExit,
  archiveAfterRevenueExit,
  assertNoActivePlansForStatusChange,
  ActivePaymentPlansBlockStatusChangeError,
  SUBMISSION_PLAN_LIFECYCLE_ERROR,
  type WonWithPlanCommitInput,
} from "../submission-plan-lifecycle"

const SUBMISSION_ID = "660e8400-e29b-41d4-a716-446655440000"
const PLAN_ID = "770e8400-e29b-41d4-a716-446655440000"
const AGENCY_ID = "agency-1"
const USER_ID = "user-1"

const validPlanFields = {
  depositCents: 0,
  installmentCount: 3,
  firstDueDate: "2026-07-02",
  paymentMethod: "pix" as const,
}

function planJson(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({ ...validPlanFields, ...overrides })
}

describe("resolveWonWithPlanIntent", () => {
  it("returns absent for null / undefined / empty string / non-string", () => {
    const base = { submissionId: SUBMISSION_ID, closedValueCents: 480_000 }
    expect(resolveWonWithPlanIntent({ ...base, rawPaymentPlan: null })).toEqual({
      kind: "absent",
    })
    expect(resolveWonWithPlanIntent({ ...base, rawPaymentPlan: undefined })).toEqual({
      kind: "absent",
    })
    expect(resolveWonWithPlanIntent({ ...base, rawPaymentPlan: "" })).toEqual({
      kind: "absent",
    })
    const file = new File(["x"], "plan.json", { type: "application/json" })
    expect(
      resolveWonWithPlanIntent({
        ...base,
        rawPaymentPlan: file as unknown as FormDataEntryValue,
      }),
    ).toEqual({ kind: "absent" })
  })

  it("returns invalid code for malformed JSON, non-object, or oversized payload", () => {
    const base = { submissionId: SUBMISSION_ID, closedValueCents: 480_000 }
    expect(
      resolveWonWithPlanIntent({ ...base, rawPaymentPlan: "{not-json" }),
    ).toEqual({
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    })
    expect(
      resolveWonWithPlanIntent({
        ...base,
        rawPaymentPlan: JSON.stringify([1, 2, 3]),
      }),
    ).toEqual({
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    })
    const oversized = JSON.stringify({ depositCents: 0 }).padEnd(10_001, "x")
    expect(
      resolveWonWithPlanIntent({ ...base, rawPaymentPlan: oversized }),
    ).toEqual({
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    })
  })

  it("returns invalid when closedValueCents is not a finite positive number", () => {
    for (const closedValueCents of [0, -1, "480000", NaN, null, undefined]) {
      expect(
        resolveWonWithPlanIntent({
          submissionId: SUBMISSION_ID,
          closedValueCents,
          rawPaymentPlan: planJson(),
        }),
      ).toEqual({
        kind: "invalid",
        error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
      })
    }
  })

  it("returns invalid when plan fields fail createPaymentPlanSchema", () => {
    expect(
      resolveWonWithPlanIntent({
        submissionId: SUBMISSION_ID,
        closedValueCents: 1000_00,
        rawPaymentPlan: planJson({ depositCents: 1200_00 }),
      }),
    ).toEqual({
      kind: "invalid",
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.INVALID_PAYMENT_PLAN,
    })
  })

  it("returns ready with normalized commit input when plan + closed value are valid", () => {
    const result = resolveWonWithPlanIntent({
      submissionId: SUBMISSION_ID,
      closedValueCents: 480_000,
      rawPaymentPlan: planJson({ notes: "Entrada" }),
    })
    expect(result).toEqual({
      kind: "ready",
      input: {
        submissionId: SUBMISSION_ID,
        totalCents: 480_000,
        depositCents: 0,
        installmentCount: 3,
        firstDueDate: "2026-07-02",
        paymentMethod: "pix",
        notes: "Entrada",
      } satisfies WonWithPlanCommitInput,
    })
  })
})

describe("commitWonWithPlan", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const readyInput: WonWithPlanCommitInput = {
    submissionId: SUBMISSION_ID,
    totalCents: 480_000,
    depositCents: 0,
    installmentCount: 3,
    firstDueDate: "2026-07-02",
    paymentMethod: "pix",
  }

  it("forwards flattened fields + closed_value metadata to the transition RPC", async () => {
    transitionToWonMock.mockResolvedValue({ planId: PLAN_ID })

    const result = await commitWonWithPlan({ ...readyInput, userId: USER_ID })

    expect(result).toEqual({ planId: PLAN_ID })
    expect(transitionToWonMock).toHaveBeenCalledTimes(1)
    expect(transitionToWonMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      userId: USER_ID,
      totalCents: 480_000,
      depositCents: 0,
      installmentCount: 3,
      firstDueDate: "2026-07-02",
      paymentMethod: "pix",
      notes: undefined,
      metadata: { closed_value_cents: 480_000 },
    })
  })

  it("passes notes through when present", async () => {
    transitionToWonMock.mockResolvedValue({ planId: PLAN_ID })
    await commitWonWithPlan({
      ...readyInput,
      notes: "Entrada por WhatsApp",
      userId: USER_ID,
    })
    expect(transitionToWonMock.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ notes: "Entrada por WhatsApp" }),
    )
  })

  it("propagates repository errors", async () => {
    transitionToWonMock.mockRejectedValueOnce(new Error("rpc denied"))
    await expect(
      commitWonWithPlan({ ...readyInput, userId: USER_ID }),
    ).rejects.toThrow("rpc denied")
  })
})

describe("prepareRevenueExit", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns archiveAfter null when no active plan and confirmArchive is false", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set<string>())
    await expect(
      prepareRevenueExit({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
        confirmArchive: false,
      }),
    ).resolves.toEqual({ ok: true, archiveAfter: null })
    expect(selectWithActivePlanMock).toHaveBeenCalledWith([SUBMISSION_ID], AGENCY_ID)
  })

  it("returns ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM when active plan blocks unconfirmed exit", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set([SUBMISSION_ID]))
    await expect(
      prepareRevenueExit({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
        confirmArchive: false,
      }),
    ).resolves.toEqual({
      ok: false,
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM,
    })
  })

  it("returns archiveAfter token when confirmArchive is true without querying guard", async () => {
    const result = await prepareRevenueExit({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
      confirmArchive: true,
    })
    expect(result).toEqual({
      ok: true,
      archiveAfter: { agencyId: AGENCY_ID },
    })
    expect(selectWithActivePlanMock).not.toHaveBeenCalled()
  })

  it("propagates unexpected guard errors", async () => {
    const boom = new Error("db went away")
    selectWithActivePlanMock.mockRejectedValue(boom)
    await expect(
      prepareRevenueExit({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
        confirmArchive: false,
      }),
    ).rejects.toBe(boom)
  })
})

describe("archiveAfterRevenueExit", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("delegates to archiveActivePaymentPlanForSubmission", async () => {
    archiveActivePlanMock.mockResolvedValue(undefined)
    await archiveAfterRevenueExit({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
    })
    expect(archiveActivePlanMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
    })
  })

  it("propagates archive failures", async () => {
    archiveActivePlanMock.mockRejectedValueOnce(new Error("archive failed"))
    await expect(
      archiveAfterRevenueExit({
        submissionId: SUBMISSION_ID,
        agencyId: AGENCY_ID,
      }),
    ).rejects.toThrow("archive failed")
  })
})

describe("assertNoActivePlansForStatusChange", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("resolves when the selection has no active plans", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set<string>())
    await expect(
      assertNoActivePlansForStatusChange({
        submissionIds: [SUBMISSION_ID],
        agencyId: AGENCY_ID,
      }),
    ).resolves.toBeUndefined()
  })

  it("throws ActivePaymentPlansBlockStatusChangeError when blocked", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set([SUBMISSION_ID]))
    await expect(
      assertNoActivePlansForStatusChange({
        submissionIds: [SUBMISSION_ID],
        agencyId: AGENCY_ID,
      }),
    ).rejects.toBeInstanceOf(ActivePaymentPlansBlockStatusChangeError)
  })
})
