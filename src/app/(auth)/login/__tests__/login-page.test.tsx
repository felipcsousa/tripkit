// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"

const searchParams = new URLSearchParams()
const useActionStateMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
}))

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react")
  return {
    ...actual,
    useActionState: (...args: unknown[]) => useActionStateMock(...args),
  }
})

import LoginPage from "../page"

describe("LoginPage reason banner", () => {
  beforeEach(() => {
    searchParams.delete("reason")
    searchParams.delete("mode")
    useActionStateMock.mockReset()
  })

  it("does not show a reason banner when there is no reason query param", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    render(<LoginPage />)
    expect(screen.queryByTestId("login-reason-banner")).toBeNull()
  })

  it("shows a localized banner when reason is 'no_agency'", () => {
    searchParams.set("reason", "no_agency")
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    render(<LoginPage />)
    const banner = screen.getByTestId("login-reason-banner")
    expect(banner.textContent).toMatch(/ag[eê]ncia/i)
  })
})

describe("LoginPage email preservation on error", () => {
  beforeEach(() => {
    searchParams.delete("reason")
    searchParams.delete("mode")
    useActionStateMock.mockReset()
  })

  it("preserves the email after a failed login", () => {
    useActionStateMock.mockReturnValue([
      { error: "Email ou senha inválidos.", values: { email: "user@example.com" } },
      vi.fn(),
      false,
    ])
    const { container } = render(<LoginPage />)
    expect((container.querySelector("input[name=email]") as HTMLInputElement).value).toBe("user@example.com")
  })

  it("preserves signup fields after a failed signup (never the password)", () => {
    searchParams.set("mode", "signup")
    useActionStateMock.mockReturnValue([
      { error: "Dados inválidos.", values: { email: "user@example.com", fullName: "Maria", agencyName: "Viagens Brasil" } },
      vi.fn(),
      false,
    ])
    const { container } = render(<LoginPage />)
    expect((container.querySelector("input[name=email]") as HTMLInputElement).value).toBe("user@example.com")
    expect((container.querySelector("input[name=password]") as HTMLInputElement).value).toBe("")
    expect((container.querySelector("input[name=fullName]") as HTMLInputElement).value).toBe("Maria")
  })

  it("opens in signup mode when mode=signup is in the query string", () => {
    searchParams.set("mode", "signup")
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    const { container } = render(<LoginPage />)
    expect(container.querySelector("input[name=fullName]")).toBeTruthy()
    expect(container.querySelector("input[name=agencyName]")).toBeTruthy()
    expect(container.querySelector("h1")?.textContent).toMatch(/^criar conta$/i)
    const submit = container.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement | null
    expect(submit?.textContent).toMatch(/criar conta e montar o form/i)
  })
})
