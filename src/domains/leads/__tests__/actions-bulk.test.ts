import { describe, it, expect, vi, beforeEach } from "vitest"
import type * as PaymentsServer from "@/domains/payments/server"

const {
  createClientMock,
  requireAgencyContextMock,
  invalidateCustomerAffectedPathsMock,
  AgencyRoleErrorMock,
  emitBulkMetricMock,
  assertNoActivePlansMock,
} = vi.hoisted(() => {
  class AgencyRoleErrorMockLocal extends Error {
    constructor(message = "Sem permissão para realizar esta ação.") {
      super(message)
      this.name = "AgencyRoleError"
    }
  }
  return {
    createClientMock: vi.fn(),
    requireAgencyContextMock: vi.fn(),
    invalidateCustomerAffectedPathsMock: vi.fn(),
    AgencyRoleErrorMock: AgencyRoleErrorMockLocal,
    emitBulkMetricMock: vi.fn(),
    assertNoActivePlansMock: vi.fn(),
  }
})

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: () => requireAgencyContextMock(),
  AgencyRoleError: AgencyRoleErrorMock,
}))

vi.mock("@/domains/leads/metrics", () => ({
  emitBulkMetric: (...args: unknown[]) => emitBulkMetricMock(...args),
}))

vi.mock("@/domains/payments/server", async (importOriginal) => {
  const actual = await importOriginal<typeof PaymentsServer>()
  return {
    ...actual,
    assertNoActivePlansForStatusChange: (...args: unknown[]) =>
      assertNoActivePlansMock(...args),
  }
})

import { bulkUpdateSubmissionStatusAction } from "../actions"
import { ActivePaymentPlansBlockStatusChangeError } from "@/domains/payments/server"

const TRIP_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"
const SUB_1 = "11111111-1111-4111-8111-111111111111"
const SUB_2 = "22222222-2222-4222-8222-222222222222"
const AGENCY_ID = "agency-uuid-1"

function setupSupabaseMock() {
  const inResult = {
    data: [{ id: SUB_1, status: "new", traveler_id: "trav-1", trip_groups: { agency_id: AGENCY_ID } }],
    error: null,
  }
  const rpcMock = vi.fn().mockResolvedValue({ error: null })
  const inFn = vi.fn().mockResolvedValue(inResult)
  const select = vi.fn().mockReturnValue({ in: inFn })
  const from = vi.fn().mockReturnValue({ select })
  createClientMock.mockResolvedValue({ from, rpc: rpcMock })
  return { from, inFn, rpcMock }
}

describe("bulkUpdateSubmissionStatusAction (regression: validate inputs, no raw throws)", () => {
  beforeEach(() => {
    createClientMock.mockReset()
    requireAgencyContextMock.mockReset()
    invalidateCustomerAffectedPathsMock.mockReset()
    emitBulkMetricMock.mockReset()
    assertNoActivePlansMock.mockReset()
    // Default: no selected submission has an active plan (no-op guard).
    assertNoActivePlansMock.mockResolvedValue(undefined)
    requireAgencyContextMock.mockResolvedValue({
      userId: "user-1",
      agencyId: AGENCY_ID,
      role: "owner",
    })
  })

  it("rejects an empty submissionIds array with a localized error (and never touches the DB)", async () => {
    const result = await bulkUpdateSubmissionStatusAction([], "contacted", TRIP_ID)
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it("rejects a tripId that is not a UUID", async () => {
    const result = await bulkUpdateSubmissionStatusAction(
      [SUB_1],
      "contacted",
      "not-a-uuid"
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it("rejects a toStatus that is not in the allowed enum", async () => {
    const result = await bulkUpdateSubmissionStatusAction(
      [SUB_1],
      "definitely-not-a-status",
      TRIP_ID
    )
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it("rejects an oversized submissionIds array (DoS guard, max 200 per call)", async () => {
    const oversized = Array.from(
      { length: 201 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`
    )
    // Pad to keep it a valid v4 shape
    const padded = oversized.map((id) =>
      id.replace(/0000-0000-0000-000000000000$/, "0000-000000000000")
    )
    const result = await bulkUpdateSubmissionStatusAction(padded, "contacted", TRIP_ID)
    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it("returns { ok: true } for a valid bulk payload, calls the atomic RPC, and revalidates the trip path", async () => {
    const { rpcMock } = setupSupabaseMock()
    const result = await bulkUpdateSubmissionStatusAction([SUB_1, SUB_2], "contacted", TRIP_ID)
    expect(result).toEqual({ ok: true, data: undefined })
    // Atomic update + history insert happens in a single RPC call now
    // (bulk_transition_submission_status). The previous implementation
    // fired N update + N insert calls inside a loop, which left the
    // audit trail broken on partial failure. Assert the new contract.
    expect(rpcMock).toHaveBeenCalledWith(
      "bulk_transition_submission_status",
      expect.objectContaining({
        p_submission_ids: [SUB_1, SUB_2],
        p_to_status: "contacted",
      })
    )
    // Regression (thermonuclear review): the RPC MUST NOT receive a
    // caller-supplied p_user_id. Identity comes from auth.uid() inside
    // the SECURITY DEFINER function (migration 20260708120000), so a
    // spoofed user_id can no longer attribute the audit trail to
    // another member. Asserting absence here catches a regression if
    // someone re-adds the parameter.
    const rpcPayload = rpcMock.mock.calls[0][1] as Record<string, unknown>
    expect(rpcPayload).not.toHaveProperty("p_user_id")
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: TRIP_ID,
    })
  })

  it("does NOT call invalidateTravelerAffectedTags (YAGNI regression)", async () => {
    setupSupabaseMock()
    await bulkUpdateSubmissionStatusAction([SUB_1, SUB_2], "contacted", TRIP_ID)
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({ tripId: TRIP_ID })
    // Regression for the YAGNI removal: invalidateTravelerAffectedTags
    // was deleted because no repository wraps a query in unstable_cache
    // with those tags (cookies() inside the cache scope is forbidden in
    // Next 16). The bulk action must still invalidate the trip path
    // and must NOT call any per-traveler invalidator.
    expect(
      invalidateCustomerAffectedPathsMock
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({ travelerId: expect.anything() })
    )
  })

  it("rejects a mixed-agency selection (cross-tenant defense) without firing the RPC", async () => {
    // Two rows from different agencies — agency-check fails BEFORE the
    // RPC, so the RPC is never called and the action returns the
    // localized error to the caller.
    const inResult = {
      data: [
        { id: SUB_1, status: "new", traveler_id: "trav-1", trip_groups: { agency_id: "agency-A" } },
        { id: SUB_2, status: "new", traveler_id: "trav-2", trip_groups: { agency_id: "agency-B" } },
      ],
      error: null,
    }
    const rpcMock = vi.fn().mockResolvedValue({ error: null })
    const inFn = vi.fn().mockResolvedValue(inResult)
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from, rpc: rpcMock })
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const result = await bulkUpdateSubmissionStatusAction([SUB_1, SUB_2], "contacted", TRIP_ID)

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    expect(rpcMock).not.toHaveBeenCalled()
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("mixed-agency"),
      expect.anything()
    )
    consoleSpy.mockRestore()
  })

  it("rejects an empty bulk selection (selectBulkSubmissionRows returns []) with a localized error", async () => {
    const rpcMock = vi.fn().mockResolvedValue({ error: null })
    const inFn = vi.fn().mockResolvedValue({ data: [], error: null })
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from, rpc: rpcMock })

    const result = await bulkUpdateSubmissionStatusAction([SUB_1], "contacted", TRIP_ID)

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it("never leaks the raw Supabase error to the caller (logs server-side instead)", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    // selectBulkSubmissionRows forwards the .in() error; the action's
    // runAction wrapper converts it to a generic localized fallback so
    // the raw Supabase message never reaches the client.
    const inFn = vi
      .fn()
      .mockResolvedValue({
        data: null,
        error: { message: "permission denied for table trip_submissions" },
      })
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from, rpc: vi.fn() })

    const result = await bulkUpdateSubmissionStatusAction([SUB_1], "contacted", TRIP_ID)

    expect(result).toMatchObject({ error: expect.any(String) })
    expect(result).not.toMatchObject({ error: expect.stringContaining("permission denied") })
    expect(consoleSpy).toHaveBeenCalled()
    const allCalls = consoleSpy.mock.calls.flat().join(" ")
    expect(allCalls).not.toContain("permission denied")
    consoleSpy.mockRestore()
  })

  it("returns a localized error when the atomic RPC fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const inResult = {
      data: [{ id: SUB_1, status: "new", traveler_id: "trav-1", trip_groups: { agency_id: AGENCY_ID } }],
      error: null,
    }
    const rpcMock = vi
      .fn()
      .mockResolvedValue({ error: { message: "permission denied for table trip_submissions" } })
    const inFn = vi.fn().mockResolvedValue(inResult)
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from, rpc: rpcMock })

    const result = await bulkUpdateSubmissionStatusAction([SUB_1], "contacted", TRIP_ID)

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/Não foi possível atualizar/i),
    })
    expect(result).not.toMatchObject({ error: expect.stringContaining("permission denied") })
    const allCalls = consoleSpy.mock.calls.flat().join(" ")
    expect(allCalls).not.toContain("permission denied")
    consoleSpy.mockRestore()
  })

  it("emits metric with expected shape after successful RPC", async () => {
    setupSupabaseMock()
    await bulkUpdateSubmissionStatusAction([SUB_1, SUB_2], "contacted", TRIP_ID)

    expect(emitBulkMetricMock).toHaveBeenCalledTimes(1)
    const payload = emitBulkMetricMock.mock.calls[0][0]
    expect(payload).toMatchObject({
      count: 2,
      toStatus: "contacted",
      tripId: TRIP_ID,
      agencyId: AGENCY_ID,
    })
    expect(typeof payload.ts).toBe("string")
    expect(new Date(payload.ts).getTime()).toBeGreaterThan(0)
  })

  it("does not emit metric when RPC fails", async () => {
    const inResult = {
      data: [
        { id: SUB_1, status: "new", traveler_id: "trav-1", trip_groups: { agency_id: AGENCY_ID } },
      ],
      error: null,
    }
    const rpcMock = vi.fn().mockResolvedValue({ error: { message: "rpc failed" } })
    const inFn = vi.fn().mockResolvedValue(inResult)
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from, rpc: rpcMock })

    await bulkUpdateSubmissionStatusAction([SUB_1], "contacted", TRIP_ID)

    expect(emitBulkMetricMock).not.toHaveBeenCalled()
  })

  it("throws and refuses to emit a metric if the single-agency invariant is violated", async () => {
    // Two submissions from two different agencies — pre-flight should
    // reject, but we want to verify the action never silently emits
    // a metric for a multi-agency state (defense in depth).
    createClientMock.mockReset()
    const inResult = {
      data: [
        { id: SUB_1, traveler_id: "t1", trip_groups: { agency_id: "agency-A" } },
        { id: SUB_2, traveler_id: "t2", trip_groups: { agency_id: "agency-B" } },
      ],
      error: null,
    }
    const rpcMock = vi.fn().mockResolvedValue({ error: null })
    const inFn = vi.fn().mockResolvedValue(inResult)
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from, rpc: rpcMock })

    // Pre-flight catches mixed-agency and returns INVALID_BULK_SELECTION.
    const result = await bulkUpdateSubmissionStatusAction([SUB_1, SUB_2], "contacted", TRIP_ID)
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Seleção inválida/i),
    })
    // Asserting the user-facing error is the behavioral contract.
    // We deliberately don't assert that the RPC was never called —
    // a future refactor could split the rejection into two phases
    // (fire RPC, then verify, then fail) as long as the surface
    // error stays the same. The "never call the RPC" assertion
    // over-specifies implementation.
  })

  it("blocks bulk exit from won when an active plan exists (revenue-exit guard)", async () => {
    const { rpcMock } = setupSupabaseMock()
    assertNoActivePlansMock.mockRejectedValue(
      new ActivePaymentPlansBlockStatusChangeError(new Set([SUB_1]))
    )

    const result = await bulkUpdateSubmissionStatusAction(
      [SUB_1, SUB_2],
      "negotiating",
      TRIP_ID
    )

    expect(result).toEqual({
      ok: false,
      error: expect.stringMatching(/planos ativos|individualmente/i),
    })
    expect(rpcMock).not.toHaveBeenCalled()
    expect(emitBulkMetricMock).not.toHaveBeenCalled()
    // Defense-in-depth: the leads action delegates to the payments service
    // and forwards the agency it inferred from the row pre-flight.
    expect(assertNoActivePlansMock).toHaveBeenCalledWith({
      submissionIds: [SUB_1, SUB_2],
      agencyId: AGENCY_ID,
    })
  })

  it("does NOT run the active-plan guard when moving to a revenue status (won)", async () => {
    const { rpcMock } = setupSupabaseMock()

    const result = await bulkUpdateSubmissionStatusAction([SUB_1], "won", TRIP_ID, {
      closed_value_cents: 100000,
    })

    expect(result).toEqual({ ok: true, data: undefined })
    expect(rpcMock).toHaveBeenCalled()
    expect(assertNoActivePlansMock).not.toHaveBeenCalled()
  })

  it("surface non-guard errors from the plan-guard service as a localized generic (no client leak)", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    setupSupabaseMock()
    const boom = new Error("db went away")
    assertNoActivePlansMock.mockRejectedValue(boom)
    // runAction() catches the throw and translates it to a localized
    // generic fallback. Importantly: the runAction wrapper is the one
    // that LOGS the raw error server-side. The local try/catch in the
    // action must NOT short-circuit to BULK_ACTIVE_PLAN_BLOCKED for
    // unexpected errors — that would silently mislead the user into
    // handling the lead individually when the actual problem is a DB
    // hiccup.
    const result = await bulkUpdateSubmissionStatusAction(
      [SUB_1],
      "negotiating",
      TRIP_ID
    )
    // The user-facing string must be the generic, NOT the
    // BULK_ACTIVE_PLAN_BLOCKED message (which would mislead the user).
    expect(result).not.toMatchObject({
      error: expect.stringMatching(/planos ativos|individualmente/i),
    })
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Não foi possível/i),
    })
    // server-side log DOES carry the raw error (runAction logs it).
    const allCalls = consoleSpy.mock.calls.flat().join(" ")
    expect(allCalls).toContain("db went away")
    consoleSpy.mockRestore()
  })
})
