import { describe, it, expect, vi, beforeEach } from "vitest"

const signInWithPasswordMock = vi.fn()
const signUpMock = vi.fn()
const rpcMock = vi.fn()
const revalidatePathMock = vi.fn()
const redirectMock = vi.fn((url: string) => {
  throw new Error("NEXT_REDIRECT")
})

const supabase = {
  auth: {
    signInWithPassword: signInWithPasswordMock,
    signUp: signUpMock,
  },
  rpc: rpcMock,
}

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve(supabase),
}))
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}))
vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}))

import { login, signup } from "../actions"

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe("login (server action)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns a localized error when the email is not a valid email", async () => {
    const fd = makeFormData({ email: "not-an-email", password: "secret123" })
    const result = await login(null, fd)
    expect(result).toEqual({
      error: "Email ou senha invalidos.",
      values: { email: "not-an-email" },
    })
    expect(signInWithPasswordMock).not.toHaveBeenCalled()
  })

  it("returns the auth error message when signIn fails", async () => {
    signInWithPasswordMock.mockResolvedValueOnce({
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    })
    const fd = makeFormData({ email: "user@example.com", password: "wrong" })
    const result = await login(null, fd)
    expect(result?.error).toMatch(/Email ou senha/)
    expect(revalidatePathMock).not.toHaveBeenCalled()
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it("revalidates and redirects on successful sign in", async () => {
    signInWithPasswordMock.mockResolvedValueOnce({ error: null })
    const fd = makeFormData({ email: "user@example.com", password: "rightpass" })

    await expect(login(null, fd)).rejects.toThrow("NEXT_REDIRECT")
    expect(signInWithPasswordMock).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "rightpass",
    })
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout")
    expect(redirectMock).toHaveBeenCalledWith("/dashboard")
  })
})

describe("signup (server action)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns a validation error when the password is too short", async () => {
    const fd = makeFormData({
      email: "user@example.com",
      password: "short",
      fullName: "User",
      agencyName: "Agency",
    })
    const result = await signup(null, fd)
    expect(result).toEqual({
      error: "Dados invalidos. Verifique os campos e tente novamente.",
      values: { email: "user@example.com", fullName: "User", agencyName: "Agency" },
    })
    expect(signUpMock).not.toHaveBeenCalled()
  })

  it("returns the auth error message when signUp fails", async () => {
    signUpMock.mockResolvedValueOnce({
      data: null,
      error: { code: "user_already_exists", message: "User already registered" },
    })
    const fd = makeFormData({
      email: "user@example.com",
      password: "password123",
      fullName: "User",
      agencyName: "Agency",
    })
    const result = await signup(null, fd)
    expect(result?.error).toMatch(/Este email/)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it("returns a specific error when signUp succeeds but no user is returned", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    signUpMock.mockResolvedValueOnce({ data: { user: null }, error: null })
    const fd = makeFormData({
      email: "user@example.com",
      password: "password123",
      fullName: "User",
      agencyName: "Agency",
    })
    const result = await signup(null, fd)
    expect(result?.error).toMatch(/Conta criada/)
    expect(redirectMock).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it("returns the create_agency failure message when the RPC errors", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    signUpMock.mockResolvedValueOnce({
      data: { user: { id: "u-1" } },
      error: null,
    })
    rpcMock.mockResolvedValueOnce({
      error: { code: "P0001", message: "duplicate" },
    })
    const fd = makeFormData({
      email: "user@example.com",
      password: "password123",
      fullName: "User",
      agencyName: "Agency",
    })
    const result = await signup(null, fd)
    expect(result?.error).toMatch(/Nao foi possivel criar a agencia/)
    expect(redirectMock).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it("revalidates and redirects after a successful signup + agency creation", async () => {
    signUpMock.mockResolvedValueOnce({
      data: { user: { id: "u-1" } },
      error: null,
    })
    rpcMock.mockResolvedValueOnce({ error: null })

    const fd = makeFormData({
      email: "user@example.com",
      password: "password123",
      fullName: "User",
      agencyName: "Agency",
    })

    await expect(signup(null, fd)).rejects.toThrow("NEXT_REDIRECT")
    expect(rpcMock).toHaveBeenCalledWith(
      "create_agency_for_user",
      expect.objectContaining({
        p_agency_name: "Agency",
        p_full_name: "User",
      })
    )
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout")
    expect(redirectMock).toHaveBeenCalledWith("/dashboard")
  })
})
