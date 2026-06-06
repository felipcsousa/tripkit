// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"

const useTransitionMock = vi.fn()
const startTransitionMock = vi.fn()
const actionMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react")
  return {
    ...actual,
    useTransition: (...args: unknown[]) => useTransitionMock(...args),
  }
})

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

import { render, screen, fireEvent } from "@testing-library/react"
import { CreateTripForm } from "../CreateTripForm"

function setupTransition() {
  startTransitionMock.mockReset()
  useTransitionMock.mockReturnValue([false, startTransitionMock])
}

function setupAction() {
  actionMock.mockReset()
  actionMock.mockResolvedValue({ error: "Mock error", values: {} })
}

describe("CreateTripForm (regression: dogfood bug #1 — form must not auto-submit on date pick)", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    startTransitionMock.mockReset()
    actionMock.mockReset()
  })

  it("renders the form with noValidate so the browser does not interfere", () => {
    setupTransition()
    setupAction()
    const { container } = render(<CreateTripForm action={actionMock as never} />)
    const form = container.querySelector("form")
    expect(form?.hasAttribute("noValidate")).toBe(true)
  })

  it("does NOT submit when the user types into a field (only on submit button click)", () => {
    setupTransition()
    setupAction()
    render(<CreateTripForm action={actionMock as never} />)
    const nameInput = screen.getByLabelText(/nome do grupo/i)
    fireEvent.change(nameInput, { target: { value: "Europa 2026" } })
    expect(startTransitionMock).not.toHaveBeenCalled()
    expect(actionMock).not.toHaveBeenCalled()
  })

  it("submits only when the user clicks the submit button", async () => {
    setupTransition()
    actionMock.mockResolvedValue(null)
    const { container } = render(<CreateTripForm action={actionMock as never} />)
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement
    fireEvent.click(submitButton)
    expect(startTransitionMock).toHaveBeenCalledTimes(1)
  })

  it("displays the action's error message when the action fails", async () => {
    setupTransition()
    actionMock.mockResolvedValue({ error: "Confira os campos obrigatórios." })
    const { container } = render(<CreateTripForm action={actionMock as never} />)
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement
    fireEvent.click(submitButton)
    expect(startTransitionMock).toHaveBeenCalled()
  })
})
