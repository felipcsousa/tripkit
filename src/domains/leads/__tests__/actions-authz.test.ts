import { describe, it, expect, vi, beforeEach } from "vitest"
import type * as CurrentAgency from "@/domains/_shared/current-agency"

const requireAgencyContextMock = vi.fn()
const selectSubmissionContextMock = vi.fn()
const invalidateCustomerAffectedPathsMock = vi.fn()
const emitBulkMetricMock = vi.fn()
const revalidatePathMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual =
    await vi.importActual<typeof CurrentAgency>("@/domains/_shared/current-agency")
  return {
    ...actual,
    requireAgencyContext: (...args: unknown[]) =>
      requireAgencyContextMock(...args),
  }
})
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionContext: (...args: unknown[]) =>
    selectSubmissionContextMock(...args),
  selectBulkSubmissionRows: vi.fn(),
  selectSubmissionOwnership: vi.fn(async (submissionId: string, agencyId: string) => {
    const ctx = await selectSubmissionContextMock(submissionId)
    if (!ctx) return { kind: "not_found" }
    if (ctx.trip_groups?.agency_id !== agencyId) return { kind: "cross_agency" }
    return { kind: "ok", travelerId: ctx.traveler_id, tripGroupId: ctx.trip_group_id }
  }),
}))
vi.mock("@/domains/leads/metrics", () => ({
  emitBulkMetric: (...args: unknown[]) => emitBulkMetricMock(...args),
}))
vi.mock("@/domains/payments/server", () => ({
  resolveWonWithPlanIntent: vi.fn(() => ({ kind: "absent" })),
  commitWonWithPlan: vi.fn(),
  prepareRevenueExit: vi.fn(() => ({ ok: true, archiveAfter: null })),
  archiveAfterRevenueExit: vi.fn(),
  assertNoActivePlansForStatusChange: vi.fn(),
  ActivePaymentPlansBlockStatusChangeError: class extends Error {},
  SUBMISSION_PLAN_LIFECYCLE_ERROR: { INVALID_PAYMENT_PLAN: "INVALID_PAYMENT_PLAN" },
}))

import { AgencyRoleError } from "@/domains/_shared/current-agency"
import {
  updateSubmissionStatusAction,
  bulkUpdateSubmissionStatusAction,
} from "../actions"

const SUBMISSION_ID = "00000000-0000-4000-8000-000000000001"
const AGENCY_ID = "a-1"

const FORBIDDEN_MESSAGE = "Sem permissão para atualizar o status do lead."
const SUBMISSION_CROSS_AGENCY = "Esta submissão não pertence à sua agência."

describe("lead status actions — H5/H6 authz", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: AGENCY_ID,
      role: "owner",
    })
    selectSubmissionContextMock.mockResolvedValue({
      traveler_id: "trav-1",
      trip_group_id: "t-1",
      status: "contacted",
      trip_groups: { agency_id: AGENCY_ID },
    })
  })

  describe("updateSubmissionStatusAction", () => {
    function makeFormData(): FormData {
      const fd = new FormData()
      fd.set("toStatus", "contacted")
      fd.set("metadata", "{}")
      return fd
    }

    it("returns the localized forbidden error when the caller is a member (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new AgencyRoleError(FORBIDDEN_MESSAGE),
      )
      const result = await updateSubmissionStatusAction(
        SUBMISSION_ID,
        makeFormData(),
      )
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(FORBIDDEN_MESSAGE)
      // H6: must not reach into the submission context on member refusal.
      expect(selectSubmissionContextMock).not.toHaveBeenCalled()
    })

    it("returns the cross-agency localized error when the submission belongs to another agency (H6)", async () => {
      selectSubmissionContextMock.mockResolvedValueOnce({
        traveler_id: "trav-1",
        trip_group_id: "t-1",
        status: "contacted",
        // The submission's actual agency differs from the caller's.
        trip_groups: { agency_id: "other-agency" },
      })
      const result = await updateSubmissionStatusAction(
        SUBMISSION_ID,
        makeFormData(),
      )
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBe(SUBMISSION_CROSS_AGENCY)
      }
    })

    it("falls back to the static update-status error when requireAgencyContext throws a non-AgencyRoleError (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(new Error("db down"))
      const result = await updateSubmissionStatusAction(
        SUBMISSION_ID,
        makeFormData(),
      )
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBe(
          "Não foi possível atualizar o status.",
        )
        expect(result.error).not.toMatch(/db down/)
      }
    })
  })

  describe("bulkUpdateSubmissionStatusAction", () => {
    it("returns the localized forbidden error when the caller is a member (H5)", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new AgencyRoleError(FORBIDDEN_MESSAGE),
      )
      const result = await bulkUpdateSubmissionStatusAction(
        [SUBMISSION_ID],
        "contacted",
        "00000000-0000-4000-8000-000000000002",
      )
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe(FORBIDDEN_MESSAGE)
    })

    it("returns the localized forbidden error when requireAgencyContext throws (H5) — defense in depth", async () => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new Error("db down"),
      )
      const result = await bulkUpdateSubmissionStatusAction(
        [SUBMISSION_ID],
        "contacted",
        "00000000-0000-4000-8000-000000000002",
      )
      expect(result.ok).toBe(false)
      if (!result.ok) {
        // Either the bulk-specific static error OR the generic fallback
        // is acceptable — the raw "db down" string MUST NOT leak.
        expect(result.error).not.toMatch(/db down|connection/i)
      }
    })
  })
})