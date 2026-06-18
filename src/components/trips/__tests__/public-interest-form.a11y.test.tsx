// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { PublicInterestForm } from "@/components/trips/public-interest-form"
import type { FormFieldRow, PublicTripGroup } from "@/domains/trips"
import { createClient } from "@/integrations/supabase/client"

vi.mock("@/integrations/supabase/client", () => ({
  createClient: vi.fn(() => ({
    rpc: vi.fn().mockResolvedValue({ data: { submission_id: "sub-1" }, error: null }),
  })),
}))

afterEach(cleanup)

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

const customField: FormFieldRow = {
  id: "f-custom-1", trip_group_id: "t-1", type: "short_text",
  label: "Estilo de viagem", placeholder: null, help_text: null,
  is_required: true, sort_order: 0, options: null,
  deleted_at: null, created_at: "", updated_at: "",
}

describe("PublicInterestForm — custom field a11y", () => {
  it("associates the custom field's <label> with its <input> via htmlFor+id", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[customField]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    // getByLabelText requires the <label> and <input> to be associated.
    // Before fix: throws "Unable to find a label with the text of: Estilo de viagem"
    const input = screen.getByLabelText(/Estilo de viagem/) as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input.tagName).toBe("INPUT")
    expect(input.required).toBe(true)
  })

  it("the field input has a stable id matching field_<id>", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[customField]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const input = screen.getByLabelText(/Estilo de viagem/) as HTMLInputElement
    expect(input.id).toBe(`field_${customField.id}`)
    expect(input.name).toBe(`field_${customField.id}`)
  })

  it("renders a 'long_text' custom field with a textarea and accessible label", () => {
    const longField: FormFieldRow = { ...customField, type: "long_text", label: "Restrições alimentares" }
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[longField]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const input = screen.getByLabelText(/Restrições alimentares/) as HTMLTextAreaElement
    expect(input.tagName).toBe("TEXTAREA")
    expect(input.id).toBe(`field_${longField.id}`)
  })

  // Workstream C, issue #13: single_choice fieldsets need a <legend>
  // describing the group, otherwise screen readers announce each radio
  // as "radio button 1 of N" with no context.
  it("single_choice fieldset has a <legend> matching the field label", () => {
    const choiceField: FormFieldRow = {
      ...customField, type: "single_choice", label: "Estilo de viagem",
      options: [
        { value: "praia", label: "Praia" },
        { value: "montanha", label: "Montanha" },
      ],
    }
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[choiceField]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const fieldset = screen.getByRole("group", { name: /Estilo de viagem/ })
    expect(fieldset.tagName).toBe("FIELDSET")
  })
})

describe("PublicInterestForm — copy polish", () => {
  it("does not render a 'Demonstrar interesse' heading", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    expect(screen.queryByRole("heading", { name: /Demonstrar interesse/ })).toBeNull()
    expect(screen.queryByText("Demonstrar interesse")).toBeNull()
  })

  it("renders the 'Leva menos de 1 minuto.' subhead", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    expect(screen.getByText("Leva menos de 1 minuto.")).toBeInTheDocument()
  })

  it("submit button label is 'Enviar interesse' (not 'Quero participar')", () => {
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
    expect(button).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Quero participar/ })).toBeNull()
  })

  it("submit button label has aria-live='polite' on the wrapping span", () => {
    const { container } = render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const button = screen.getByRole("button", { name: /Enviar interesse/ })
    const liveSpan = button.querySelector('span[aria-live="polite"]')
    expect(liveSpan).not.toBeNull()
    expect(liveSpan?.textContent).toBe("Enviar interesse")
  })

  it("notes textarea exposes the dietary/flexibility placeholder", () => {
    render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const notes = screen.getByLabelText(/Observações/) as HTMLTextAreaElement
    expect(notes.placeholder).toBe("Restrições alimentares, datas flexíveis, dúvidas…")
  })

  it("form card uses p-6 sm:p-7 padding on its outer container", () => {
    const { container } = render(
      <PublicInterestForm
        trip={baseTrip}
        fields={[]}
        agencySlug="form-builder-r4-dogfood-vjyp"
        branding={null}
        messages={null}
      />
    )
    const form = container.querySelector("form")
    expect(form?.className).toContain("p-6")
    expect(form?.className).toContain("sm:p-7")
  })
})
