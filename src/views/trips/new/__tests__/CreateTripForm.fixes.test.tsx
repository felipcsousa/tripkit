// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"

const useActionStateMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react")
  return {
    ...actual,
    useActionState: (...args: unknown[]) => useActionStateMock(...args),
  }
})

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

import { render, screen } from "@testing-library/react"
import { CreateTripForm } from "../CreateTripForm"

function firstByLabelText(label: RegExp): HTMLInputElement {
  const matches = screen.getAllByLabelText(label) as HTMLInputElement[]
  return matches[0]
}

describe("CreateTripForm (regression: dogfood bug #1 — form must not auto-submit on date pick)", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
  })

  it("renders the form with noValidate so the browser does not interfere with React form actions", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const form = container.querySelector("form")
    expect(form?.hasAttribute("noValidate")).toBe(true)
  })

  it("renders all required fields and the submit button", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    expect(firstByLabelText(/nome do grupo/i)).toBeTruthy()
    expect(firstByLabelText(/destino/i)).toBeTruthy()
    expect(firstByLabelText(/data de ida/i)).toBeTruthy()
    expect(firstByLabelText(/data de volta/i)).toBeTruthy()
    expect(firstByLabelText(/vagas totais/i)).toBeTruthy()
    expect(firstByLabelText(/valor por pessoa/i)).toBeTruthy()
    const submitButton = container.querySelector('button[type="submit"]')
    expect(submitButton).toBeTruthy()
    expect(submitButton?.textContent).toMatch(/criar viagem/i)
  })

  it("preserves user input when the action returns an error", () => {
    useActionStateMock.mockReturnValue([
      {
        error: "Confira os campos obrigatórios.",
        values: {
          name: "Europa 2026",
          destination: "Paris",
          departureDate: "2026-08-01",
          returnDate: "2026-08-15",
          totalSpots: "20",
          pricePerPerson: "2.300,00",
        },
      },
      vi.fn(),
      false,
    ])
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const allNameInputs = container.querySelectorAll("input[name=name]")
    const allPriceInputs = container.querySelectorAll("input[name=pricePerPerson]")
    expect((allNameInputs[0] as HTMLInputElement).value).toBe("Europa 2026")
    expect((allPriceInputs[0] as HTMLInputElement).value).toBe("2.300,00")
  })
})
