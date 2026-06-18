import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import { getCurrentAgencyId, requireAgencyAdminRole, AgencyRoleError } from "../current-agency"

function mockSupabase({
  claims,
  membership,
  queryError,
  errorCode,
}: {
  claims: { sub: string } | null
  membership: { agency_id: string } | null
  queryError: { message: string; code?: string } | null
  errorCode?: string
}) {
  const single = vi.fn().mockResolvedValue({
    data: membership,
    error: queryError ? { ...queryError, code: errorCode ?? queryError.code } : null,
  })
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

  it("returns null when the user has no agency membership row (PGRST116 from .single())", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: null,
      queryError: { message: "no rows", code: "PGRST116" },
    })
    await expect(getCurrentAgencyId()).resolves.toBeNull()
  })

  it("returns null when the .single() returns no row and no error", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: null,
      queryError: null,
    })
    await expect(getCurrentAgencyId()).resolves.toBeNull()
  })

  it("throws when the query fails with a non-PGRST116 error (RLS denial, network, etc)", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: null,
      queryError: { message: "permission denied for table agency_members" },
      errorCode: "42501",
    })
    await expect(getCurrentAgencyId()).rejects.toThrow(/permission denied/i)
  })

  it("throws when the query fails with a generic error (no code)", async () => {
    mockSupabase({
      claims: { sub: "user-1" },
      membership: null,
      queryError: { message: "connection timeout" },
    })
    await expect(getCurrentAgencyId()).rejects.toThrow(/connection timeout/i)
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

describe("requireAgencyAdminRole", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns agencyId when user is owner", async () => {
    createClientMock.mockReturnValue({
      auth: { getClaims: () => Promise.resolve({ data: { claims: { sub: "user-1" } } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { agency_id: "agency-1", role: "owner" },
              }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).resolves.toBe("agency-1")
  })

  it("returns agencyId when user is admin", async () => {
    createClientMock.mockReturnValue({
      auth: { getClaims: () => Promise.resolve({ data: { claims: { sub: "user-2" } } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { agency_id: "agency-2", role: "admin" },
              }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).resolves.toBe("agency-2")
  })

  it("throws AgencyRoleError when user is member", async () => {
    createClientMock.mockReturnValue({
      auth: { getClaims: () => Promise.resolve({ data: { claims: { sub: "user-3" } } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { agency_id: "agency-3", role: "member" },
              }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).rejects.toBeInstanceOf(AgencyRoleError)
  })

  it("throws AgencyRoleError when user has no membership", async () => {
    createClientMock.mockReturnValue({
      auth: { getClaims: () => Promise.resolve({ data: { claims: { sub: "user-4" } } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: null }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).rejects.toBeInstanceOf(AgencyRoleError)
  })
})
