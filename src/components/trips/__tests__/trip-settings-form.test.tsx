// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import { buttonVariants } from "@/components/ui/button"
import { showQuickSuccess } from "@/lib/feedback"

const useActionStateMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/lib/feedback", () => ({
  showQuickSuccess: vi.fn(),
}))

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

describe("TripSettingsForm harden: Descartar resets React state", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
  })

  it("resets the price input to the original trip value when Descartar is clicked", () => {
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )

    const priceInput = container.querySelector("input[name=pricePerPerson]") as HTMLInputElement
    expect(priceInput.value).toBe("50,00")

    // Simulate the user typing a new price. focus first so CurrencyInput
    // enters its rawText editing mode, then change events propagate cents
    // to the parent's typedPriceCents state.
    fireEvent.focus(priceInput)
    fireEvent.change(priceInput, { target: { value: "100" } })
    expect(priceInput.value).toBe("100")

    // Blur before click (matches real DOM order: button click blurs input first)
    fireEvent.blur(priceInput)

    // Click Descartar — without the fix, typedPriceCents retains 10000 and
    // the input re-renders as "100,00" instead of the original "50,00".
    fireEvent.click(screen.getByRole("button", { name: /descartar/i }))

    expect(priceInput.value).toBe("50,00")
  })
})

describe("TripSettingsForm harden: unsaved-changes guard", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
  })

  it("does not block unload before any edit is made", () => {
    render(<TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />)

    const event = new Event("beforeunload", { cancelable: true })
    const preventDefault = vi.spyOn(event, "preventDefault")
    window.dispatchEvent(event)

    expect(preventDefault).not.toHaveBeenCalled()
  })

  it("blocks unload after a field is edited (operator has unsaved work)", () => {
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )

    const nameInput = container.querySelector("input[name=name]") as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: "Edited name" } })

    const event = new Event("beforeunload", { cancelable: true })
    const preventDefault = vi.spyOn(event, "preventDefault")
    window.dispatchEvent(event)

    expect(preventDefault).toHaveBeenCalled()
  })

  it("clears the unload block after Descartar resets the form", () => {
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )

    const nameInput = container.querySelector("input[name=name]") as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: "Edited name" } })

    fireEvent.click(screen.getByRole("button", { name: /descartar/i }))

    const event = new Event("beforeunload", { cancelable: true })
    const preventDefault = vi.spyOn(event, "preventDefault")
    window.dispatchEvent(event)

    expect(preventDefault).not.toHaveBeenCalled()
  })
})

describe("TripSettingsForm quieter: inline labels (no AI-tell eyebrow)", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
  })

  it("uses inline label styling matching CreateTripForm (text-sm font-medium)", () => {
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    const nameLabel = container.querySelector('label[for="name"]') as HTMLLabelElement
    expect(nameLabel.className).toContain("text-sm")
    expect(nameLabel.className).toContain("font-medium")
    // The AI-tell eyebrow style must be gone:
    expect(nameLabel.className).not.toContain("uppercase")
    expect(nameLabel.className).not.toMatch(/tracking-\[0\.2em\]/)
  })

  it("uses the design-system RequiredIndicator (not a hand-rolled asterisk)", () => {
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    // RequiredIndicator is a small dot with role="img" and aria-label
    const required = container.querySelectorAll('[role="img"][aria-label="Obrigatório"]')
    expect(required.length).toBeGreaterThan(0)
  })
})

describe("TripSettingsForm quieter: single-channel save feedback", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    vi.mocked(showQuickSuccess).mockClear()
  })

  it("does not fire a toast on successful save (inline Salvo is the only channel)", () => {
    // First render: save in progress
    useActionStateMock.mockReturnValue([null, vi.fn(), true])
    const { rerender } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )

    // Second render: save completed (pending true → false, state null = success)
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    rerender(<TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />)

    expect(showQuickSuccess).not.toHaveBeenCalled()
  })
})

describe("TripSettingsForm typeset: Mono Rule on date and numeric inputs", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
  })

  // DESIGN.md §3: "Currency, counts, percentages, dates — anything that
  // can be rounded, abbreviated, or misread — renders in Geist Mono."
  // The price input already has font-mono via the CurrencyInput wrapper;
  // date and number inputs were left at default, violating the rule.
  it.each([
    ["departureDate"],
    ["returnDate"],
    ["interestDeadline"],
    ["totalSpots"],
  ])("applies font-mono + tabular-nums to the %s input", (name) => {
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    const input = container.querySelector(`input[name=${name}]`) as HTMLInputElement
    expect(input.className).toContain("font-mono")
    expect(input.className).toContain("tabular-nums")
  })
})

describe("TripSettingsForm layout: slug notice mobile overflow + a11y", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
  })

  it("prevents slug-path overflow on narrow viewports (break-all on the mono slug)", () => {
    const { container } = render(
      <TripSettingsForm
        trip={{ ...baseTrip, status: "confirmed" }}
        isPublished={true}
        action={vi.fn() as never}
      />
    )
    const slugNotice = container.querySelector("#slug-notice")
    expect(slugNotice).not.toBeNull()
    const slugMono = slugNotice!.querySelector(".font-mono")
    expect(slugMono).not.toBeNull()
    // break-all prevents long URL paths (long agency slug + long trip slug)
    // from overflowing the 360px container on mobile.
    expect(slugMono!.className).toContain("break-all")
  })

  it("makes the lock icon accessible (role=img with descriptive aria-label)", () => {
    const { container } = render(
      <TripSettingsForm
        trip={{ ...baseTrip, status: "confirmed" }}
        isPublished={true}
        action={vi.fn() as never}
      />
    )
    // The lock state is load-bearing information — it must announce itself
    // to screen readers, not be decorative.
    const lock = container.querySelector('[role="img"][aria-label*="Bloqueado"]')
    expect(lock).not.toBeNull()
  })

  it("preserves the slug-notice context in aria-describedby even when the name field errors", () => {
    useActionStateMock.mockReturnValue([
      { error: "Confira os campos.", fieldErrors: { name: "Nome é obrigatório." } },
      vi.fn(),
      false,
    ])
    const { container } = render(
      <TripSettingsForm
        trip={{ ...baseTrip, status: "confirmed" }}
        isPublished={true}
        action={vi.fn() as never}
      />
    )
    const nameInput = container.querySelector("input[name=name]") as HTMLInputElement
    // When the field errors, the lock context (slug-notice) must still
    // be announced so the operator understands why the URL won't follow.
    expect(nameInput.getAttribute("aria-describedby")).toContain("slug-notice")
    expect(nameInput.getAttribute("aria-describedby")).toContain("name-error")
  })
})

describe("TripSettingsForm polish: AutoSaveIndicator alignment", () => {
  beforeEach(() => {
    useActionStateMock.mockReset()
    vi.mocked(showQuickSuccess).mockClear()
  })

  it("renders the design-system AutoSaveIndicator (not a hand-rolled Salvo text)", () => {
    // Use the saving state — AutoSaveIndicator intentionally renders null
    // at idle (per its own design), so we verify the component is wired
    // up by checking a state where it renders.
    useActionStateMock.mockReturnValue([null, vi.fn(), true])
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    // AutoSaveIndicator is identified by its role="status" and testid.
    const indicator = container.querySelector('[data-testid="auto-save-indicator"]')
    expect(indicator).not.toBeNull()
  })

  it("surfaces the saving status via AutoSaveIndicator when pending is true", () => {
    useActionStateMock.mockReturnValue([null, vi.fn(), true])
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    const indicator = container.querySelector('[data-testid="auto-save-indicator"]')
    expect(indicator).not.toBeNull()
    expect(indicator!.getAttribute("data-status")).toBe("saving")
  })

  it("surfaces the saved status via AutoSaveIndicator after a successful save", () => {
    // First render: save in progress
    useActionStateMock.mockReturnValue([null, vi.fn(), true])
    const { rerender, container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )

    // Second render: save completed
    useActionStateMock.mockReturnValue([null, vi.fn(), false])
    rerender(<TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />)

    const indicator = container.querySelector('[data-testid="auto-save-indicator"]')
    expect(indicator).not.toBeNull()
    expect(indicator!.getAttribute("data-status")).toBe("saved")
  })

  it("surfaces the error status via AutoSaveIndicator when state has an error", () => {
    useActionStateMock.mockReturnValue([
      { error: "Confira os campos.", values: {} },
      vi.fn(),
      false,
    ])
    const { container } = render(
      <TripSettingsForm trip={baseTrip} isPublished={false} action={vi.fn() as never} />
    )
    const indicator = container.querySelector('[data-testid="auto-save-indicator"]')
    expect(indicator).not.toBeNull()
    expect(indicator!.getAttribute("data-status")).toBe("error")
  })
})
