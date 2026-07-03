// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { buttonVariants } from "@/components/ui/button"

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

import { TripSettingsForm } from "../trip-settings-form"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

const baseTrip: TripGroupRow = {
  id: "trip-1",
  agency_id: "agency-1",
  name: "Trip original",
  destination: "Destino original",
  departure_date: "2026-08-01",
  return_date: "2026-08-15",
  total_spots: 20,
  price_per_person_cents: 5000,
  currency: "BRL",
  status: "draft",
  slug: "trip-original",
  cover_image_url: null,
  public_description: null,
  interest_deadline: null,
  deleted_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
}

describe("TripSettingsForm preserves values on action error", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
  })

  it("renders trip values when state has no error", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    expect((container.querySelector("input[name=name]") as HTMLInputElement).value).toBe("Trip original")
    expect((container.querySelector("input[name=destination]") as HTMLInputElement).value).toBe("Destino original")
    expect((container.querySelector("input[name=departureDate]") as HTMLInputElement).value).toBe("2026-08-01")
    expect((container.querySelector("input[name=returnDate]") as HTMLInputElement).value).toBe("2026-08-15")
    expect((container.querySelector("input[name=totalSpots]") as HTMLInputElement).value).toBe("20")
    expect((container.querySelector("input[name=pricePerPerson]") as HTMLInputElement).value).toBe("50,00")
  })

  it("overrides trip values with action state values on error (user edits are preserved)", () => {
    useActionStateMock.mockReturnValue([
      {
        error: "Confira os campos obrigatórios.",
        values: {
          name: "Trip editada",
          destination: "Destino editado",
          departureDate: "2026-09-01",
          returnDate: "2026-09-15",
          totalSpots: "30",
          pricePerPerson: "75,00",
        },
      },
      vi.fn(),
      false,
    ])
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    expect((container.querySelector("input[name=name]") as HTMLInputElement).value).toBe("Trip editada")
    expect((container.querySelector("input[name=destination]") as HTMLInputElement).value).toBe("Destino editado")
    expect((container.querySelector("input[name=departureDate]") as HTMLInputElement).value).toBe("2026-09-01")
    expect((container.querySelector("input[name=returnDate]") as HTMLInputElement).value).toBe("2026-09-15")
    expect((container.querySelector("input[name=totalSpots]") as HTMLInputElement).value).toBe("30")
    expect((container.querySelector("input[name=pricePerPerson]") as HTMLInputElement).value).toBe("75,00")
  })

  it("falls back to trip values for fields not present in action state values", () => {
    useActionStateMock.mockReturnValue([
      { error: "Erro.", values: { name: "So nome editado" } },
      vi.fn(),
      false,
    ])
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    expect((container.querySelector("input[name=name]") as HTMLInputElement).value).toBe("So nome editado")
    expect((container.querySelector("input[name=destination]") as HTMLInputElement).value).toBe("Destino original")
  })

  it("shows the error message when state has an error", () => {
    useActionStateMock.mockReturnValue([
      { error: "Confira os campos obrigatórios.", values: {} },
      vi.fn(),
      false,
    ])
    const { container } = render(<TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />)
    expect(container.querySelector("[role=alert], [class*=destructive]")).toBeTruthy()
  })
})

afterEach(cleanup)

describe("TripSettingsForm uses design-system submit control", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
  })

  it("renders the submit button with the dark button variant classes", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    render(<TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />)
    const submitButton = screen.getByRole("button", { name: /salvar alterações/i })
    const className = submitButton.className
    // Saving is a reactive action, not creation — use Button.dark per
    // the design system's One Voice Rule (yellow = create, dark = react).
    const variantClasses = buttonVariants({ variant: "dark" }).split(/\s+/).filter(Boolean)
    for (const cls of variantClasses) {
      expect(className).toContain(cls)
    }
    expect(className).toContain("h-11")
  })
})
