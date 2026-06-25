import { describe, it, expect, vi, beforeEach } from "vitest"

const mockRpc = vi.fn()
const mockFrom = vi.fn()
const invalidateSubmissionAffectedPathsMock = vi.fn()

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
}))
vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateSubmissionAffectedPaths: (...args: unknown[]) =>
    invalidateSubmissionAffectedPathsMock(...args),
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

  it("calls the transition_submission_status RPC with parsed metadata", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
    await updateSubmissionStatusAction("00000000-0000-4000-8000-000000000001", fd)
    expect(mockRpc).toHaveBeenCalledWith("transition_submission_status", {
      p_submission_id: "00000000-0000-4000-8000-000000000001",
      p_to_status: "won",
      p_metadata: { closed_value_cents: 120000, booking_confirmed: true },
    })
  })

  it("rejects metadata that doesn't match the status schema (cross-status)", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ loss_reason: "price" })) // wrong shape for won
    await expect(
      updateSubmissionStatusAction("00000000-0000-4000-8000-000000000001", fd)
    ).rejects.toThrow()
  })

  it("rejects won without required closed_value_cents", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ booking_confirmed: true }))
    await expect(
      updateSubmissionStatusAction("00000000-0000-4000-8000-000000000001", fd)
    ).rejects.toThrow()
  })

  it("treats missing metadata as empty object (valid for new/contacted/negotiating)", async () => {
    const fd = new FormData()
    fd.set("toStatus", "new")
    await updateSubmissionStatusAction("00000000-0000-4000-8000-000000000001", fd)
    expect(mockRpc).toHaveBeenCalledWith(
      "transition_submission_status",
      expect.objectContaining({ p_metadata: {} })
    )
  })

  it("invalidates caches on status update", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
    await updateSubmissionStatusAction("00000000-0000-4000-8000-000000000001", fd)
    expect(invalidateSubmissionAffectedPathsMock).toHaveBeenCalledWith({
      tripId: "t-1",
    })
  })
})
