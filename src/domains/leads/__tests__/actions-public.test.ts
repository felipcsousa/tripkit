import { describe, it, expect, vi, beforeEach } from "vitest"

const invalidateSubmissionAffectedPathsMock = vi.fn()
const mockRpc = vi.fn()
const mockFrom = vi.fn()

const supabase = {
  rpc: mockRpc,
  from: mockFrom,
  auth: { getClaims: () => Promise.resolve({ claims: { sub: "u-1" } }) },
}

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve(supabase),
}))
vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateSubmissionAffectedPaths: (...args: unknown[]) =>
    invalidateSubmissionAffectedPathsMock(...args),
}))

import { submitPublicInterestAction } from "../actions"

const VALID_PAYLOAD = {
  fixed: {
    full_name: "João da Silva",
    email: "joao@test.com",
    phone: "11999999999",
    party_size: 1,
  },
  custom: {},
}

describe("submitPublicInterestAction — cache invalidation", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ data: "submission-uuid", error: null })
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

  it("calls invalidateSubmissionAffectedPaths with the resolved tripId", async () => {
    await submitPublicInterestAction("agency-slug", "trip-slug", VALID_PAYLOAD)
    expect(invalidateSubmissionAffectedPathsMock).toHaveBeenCalledWith({
      tripId: "t-1",
    })
  })

  it("still succeeds when the submission lookup fails (best-effort invalidation)", async () => {
    mockFrom.mockImplementation(() => {
      throw new Error("lookup blew up")
    })

    const result = await submitPublicInterestAction("agency-slug", "trip-slug", VALID_PAYLOAD)

    expect(result).toEqual({ ok: true })
    expect(invalidateSubmissionAffectedPathsMock).not.toHaveBeenCalled()
  })
})
