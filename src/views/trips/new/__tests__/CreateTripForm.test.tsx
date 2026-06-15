// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const useTransitionMock = vi.fn()
let pendingValue = false
let startTransitionImpl: (cb: () => void) => void = (cb) => cb()

vi.mock("server-only", () => ({}))

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react")
  return {
    ...actual,
    useTransition: (...args: unknown[]) => useTransitionMock(...args),
  }
})

vi.mock("next/link", () => ({
  default: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}))

import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react"
import { buttonVariants } from "@/components/ui/button"
import { CreateTripForm } from "../CreateTripForm"

function setupTransition() {
  useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
}

afterEach(cleanup)

describe("CreateTripForm preserves values on action error", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
  })

  it("renders empty inputs when state has no values", () => {
    setupTransition()
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const allNameInputs = container.querySelectorAll("input[name=name]")
    const allDestInputs = container.querySelectorAll("input[name=destination]")
    const allSpotInputs = container.querySelectorAll("input[name=totalSpots]")
    const allPriceInputs = container.querySelectorAll("input[name=pricePerPerson]")
    expect((allNameInputs[0] as HTMLInputElement).value).toBe("")
    expect((allDestInputs[0] as HTMLInputElement).value).toBe("")
    expect((allSpotInputs[0] as HTMLInputElement).value).toBe("")
    expect((allPriceInputs[0] as HTMLInputElement).value).toBe("")
  })

  it("shows the error message when action returned an error state", async () => {
    setupTransition()
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: { name: "X" },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement
    fireEvent.click(submitButton)
    await waitFor(() => {
      expect(screen.getByText(/confira os campos/i)).toBeTruthy()
    })
  })

  it("populates inputs with action state values (regression: fields must not be lost)", async () => {
    setupTransition()
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: {
        name: "Europa 2026",
        destination: "Paris",
        departureDate: "2026-08-01",
        returnDate: "2026-08-15",
        totalSpots: "20",
        pricePerPerson: "50,00",
      },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement
    fireEvent.click(submitButton)
    await waitFor(() => {
      const allNameInputs = container.querySelectorAll("input[name=name]")
      expect((allNameInputs[0] as HTMLInputElement).value).toBe("Europa 2026")
    })
    const allDestInputs = container.querySelectorAll("input[name=destination]")
    const allDepInputs = container.querySelectorAll("input[name=departureDate]")
    const allRetInputs = container.querySelectorAll("input[name=returnDate]")
    const allSpotInputs = container.querySelectorAll("input[name=totalSpots]")
    const allPriceInputs = container.querySelectorAll("input[name=pricePerPerson]")

    expect((allDestInputs[0] as HTMLInputElement).value).toBe("Paris")
    expect((allDepInputs[0] as HTMLInputElement).value).toBe("2026-08-01")
    expect((allRetInputs[0] as HTMLInputElement).value).toBe("2026-08-15")
    expect((allSpotInputs[0] as HTMLInputElement).value).toBe("20")
    expect((allPriceInputs[0] as HTMLInputElement).value).toBe("50,00")
  })
})

describe("CreateTripForm uses design-system form controls", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
    useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
  })

  it("renders the cancel link with the outline button variant classes", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    const cancelLink = screen.getByRole("link", { name: /cancelar/i })
    const className = cancelLink.className
    const variantClasses = buttonVariants({ variant: "outline" }).split(/\s+/).filter(Boolean)
    for (const cls of variantClasses) {
      expect(className).toContain(cls)
    }
    expect(className).toContain("h-11")
  })

  it("renders the submit button with the primary button touch target and classes", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    const submitButton = screen.getByRole("button", { name: /criar viagem/i })
    const className = submitButton.className
    expect(className).toContain("h-11")
    expect(className).toContain("bg-primary")
  })
})
