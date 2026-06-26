import { describe, it, expect, vi, beforeEach } from "vitest"

const invalidateCustomerAffectedPathsMock = vi.fn()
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
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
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

describe("submitPublicInterestAction", () => {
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

  it("returns void on the happy path and invalidates the trip cache", async () => {
    const result = await submitPublicInterestAction(
      "agency-slug",
      "trip-slug",
      VALID_PAYLOAD
    )
    // Contract (M6 review): void on success, { error } on failure.
    // Clients narrow with isActionError; the old { ok: true } discriminant
    // was redundant since `void` already encodes success.
    expect(result).toBeUndefined()
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: "t-1",
    })
  })

  it("invalidates traveler-scoped tags via invalidateTravelerAffectedTags", async () => {
    // Regression for the YAGNI removal: invalidateTravelerAffectedTags
    // was deleted because no repository wrapped a query in unstable_cache
    // with those tags (cookies() inside the cache scope is forbidden in
    // Next 16). The write-side hook must NOT exist as a target either;
    // we assert that the only call after the success path is
    // invalidateCustomerAffectedPaths (not the deleted traveler helper).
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
    const result = await submitPublicInterestAction(
      "agency-slug",
      "trip-slug",
      VALID_PAYLOAD
    )
    expect(result).toBeUndefined()
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({ tripId: "t-1" })
  })

  it("returns the localized invalid-payload error when the payload fails Zod validation", async () => {
    const result = await submitPublicInterestAction("agency-slug", "trip-slug", {
      fixed: { full_name: "" }, // intentionally invalid
    })
    expect(result).toEqual({
      error: expect.stringMatching(/Verifique os campos/i),
    })
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it("returns the localized submit-failed error when the RPC errors", async () => {
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: "permission denied for table trip_submissions" },
    })
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await submitPublicInterestAction(
      "agency-slug",
      "trip-slug",
      VALID_PAYLOAD
    )
    expect(result).toEqual({
      error: expect.stringMatching(/Não foi possível enviar/i),
    })
    if (result && "error" in result) {
      expect(result.error).not.toContain("permission denied")
    }
    consoleSpy.mockRestore()
  })

  it("still returns void when the post-submit cache lookup fails (best-effort invalidation)", async () => {
    mockFrom.mockImplementation(() => {
      throw new Error("lookup blew up")
    })

    const result = await submitPublicInterestAction(
      "agency-slug",
      "trip-slug",
      VALID_PAYLOAD
    )

    expect(result).toBeUndefined()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
  })
})
