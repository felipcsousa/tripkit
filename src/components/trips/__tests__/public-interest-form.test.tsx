// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PublicInterestForm } from "../public-interest-form"
import type { FormFieldRow, PublicTripGroup } from "@/domains/trips"

const submitPublicInterestAction = vi.fn(
  async (..._args: unknown[]) => undefined
)

// The form imports from @/domains/leads/actions (the canonical server
// actions entrypoint). Mocking the barrel is unnecessary.
vi.mock("@/domains/leads/actions", async () => {
  const actual = await vi.importActual<typeof import("@/domains/leads/actions")>("@/domains/leads/actions")
  return {
    ...actual,
    submitPublicInterestAction: (...args: unknown[]) => submitPublicInterestAction(...args),
  }
})

afterEach(() => {
  cleanup()
  submitPublicInterestAction.mockReset()
  submitPublicInterestAction.mockResolvedValue(undefined)
})

const baseTrip: PublicTripGroup = {
  id: "t-1", agency_id: "a-1", slug: "r4-form-builder-dogfood-2rmb",
  name: "R4 Form Builder Dogfood", destination: "Maragogi, AL",
  departure_date: "2026-08-20", return_date: "2026-08-25",
  total_spots: 12, price_per_person_cents: 350000, currency: "BRL",
  status: "capturing", cover_image_url: null, public_description: null,
  interest_deadline: null, deleted_at: null,
  created_at: "", updated_at: "",
  agencies: { slug: "form-builder-r4-dogfood-vjyp", name: "R4 Agency", public_branding: null },
}

describe("PublicInterestForm — accent application (CTA + focus)", () => {
  it("uses bg-primary on submit button when branding is null", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const button = screen.getByRole("button", { name: /Enviar interesse/ })
    expect(button.className).toContain("bg-primary")
    expect(button.className).not.toContain("var(--agency-accent)")
  })

  it("uses bg-[var(--agency-accent)] on submit button when branding.accent is set", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={{ logo: null, accent: { bg: "#16A34A", fg: "#FFFFFF" }, copy: null }}
        messages={null}
      />
    )
    const button = screen.getByRole("button", { name: /Enviar interesse/ })
    expect(button.className).toContain("bg-[var(--agency-accent)]")
    expect(button.className).toContain("text-[var(--agency-accent-fg)]")
    expect(button.className).not.toContain("bg-primary")
  })

  it("uses focus-visible:ring-ring on inputs when branding is null", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const nameInput = screen.getByLabelText(/Nome completo/) as HTMLInputElement
    expect(nameInput.className).toContain("focus-visible:ring-ring")
    expect(nameInput.className).not.toContain("var(--agency-accent)")
  })

  it("uses focus-visible:ring-[var(--agency-accent)] on inputs when branding.accent is set", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={{ logo: null, accent: { bg: "#16A34A", fg: "#FFFFFF" }, copy: null }}
        messages={null}
      />
    )
    const nameInput = screen.getByLabelText(/Nome completo/) as HTMLInputElement
    expect(nameInput.className).toContain("focus-visible:ring-[var(--agency-accent)]")
    expect(nameInput.className).not.toContain("focus-visible:ring-ring")
  })
})

describe("PublicInterestForm — custom success message", () => {
  it("uses default success message when messages is null", async () => {
    const user = userEvent.setup()
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )

    await user.type(screen.getByLabelText(/Nome completo/), "Fulano de Tal")
    await user.type(screen.getByLabelText(/Email/), "fulano@example.com")
    await user.type(screen.getByLabelText(/Telefone/), "11999998888")

    await user.click(screen.getByRole("button", { name: /Enviar interesse/ }))

    await waitFor(() => {
      expect(screen.getByTestId("public-form-success")).toBeInTheDocument()
    })
    expect(
      screen.getByText(/Interesse enviado para R4 Agency/)
    ).toBeInTheDocument()
    expect(submitPublicInterestAction).toHaveBeenCalledWith(
      "form-builder-r4-dogfood-vjyp",
      baseTrip.slug,
      expect.objectContaining({ fixed: expect.any(Object), custom: expect.any(Object) })
    )
  })

  it("uses custom success message when messages.success is set", async () => {
    const user = userEvent.setup()
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={{ logo: null, accent: null, copy: { success: "Valeu! Falamos em breve.", closed: null, deadline_passed: null } }}
        messages={{ success: "Valeu! Falamos em breve.", closed: null, deadline_passed: null }}
      />
    )

    await user.type(screen.getByLabelText(/Nome completo/), "Fulano de Tal")
    await user.type(screen.getByLabelText(/Email/), "fulano@example.com")
    await user.type(screen.getByLabelText(/Telefone/), "11999998888")

    await user.click(screen.getByRole("button", { name: /Enviar interesse/ }))

    await waitFor(() => {
      expect(screen.getByTestId("public-form-success")).toBeInTheDocument()
    })
    expect(
      screen.getByText("Valeu! Falamos em breve.")
    ).toBeInTheDocument()
  })

  it("surfaces a static error when the server action returns an error", async () => {
    submitPublicInterestAction.mockResolvedValueOnce({ error: "Não foi possível enviar. Tente novamente em instantes." } as unknown as undefined)
    const user = userEvent.setup()
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )

    await user.type(screen.getByLabelText(/Nome completo/), "Fulano de Tal")
    await user.type(screen.getByLabelText(/Email/), "fulano@example.com")
    await user.type(screen.getByLabelText(/Telefone/), "11999998888")
    await user.click(screen.getByRole("button", { name: /Enviar interesse/ }))

    await waitFor(() => {
      expect(screen.getByText("Não foi possível enviar. Tente novamente em instantes.")).toBeInTheDocument()
    })
  })
})
