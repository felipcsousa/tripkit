import { describe, it, expect, vi, beforeEach } from "vitest"
import { _resetRateLimitStateForTests } from "@/domains/_shared/rate-limit"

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
    _resetRateLimitStateForTests()
  })

  it("returns a localized error when the email is not a valid email", async () => {
    const fd = makeFormData({ email: "not-an-email", password: "secret123" })
    const result = await login(null, fd)
    expect(result).toEqual({
      error: "Email ou senha inválidos.",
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


  it("returns the rate-limited error after the login bucket is exhausted and never calls signInWithPassword", async () => {
    // auth_login preset: 10/window. Exhaust, then the next attempt is denied.
    const fd = makeFormData({ email: "user@example.com", password: "rightpass" })
    for (let i = 0; i < 10; i++) {
      signInWithPasswordMock.mockResolvedValueOnce({ error: null })
      await expect(login(null, fd)).rejects.toThrow("NEXT_REDIRECT")
    }
    signInWithPasswordMock.mockClear()
    redirectMock.mockClear()

    const blocked = await login(null, fd)
    expect(blocked).toEqual({
      error: "Muitas tentativas. Tente novamente em alguns instantes.",
      values: { email: "user@example.com" },
    })
    expect(signInWithPasswordMock).not.toHaveBeenCalled()
    expect(redirectMock).not.toHaveBeenCalled()
  })
})

describe("signup (server action)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    _resetRateLimitStateForTests()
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
      error: "Dados inválidos. Verifique os campos e tente novamente.",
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
    expect(result?.error).toMatch(/Não foi possível criar a agência/)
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

  it("returns the rate-limited error after the signup bucket is exhausted and never calls signUp", async () => {
    // auth_signup preset: 5 / 10min.
    signUpMock.mockResolvedValue({
      data: { user: { id: "u-1" } },
      error: null,
    })
    rpcMock.mockResolvedValue({ error: null })

    const fd = makeFormData({
      email: "user@example.com",
      password: "password123",
      fullName: "User",
      agencyName: "Agency",
    })
    for (let i = 0; i < 5; i++) {
      await expect(signup(null, fd)).rejects.toThrow("NEXT_REDIRECT")
    }
    signUpMock.mockClear()
    rpcMock.mockClear()
    redirectMock.mockClear()

    const blocked = await signup(null, fd)
    expect(blocked).toEqual({
      error: "Muitas tentativas. Tente novamente em alguns instantes.",
      values: { email: "user@example.com", fullName: "User", agencyName: "Agency" },
    })
    expect(signUpMock).not.toHaveBeenCalled()
    expect(rpcMock).not.toHaveBeenCalled()
    expect(redirectMock).not.toHaveBeenCalled()
  })
})
