import { describe, it, expect, vi, beforeEach } from "vitest"

const selectWithActivePlanMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  selectSubmissionIdsWithActivePlan: (...args: unknown[]) =>
    selectWithActivePlanMock(...args),
}))

import {
  assertNoPaymentPlansBlockStatusChange,
  ActivePaymentPlansBlockStatusChangeError,
} from "../active-plan-guard"

const AGENCY_ID = "agency-1"
const SUB_A = "00000000-0000-4000-8000-000000000001"
const SUB_B = "00000000-0000-4000-8000-000000000002"

describe("assertNoPaymentPlansBlockStatusChange", () => {
  beforeEach(() => {
    selectWithActivePlanMock.mockReset()
  })

  it("returns undefined when no submission has an active plan", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set<string>())
    await expect(
      assertNoPaymentPlansBlockStatusChange({
        submissionIds: [SUB_A, SUB_B],
        agencyId: AGENCY_ID,
      })
    ).resolves.toBeUndefined()
  })

  it("scopes the repository lookup by agencyId (defense-in-depth)", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set<string>())
    await assertNoPaymentPlansBlockStatusChange({
      submissionIds: [SUB_A],
      agencyId: AGENCY_ID,
    })
    expect(selectWithActivePlanMock).toHaveBeenCalledWith([SUB_A], AGENCY_ID)
  })

  it("skips the DB call entirely when the input set is empty", async () => {
    await assertNoPaymentPlansBlockStatusChange({
      submissionIds: [],
      agencyId: AGENCY_ID,
    })
    expect(selectWithActivePlanMock).not.toHaveBeenCalled()
  })

  it("throws ActivePaymentPlansBlockStatusChangeError when any submission has an active plan", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set([SUB_A]))
    await expect(
      assertNoPaymentPlansBlockStatusChange({
        submissionIds: [SUB_A, SUB_B],
        agencyId: AGENCY_ID,
      })
    ).rejects.toBeInstanceOf(ActivePaymentPlansBlockStatusChangeError)
  })

  it("exposes the offending submission ids on the thrown error", async () => {
    selectWithActivePlanMock.mockResolvedValue(new Set([SUB_A]))
    try {
      await assertNoPaymentPlansBlockStatusChange({
        submissionIds: [SUB_A, SUB_B],
        agencyId: AGENCY_ID,
      })
      expect.unreachable("expected the service to throw")
    } catch (e) {
      expect(e).toBeInstanceOf(ActivePaymentPlansBlockStatusChangeError)
      const err = e as ActivePaymentPlansBlockStatusChangeError
      expect(err.conflictingSubmissionIds.has(SUB_A)).toBe(true)
      expect(err.conflictingSubmissionIds.has(SUB_B)).toBe(false)
      expect(err.conflictingSubmissionIds.size).toBe(1)
    }
  })

  it("propagates unexpected errors untouched", async () => {
    const boom = new Error("db went away")
    selectWithActivePlanMock.mockRejectedValue(boom)
    await expect(
      assertNoPaymentPlansBlockStatusChange({
        submissionIds: [SUB_A],
        agencyId: AGENCY_ID,
      })
    ).rejects.toBe(boom)
  })
})
