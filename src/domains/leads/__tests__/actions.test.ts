import { describe, it, expect, vi, beforeEach } from "vitest"
import type * as PaymentsServer from "@/domains/payments/server"

const {
  mockRpc,
  mockFrom,
  invalidateCustomerAffectedPathsMock,
  AgencyRoleErrorMock,
  commitWonWithPlanMock,
  prepareRevenueExitMock,
  archiveAfterRevenueExitMock,
} = vi.hoisted(() => {
  class AgencyRoleErrorMockLocal extends Error {
    constructor(message = "Sem permissão para realizar esta ação.") {
      super(message)
      this.name = "AgencyRoleError"
    }
  }
  const mockRpcLocal = vi.fn()
  const mockFromLocal = vi.fn()
  return {
    mockRpc: mockRpcLocal,
    mockFrom: mockFromLocal,
    invalidateCustomerAffectedPathsMock: vi.fn(),
    AgencyRoleErrorMock: AgencyRoleErrorMockLocal,
    commitWonWithPlanMock: vi.fn(),
    prepareRevenueExitMock: vi.fn(),
    archiveAfterRevenueExitMock: vi.fn(),
  }
})

const supabase = {
  rpc: mockRpc,
  from: mockFrom,
  auth: { getClaims: () => Promise.resolve({ claims: { sub: "u-1" } }) },
}

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve(supabase),
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: () =>
    Promise.resolve({
      userId: "u-1",
      agencyId: AGENCY_ID,
      role: "owner",
    }),
  AgencyRoleError: AgencyRoleErrorMock,
}))
vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))
vi.mock("@/domains/payments/server", async (importOriginal) => {
  const actual = await importOriginal<typeof PaymentsServer>()
  return {
    ...actual,
    commitWonWithPlan: (...args: unknown[]) => commitWonWithPlanMock(...args),
    prepareRevenueExit: (...args: unknown[]) => prepareRevenueExitMock(...args),
    archiveAfterRevenueExit: (...args: unknown[]) =>
      archiveAfterRevenueExitMock(...args),
  }
})

import * as submissionSchemas from "../schemas/submission"
import { updateSubmissionStatusAction } from "../actions"
import { SUBMISSION_PLAN_LIFECYCLE_ERROR } from "@/domains/payments/server"

const SUBMISSION_ID = "00000000-0000-4000-8000-000000000001"
const AGENCY_ID = "a-1"

function mockSubmissionContext(status: string, agencyId = AGENCY_ID) {
  mockFrom.mockImplementation((table: string) => {
    if (table === "trip_submissions") {
      return {
        select: () => ({
          eq: () => ({
            single: () =>
              Promise.resolve({
                data: {
                  status,
                  traveler_id: "trav-1",
                  trip_group_id: "t-1",
                  trip_groups: { agency_id: agencyId },
                },
                error: null,
              }),
          }),
        }),
      }
    }
    return {}
  })
}

describe("updateSubmissionStatusAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ error: null })
    archiveAfterRevenueExitMock.mockResolvedValue(undefined)
    prepareRevenueExitMock.mockResolvedValue({ ok: true, archiveAfter: null })
    commitWonWithPlanMock.mockResolvedValue({ planId: "plan-1" })
    mockFrom.mockImplementation((table: string) => {
      if (table === "trip_submissions") {
        return {
          select: () => ({
            eq: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    status: "new",
                    trip_group_id: "t-1",
                    trip_groups: { agency_id: "a-1" },
                  },
                  error: null,
                }),
            }),
          }),
        }
      }
      return {}
    })
  })

  it("returns { ok: true } on the happy path and calls the transition_submission_status RPC with parsed metadata", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({ ok: true, data: undefined })
    expect(mockRpc).toHaveBeenCalledWith("transition_submission_status", {
      p_submission_id: "00000000-0000-4000-8000-000000000001",
      p_to_status: "won",
      p_metadata: { closed_value_cents: 120000 },
    })
  })

  it("returns { ok: false, error } when metadata doesn't match the status schema (cross-status)", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ loss_reason: "price" })) // wrong shape for won
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Dados inválidos para a transição/i),
    })
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it("drops legacy booking_confirmed from historical won metadata (regression for the strict-schema upgrade)", async () => {
    // BEFORE this regression test, accepting the legacy
    // { closed_value_cents, booking_confirmed: true } shape would have
    // been a valid proof that the strict schema was looser than it
    // now is. The review (M9 / M15) wants a failing fixture that
    // proves the rejection is deliberate — not just lucky that nobody
    // typed booking_confirmed into a unit test. If a future refactor
    // loosens STATUS_EXTRAS.won back to .passthrough(), this test
    // MUST turn red.
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set(
      "metadata",
      JSON.stringify({ closed_value_cents: 100_00, booking_confirmed: true }),
    )
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Dados inválidos/i),
    })
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it("returns { ok: false, error } when won lacks required closed_value_cents", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({}))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Dados inválidos para a transição/i),
    })
  })

  it("returns { ok: false, error } and never touches the RPC when metadata exceeds the size cap", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", "x".repeat(10_001))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Dados inválidos para a transição/i),
    })
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it("treats missing metadata as empty object (valid for new/contacted/negotiating)", async () => {
    const fd = new FormData()
    fd.set("toStatus", "new")
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({ ok: true, data: undefined })
    expect(mockRpc).toHaveBeenCalledWith(
      "transition_submission_status",
      expect.objectContaining({ p_metadata: {} })
    )
  })

  it("invalidates caches on status update", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({ ok: true, data: undefined })
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: "t-1",
    })
  })

  it("invalidates submission paths by trip_id after a status update", async () => {
    // Regression for the YAGNI removal: the action now invalidates the
    // path layer only; the per-traveler tag invalidator was deleted
    // because no cache actually reads those tags.
    mockFrom.mockImplementation((table: string) => {
      if (table === "trip_submissions") {
        return {
          select: () => ({
            eq: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    traveler_id: "trav-1",
                    trip_group_id: "t-1",
                    trip_groups: { agency_id: "a-1" },
                  },
                  error: null,
                }),
            }),
          }),
        }
      }
      return {}
    })
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({ ok: true, data: undefined })
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({ tripId: "t-1" })
  })

  it("returns { ok: false, error } with a localized message when the RPC fails (no raw Supabase leak)", async () => {
    mockRpc.mockResolvedValueOnce({
      error: { message: "permission denied for table trip_submissions" },
    })
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Não foi possível atualizar o status/i),
    })
    expect(result).not.toMatchObject({ error: expect.stringContaining("permission denied") })
    const allErrorCalls = consoleSpy.mock.calls.flat().join(" ")
    expect(allErrorCalls).not.toContain("permission denied")
    consoleSpy.mockRestore()
  })

  it("falls through to the generic RPC when transitioning to won with NO paymentPlan field (legacy path)", async () => {
    // Legacy "mark won now, create plan later" path: the form
    // submits the toStatus + metadata, the action calls
    // transition_submission_status (NOT the plan RPC), and the
    // helper that orchestrates the atomic plan creation is never
    // invoked.
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    // No paymentPlan field set.

    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )

    expect(result).toEqual({ ok: true, data: undefined })
    expect(mockRpc).toHaveBeenCalledWith(
      "transition_submission_status",
      expect.objectContaining({ p_to_status: "won" })
    )
    expect(commitWonWithPlanMock).not.toHaveBeenCalled()
  })

  it("returns INVALID_PAYMENT_PLAN (and does NOT call any RPC) when paymentPlan is malformed JSON on a won transition", async () => {
    // M3 regression: previously, a malformed plan payload silently
    // fell through to the generic RPC, transitioning the lead to
    // "won" without a plan despite the UI having sent one. The
    // surface error must be INVALID_PAYMENT_PLAN and NO RPC may run.
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    fd.set("paymentPlan", "{this is not valid json")

    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Revise os dados do plano/i),
    })
    expect(mockRpc).not.toHaveBeenCalled()
    expect(commitWonWithPlanMock).not.toHaveBeenCalled()
  })

  it("returns INVALID_PAYMENT_PLAN when paymentPlan is valid JSON but not an object", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    fd.set("paymentPlan", JSON.stringify([1, 2, 3]))

    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Revise os dados do plano/i),
    })
    expect(mockRpc).not.toHaveBeenCalled()
    expect(commitWonWithPlanMock).not.toHaveBeenCalled()
  })

  it("treats an empty-string paymentPlan as absent and falls through to the legacy RPC (CR4 M4)", async () => {
    // CR4 reversed CR3's behavior on empty strings: the legacy form
    // always sets the `paymentPlan` key with an empty body, and the
    // legacy code path expects the action to fall through to the
    // generic `transition_submission_status` RPC. The strict
    // INVALID_PAYMENT_PLAN rejection from CR3 would have silently
    // broken that surface. Empty string now maps to "absent".
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000 }))
    fd.set("paymentPlan", "")

    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )

    expect(result).toEqual({ ok: true, data: undefined })
    expect(mockRpc).toHaveBeenCalledWith(
      "transition_submission_status",
      expect.objectContaining({ p_to_status: "won" })
    )
    expect(commitWonWithPlanMock).not.toHaveBeenCalled()
  })

  it("delegates to the plan RPC when paymentPlan is a valid record on a won transition", async () => {
    commitWonWithPlanMock.mockResolvedValue({
      planId: "plan-1",
    })
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 480000 }))
    fd.set(
      "paymentPlan",
      JSON.stringify({
        depositCents: 0,
        installmentCount: 3,
        firstDueDate: "2026-08-01",
        paymentMethod: "pix",
      }),
    )

    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )

    expect(result).toEqual({ ok: true, data: undefined })
    expect(commitWonWithPlanMock).toHaveBeenCalledTimes(1)
    expect(commitWonWithPlanMock).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: "00000000-0000-4000-8000-000000000001",
        totalCents: 480000,
        installmentCount: 3,
        paymentMethod: "pix",
        userId: "u-1",
      }),
    )
    // The plan helper runs the plan RPC; the generic transition RPC
    // must NOT also fire on the won+plan path.
    expect(mockRpc).not.toHaveBeenCalledWith(
      "transition_submission_status",
      expect.anything()
    )
  })

  it("returns INVALID_PAYMENT_PLAN (and never reaches the RPC) when closed_value_cents is not a finite positive number (CR5 M3 defense-in-depth)", async () => {
    // The strict `STATUS_EXTRAS.won` schema already rejects non-number
    // values via `validateStatusMetadata`, but a future schema
    // relaxation could let a non-numeric or missing closed_value_cents
    // reach this branch. Pin the defensive guard so the user-facing
    // error stays INVALID_PAYMENT_PLAN instead of a generic
    // `Dados inválidos` toast from a downstream Zod failure on NaN.
    const spy = vi
      .spyOn(submissionSchemas, "validateStatusMetadata")
      .mockReturnValueOnce({ closed_value_cents: "not-a-number" } as never)
    commitWonWithPlanMock.mockResolvedValue({
      planId: "plan-1",
    })

    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: "not-a-number" }))
    fd.set(
      "paymentPlan",
      JSON.stringify({
        depositCents: 0,
        installmentCount: 3,
        firstDueDate: "2026-08-01",
        paymentMethod: "pix",
      }),
    )

    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Revise os dados do plano/i),
    })
    expect(commitWonWithPlanMock).not.toHaveBeenCalled()
    expect(mockRpc).not.toHaveBeenCalledWith(
      "transition_submission_status",
      expect.anything()
    )
    spy.mockRestore()
  })

  it("blocks leave-won when active plan and no confirmArchive", async () => {
    mockSubmissionContext("won")
    prepareRevenueExitMock.mockResolvedValueOnce({
      ok: false,
      error: SUBMISSION_PLAN_LIFECYCLE_ERROR.ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM,
    })

    const fd = new FormData()
    fd.set("toStatus", "negotiating")
    fd.set("metadata", JSON.stringify({}))

    const result = await updateSubmissionStatusAction(SUBMISSION_ID, fd)

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/plano ativo/i),
    })
    expect(prepareRevenueExitMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
      confirmArchive: false,
    })
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it("allows leave-won when active plan and confirmArchive=1 and archives server-side", async () => {
    mockSubmissionContext("won")
    prepareRevenueExitMock.mockResolvedValueOnce({
      ok: true,
      archiveAfter: { agencyId: AGENCY_ID },
    })

    const fd = new FormData()
    fd.set("toStatus", "negotiating")
    fd.set("metadata", JSON.stringify({}))
    fd.set("confirmArchive", "1")

    const result = await updateSubmissionStatusAction(SUBMISSION_ID, fd)

    expect(result).toEqual({ ok: true, data: undefined })
    expect(prepareRevenueExitMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
      confirmArchive: true,
    })
    expect(mockRpc).toHaveBeenCalledWith("transition_submission_status", {
      p_submission_id: SUBMISSION_ID,
      p_to_status: "negotiating",
      p_metadata: {},
    })
    expect(archiveAfterRevenueExitMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
    })
    const transitionOrder = mockRpc.mock.invocationCallOrder[0]!
    const archiveOrder = archiveAfterRevenueExitMock.mock.invocationCallOrder[0]!
    expect(archiveOrder).toBeGreaterThan(transitionOrder)
  })

  it("returns ARCHIVE_PLAN_FAILED when confirmArchive archive throws after transition", async () => {
    mockSubmissionContext("won")
    prepareRevenueExitMock.mockResolvedValueOnce({
      ok: true,
      archiveAfter: { agencyId: AGENCY_ID },
    })
    archiveAfterRevenueExitMock.mockRejectedValueOnce(new Error("rpc boom"))

    const fd = new FormData()
    fd.set("toStatus", "negotiating")
    fd.set("metadata", JSON.stringify({}))
    fd.set("confirmArchive", "1")

    const result = await updateSubmissionStatusAction(SUBMISSION_ID, fd)

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/arquivar o plano/i),
    })
    expect(mockRpc).toHaveBeenCalled()
    expect(archiveAfterRevenueExitMock).toHaveBeenCalled()
  })

  it("allows leave-won without confirmArchive when no active plan", async () => {
    mockSubmissionContext("won")
    prepareRevenueExitMock.mockResolvedValueOnce({ ok: true, archiveAfter: null })

    const fd = new FormData()
    fd.set("toStatus", "negotiating")
    fd.set("metadata", JSON.stringify({}))

    const result = await updateSubmissionStatusAction(SUBMISSION_ID, fd)

    expect(result).toEqual({ ok: true, data: undefined })
    expect(prepareRevenueExitMock).toHaveBeenCalledWith({
      submissionId: SUBMISSION_ID,
      agencyId: AGENCY_ID,
      confirmArchive: false,
    })
    expect(mockRpc).toHaveBeenCalledWith(
      "transition_submission_status",
      expect.objectContaining({ p_to_status: "negotiating" }),
    )
  })

  it("does not run the active-plan exit guard for non-revenue current status", async () => {
    mockSubmissionContext("contacted")

    const fd = new FormData()
    fd.set("toStatus", "negotiating")
    fd.set("metadata", JSON.stringify({}))

    const result = await updateSubmissionStatusAction(SUBMISSION_ID, fd)

    expect(result).toEqual({ ok: true, data: undefined })
    expect(prepareRevenueExitMock).not.toHaveBeenCalled()
    expect(mockRpc).toHaveBeenCalled()
  })
})
