import { describe, it, expect, vi, beforeEach } from "vitest"

const redirectMock = vi.fn()
const signOutMock = vi.fn()
const getClaimsMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => {
    redirectMock(...args)
    throw new Error("NEXT_REDIRECT")
  },
}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () =>
    Promise.resolve({
      auth: {
        signOut: signOutMock,
        getClaims: getClaimsMock,
      },
    }),
}))

import { logout, logoutWithReason } from "../actions"

describe("logout (server action)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    signOutMock.mockResolvedValue({})
  })

  it("signs out and redirects to /login", async () => {
    await expect(logout()).rejects.toThrow("NEXT_REDIRECT")
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(redirectMock).toHaveBeenCalledWith("/login")
  })

  it("propagates the signOut error when it fails (does not silently redirect)", async () => {
    signOutMock.mockRejectedValueOnce(new Error("network down"))
    await expect(logout()).rejects.toThrow("network down")
    expect(redirectMock).not.toHaveBeenCalled()
  })
})

describe("logoutWithReason (server action)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    signOutMock.mockResolvedValue({})
  })

  it("signs out and redirects to /login with the reason query param", async () => {
    await expect(logoutWithReason("no_agency")).rejects.toThrow("NEXT_REDIRECT")
    expect(signOutMock).toHaveBeenCalledTimes(1)
    expect(redirectMock).toHaveBeenCalledWith("/login?reason=no_agency")
  })
})
