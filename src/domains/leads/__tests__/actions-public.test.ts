import { describe, it, expect, vi, beforeEach } from "vitest"

const revalidatePathMock = vi.fn()
const revalidateTagMock = vi.fn()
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
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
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
    // The RPC returns the new submission id (uuid) on success.
    mockRpc.mockResolvedValue({ data: "submission-uuid", error: null })
    // After the RPC, the action reads the submission back to resolve the
    // trip_group_id and agency_id for tag-scoped revalidation.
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

  it("invalidates the agency dashboard with the resolved agency id (not a glob literal)", async () => {
    await submitPublicInterestAction("agency-slug", "trip-slug", VALID_PAYLOAD)

    // revalidateTag does exact-string matching in Next.js; a literal "*"
    // never matches the `metrics:agency:${agencyId}` tag. The action must
    // resolve the real id and invalidate that exact tag.
    expect(revalidateTagMock).toHaveBeenCalledWith("metrics:agency:a-1", "max")
    const allTagCalls = revalidateTagMock.mock.calls.map((c) => c[0])
    expect(allTagCalls).not.toContain("metrics:agency:*")
  })

  it("invalidates the trip-level metrics tag and the trip layout path", async () => {
    await submitPublicInterestAction("agency-slug", "trip-slug", VALID_PAYLOAD)

    expect(revalidateTagMock).toHaveBeenCalledWith("metrics:trip:t-1", "max")
    expect(revalidatePathMock).toHaveBeenCalledWith("/trips/t-1", "layout")
  })

  it("still succeeds when the submission lookup fails (best-effort invalidation)", async () => {
    mockFrom.mockImplementation(() => {
      throw new Error("lookup blew up")
    })

    const result = await submitPublicInterestAction("agency-slug", "trip-slug", VALID_PAYLOAD)

    // The submission itself was created; cache invalidation is best-effort.
    expect(result).toEqual({ ok: true })
    expect(revalidateTagMock).not.toHaveBeenCalled()
  })
})
