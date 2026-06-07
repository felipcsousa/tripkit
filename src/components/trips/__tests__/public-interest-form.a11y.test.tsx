// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { PublicInterestForm } from "@/components/trips/public-interest-form"
import type { FormFieldRow, TripGroupRow } from "@/domains/trips"
import { createClient } from "@/integrations/supabase/client"

vi.mock("@/integrations/supabase/client", () => ({
  createClient: vi.fn(() => ({
    rpc: vi.fn().mockResolvedValue({ data: { submission_id: "sub-1" }, error: null }),
  })),
}))

afterEach(cleanup)

const baseTrip: TripGroupRow = {
  id: "t-1", agency_id: "a-1", slug: "r4-form-builder-dogfood-2rmb",
  name: "R4 Form Builder Dogfood", destination: "Maragogi, AL",
  departure_date: "2026-08-20", return_date: "2026-08-25",
  total_spots: 12, price_per_person_cents: 350000, currency: "BRL",
  status: "capturing", cover_image_url: null, public_description: null,
  interest_deadline: null, deleted_at: null,
  created_at: "", updated_at: "",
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
      <PublicInterestForm trip={baseTrip} fields={[customField]} agencySlug="form-builder-r4-dogfood-vjyp" />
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
      <PublicInterestForm trip={baseTrip} fields={[customField]} agencySlug="form-builder-r4-dogfood-vjyp" />
    )
    const input = screen.getByLabelText(/Estilo de viagem/) as HTMLInputElement
    expect(input.id).toBe(`field_${customField.id}`)
    expect(input.name).toBe(`field_${customField.id}`)
  })

  it("renders a 'long_text' custom field with a textarea and accessible label", () => {
    const longField: FormFieldRow = { ...customField, type: "long_text", label: "Restrições alimentares" }
    render(
      <PublicInterestForm trip={baseTrip} fields={[longField]} agencySlug="form-builder-r4-dogfood-vjyp" />
    )
    const input = screen.getByLabelText(/Restrições alimentares/) as HTMLTextAreaElement
    expect(input.tagName).toBe("TEXTAREA")
    expect(input.id).toBe(`field_${longField.id}`)
  })
})
