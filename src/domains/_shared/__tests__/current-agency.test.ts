import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import { getCurrentAgencyId } from "../current-agency"

function mockSupabase({
  claims,
  membership,
  queryError,
}: {
  claims: { sub: string } | null
  membership: { agency_id: string } | null
  queryError: { message: string } | null
}) {
  const single = vi.fn().mockResolvedValue({ data: membership, error: queryError })
  const limit = vi.fn().mockReturnValue({ single })
  const eq = vi.fn().mockReturnValue({ limit })
  const select = vi.fn().mockReturnValue({ eq })
  const from = vi.fn().mockReturnValue({ select })
  const getClaims = vi.fn().mockResolvedValue({ data: claims ? { claims } : null })

  createClientMock.mockResolvedValue({
    auth: { getClaims },
    from,
  })

  return { from, eq, limit, single, getClaims }
}

describe("getCurrentAgencyId", () => {
  beforeEach(() => {
    createClientMock.mockReset()
  })

  it("returns the agency_id when the membership row exists", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: { agency_id: "agency-xyz" },
      queryError: null,
    })
    await expect(getCurrentAgencyId()).resolves.toBe("agency-xyz")
  })

  it("returns null when the membership query returns an error", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: null,
      queryError: { message: "permission denied" },
    })
    await expect(getCurrentAgencyId()).resolves.toBeNull()
  })

  it("returns null when the user has no agency membership row", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: null,
      queryError: null,
    })
    await expect(getCurrentAgencyId()).resolves.toBeNull()
  })

  it("throws 'unauthenticated' when the user has no claims", async () => {
    mockSupabase({
      claims: null,
      membership: null,
      queryError: null,
    })
    await expect(getCurrentAgencyId()).rejects.toThrow("unauthenticated")
  })
})
