// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"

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

import { CreateTripForm } from "../CreateTripForm"

function firstByLabelText(label: RegExp): HTMLInputElement {
  const matches = screen.getAllByLabelText(label) as HTMLInputElement[]
  return matches[0]
}

describe("CreateTripForm preserves values on action error", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
  })

  it("renders empty inputs when state has no values", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    render(<CreateTripForm action={vi.fn() as never} />)
    expect(firstByLabelText(/nome do grupo/i).value).toBe("")
    expect(firstByLabelText(/destino/i).value).toBe("")
    expect(firstByLabelText(/vagas totais/i).value).toBe("")
    expect(firstByLabelText(/valor por pessoa/i).value).toBe("")
  })

  it("shows the error message when action returned an error state", () => {
    useActionStateMock.mockReturnValue([
      { error: "Confira os campos obrigatórios.", values: { name: "X" } },
      vi.fn(),
      false,
    ])
    render(<CreateTripForm action={vi.fn() as never} />)
    expect(screen.getByText(/confira os campos/i)).toBeTruthy()
  })

  it("populates inputs with action state values (regression: fields must not be lost)", () => {
    useActionStateMock.mockReturnValue([
      {
        error: "Confira os campos obrigatórios.",
        values: {
          name: "Europa 2026",
          destination: "Paris",
          departureDate: "2026-08-01",
          returnDate: "2026-08-15",
          totalSpots: "20",
          pricePerPersonDisplay: "50,00",
        },
      },
      vi.fn(),
      false,
    ])
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const allNameInputs = container.querySelectorAll("input[name=name]")
    const allDestInputs = container.querySelectorAll("input[name=destination]")
    const allDepInputs = container.querySelectorAll("input[name=departureDate]")
    const allRetInputs = container.querySelectorAll("input[name=returnDate]")
    const allSpotInputs = container.querySelectorAll("input[name=totalSpots]")
    const allPriceInputs = container.querySelectorAll("input[name=pricePerPersonDisplay]")

    expect((allNameInputs[0] as HTMLInputElement).value).toBe("Europa 2026")
    expect((allDestInputs[0] as HTMLInputElement).value).toBe("Paris")
    expect((allDepInputs[0] as HTMLInputElement).value).toBe("2026-08-01")
    expect((allRetInputs[0] as HTMLInputElement).value).toBe("2026-08-15")
    expect((allSpotInputs[0] as HTMLInputElement).value).toBe("20")
    expect((allPriceInputs[0] as HTMLInputElement).value).toBe("50,00")
  })
})
