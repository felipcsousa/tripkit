import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  createClientMock,
  getCurrentUserIdMock,
  invalidateCustomerAffectedPathsMock,
  AgencyRoleErrorMock,
  emitBulkMetricMock,
} = vi.hoisted(() => {
  class AgencyRoleErrorMockLocal extends Error {
    constructor(message = "Sem permissão para realizar esta ação.") {
      super(message)
      this.name = "AgencyRoleError"
    }
  }
  return {
    createClientMock: vi.fn(),
    getCurrentUserIdMock: vi.fn(),
    invalidateCustomerAffectedPathsMock: vi.fn(),
    AgencyRoleErrorMock: AgencyRoleErrorMockLocal,
    emitBulkMetricMock: vi.fn(),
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
  getCurrentUserId: () => getCurrentUserIdMock(),
  AgencyRoleError: AgencyRoleErrorMock,
}))

vi.mock("@/domains/leads/metrics", () => ({
  emitBulkMetric: (...args: unknown[]) => emitBulkMetricMock(...args),
}))

import { bulkUpdateSubmissionStatusAction } from "../actions"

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
    getCurrentUserIdMock.mockReset()
    invalidateCustomerAffectedPathsMock.mockReset()
    emitBulkMetricMock.mockReset()
    getCurrentUserIdMock.mockResolvedValue("user-1")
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
        p_user_id: "user-1",
      })
    )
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
    expect(emitBulkMetricMock).not.toHaveBeenCalled()
    expect(rpcMock).not.toHaveBeenCalled()
  })
})
