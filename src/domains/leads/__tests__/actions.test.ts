import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockRpc,
  mockFrom,
  invalidateCustomerAffectedPathsMock,
  AgencyRoleErrorMock,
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
  getCurrentUserId: () => Promise.resolve("u-1"),
  AgencyRoleError: AgencyRoleErrorMock,
}))
vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))

import { updateSubmissionStatusAction } from "../actions"

describe("updateSubmissionStatusAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ error: null })
    mockFrom.mockImplementation((table: string) => {
      if (table === "trip_submissions") {
        return {
          select: () => ({
            eq: () => ({
              single: () =>
                Promise.resolve({
                  data: { trip_group_id: "t-1", trip_groups: { agency_id: "a-1" } },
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
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
    const result = await updateSubmissionStatusAction(
      "00000000-0000-4000-8000-000000000001",
      fd
    )
    expect(result).toEqual({ ok: true, data: undefined })
    expect(mockRpc).toHaveBeenCalledWith("transition_submission_status", {
      p_submission_id: "00000000-0000-4000-8000-000000000001",
      p_to_status: "won",
      p_metadata: { closed_value_cents: 120000, booking_confirmed: true },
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

  it("returns { ok: false, error } when won lacks required closed_value_cents", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ booking_confirmed: true }))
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
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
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
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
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
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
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
})
