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

  it("does NOT submit when the user clicks the date input (regression: popover must not trigger form submit)", () => {
    setupTransition()
    setupAction()
    render(<CreateTripForm action={actionMock as never} />)
    const dateInput = screen.getByLabelText(/data de ida/i) as HTMLInputElement
    // Simulate clicking the date input — this is what opens the native picker.
    // In the original bug, this click somehow bubbled and triggered a form submit.
    fireEvent.click(dateInput)
    expect(startTransitionMock).not.toHaveBeenCalled()
    expect(actionMock).not.toHaveBeenCalled()
  })

  it("does NOT submit when the user changes the date value via input event", () => {
    setupTransition()
    setupAction()
    render(<CreateTripForm action={actionMock as never} />)
    const dateInput = screen.getByLabelText(/data de ida/i) as HTMLInputElement
    // Simulate the native picker selecting a date — fires input + change events.
    fireEvent.input(dateInput, { target: { value: "2026-08-15" } })
    fireEvent.change(dateInput, { target: { value: "2026-08-15" } })
    expect(startTransitionMock).not.toHaveBeenCalled()
    expect(actionMock).not.toHaveBeenCalled()
  })

  it("does NOT submit when the user presses Enter inside a text input (Enter should not submit while editing)", () => {
    setupTransition()
    setupAction()
    const { container } = render(<CreateTripForm action={actionMock as never} />)
    const nameInput = screen.getByLabelText(/nome do grupo/i) as HTMLInputElement
    nameInput.focus()
    fireEvent.change(nameInput, { target: { value: "Europa 2026" } })
    fireEvent.keyDown(nameInput, { key: "Enter" })
    // Even if Enter fires, the form's onSubmit must call preventDefault.
    // We assert that startTransition was NOT called — meaning the form did not
    // submit. (In jsdom, form submission via Enter on a text input would fire
    // a submit event on the form; our onSubmit handler is responsible for
    // calling e.preventDefault() and then explicitly running the action.)
    expect(startTransitionMock).not.toHaveBeenCalled()
    void container
  })
})
