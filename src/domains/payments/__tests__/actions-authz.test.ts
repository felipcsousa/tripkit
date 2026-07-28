import { describe, it, expect, vi, beforeEach } from "vitest"
import type * as CurrentAgency from "@/domains/_shared/current-agency"

const requireAgencyContextMock = vi.fn()
const archiveActivePaymentPlanMock = vi.fn()
const createPaymentPlanForSubmissionMock = vi.fn()
const updateInstallmentAsPaidMock = vi.fn()
const revalidatePathMock = vi.fn()
const invalidateCustomerAffectedPathsMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual =
    await vi.importActual<typeof CurrentAgency>("@/domains/_shared/current-agency")
  return {
    ...actual,
    requireAgencyContext: (...args: unknown[]) => requireAgencyContextMock(...args),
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
vi.mock("@/domains/payments/repositories/payment-installments", () => ({
  updateInstallmentAsPaid: (...args: unknown[]) =>
    updateInstallmentAsPaidMock(...args),
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionContext: vi.fn(),
}))

import { AgencyRoleError } from "@/domains/_shared/current-agency"
import {
  payInstallment,
  archiveActivePaymentPlanForSubmissionAction,
  createPaymentPlanForSubmissionAction,
} from "@/domains/payments/actions"

const INSTALLMENT_ID = "550e8400-e29b-41d4-a716-446655440000"
const SUBMISSION_ID = "660e8400-e29b-41d4-a716-446655440000"
const STATIC_ERRORS = {
  forbidden: "Você não tem permissão para essa ação.",
  generic: "Não foi possível concluir a operação. Tente novamente.",
} as const

const validPlan = {
  depositCents: 0,
  installmentCount: 3,
  firstDueDate: "2026-07-02",
  paymentMethod: "pix" as const,
  notes: "",
}

describe("payments actions — H5/H6 authz", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("payInstallment", () => {
    it("returns the localized forbidden error when the caller is a member (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new AgencyRoleError(STATIC_ERRORS.forbidden),
      )
      const result = await payInstallment({
        installmentId: INSTALLMENT_ID,
        paidMethod: "pix",
      })
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.forbidden)
      expect(updateInstallmentAsPaidMock).not.toHaveBeenCalled()
    })

    it("falls back to the generic static error when requireAgencyContext throws a non-AgencyRoleError (H5)", async () => {
      // Defense in depth: any unexpected throw from requireAgencyContext
      // must NOT bubble a raw message to the client.
      requireAgencyContextMock.mockRejectedValueOnce(new Error("db down"))
      const result = await payInstallment({
        installmentId: INSTALLMENT_ID,
        paidMethod: "pix",
      })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBe(STATIC_ERRORS.generic)
        expect(result.error).not.toMatch(/db down/)
      }
      expect(updateInstallmentAsPaidMock).not.toHaveBeenCalled()
    })
  })

  describe("archiveActivePaymentPlanForSubmissionAction", () => {
    it("returns the localized forbidden error when the caller is a member (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new AgencyRoleError(STATIC_ERRORS.forbidden),
      )
      const result = await archiveActivePaymentPlanForSubmissionAction({
        submissionId: SUBMISSION_ID,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.forbidden)
      expect(archiveActivePaymentPlanMock).not.toHaveBeenCalled()
    })

    it("falls back to the generic static error on unexpected auth failure (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(new Error("db down"))
      const result = await archiveActivePaymentPlanForSubmissionAction({
        submissionId: SUBMISSION_ID,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBe(STATIC_ERRORS.generic)
        expect(result.error).not.toMatch(/db down/)
      }
      expect(archiveActivePaymentPlanMock).not.toHaveBeenCalled()
    })
  })

  describe("createPaymentPlanForSubmissionAction", () => {
    it("returns the localized forbidden error when the caller is a member (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new AgencyRoleError(STATIC_ERRORS.forbidden),
      )
      const result = await createPaymentPlanForSubmissionAction({
        submissionId: SUBMISSION_ID,
        totalCents: 480_000,
        paymentPlan: validPlan,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(STATIC_ERRORS.forbidden)
      expect(createPaymentPlanForSubmissionMock).not.toHaveBeenCalled()
    })

    it("falls back to the generic static error on unexpected auth failure (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(new Error("db down"))
      const result = await createPaymentPlanForSubmissionAction({
        submissionId: SUBMISSION_ID,
        totalCents: 480_000,
        paymentPlan: validPlan,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBe(STATIC_ERRORS.generic)
        expect(result.error).not.toMatch(/db down/)
      }
      expect(createPaymentPlanForSubmissionMock).not.toHaveBeenCalled()
    })
  })
})