// @vitest-environment jsdom

// R2: draft header owns the single primary (yellow) Publish CTA.

import { describe, it, expect, vi, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("server-only", () => ({}))

vi.mock("@/domains/trips/actions", () => ({
  publishTripGroupAction: vi.fn(),
  closeTripGroupAction: vi.fn(),
  reopenTripGroupAction: vi.fn(),
  unpublishTripGroupAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}))

import { TripEditorialHeader } from "../trip-editorial-header"
import type { TripWithAgency } from "@/domains/trips"

afterEach(cleanup)

function makeDraftTrip(): TripWithAgency {
  return {
    id: "trip-123",
    agency_id: "agency-1",
    name: "BATATA COM ARROZ",
    destination: "Araguari",
    departure_date: "2026-09-01",
    return_date: "2026-09-10",
    total_spots: 20,
    price_per_person_cents: 4_131_241,
    currency: "BRL",
    status: "draft",
    slug: "batata-com-arroz",
    cover_image_url: null,
    public_description: null,
    interest_deadline: null,
    deleted_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    agencies: { slug: "batata-agency" },
  }
}

describe("TripEditorialHeader — draft owns the single primary Publish CTA (R2)", () => {
  it("renders the default-variant (yellow) 'Publicar' button on draft", () => {
    render(<TripEditorialHeader trip={makeDraftTrip()} />)

    const btn = screen.getByRole("button", { name: "Publicar" })
    expect(btn).toBeInTheDocument()
    // Default variant = `bg-primary`; body duplicate must NOT carry it.
    expect(btn.className).toMatch(/\bbg-primary\b/)
  })

  it("does NOT render 'Ver formulário' / 'Copiar link' on draft (only the header primary)", () => {
    render(<TripEditorialHeader trip={makeDraftTrip()} />)

    // `isDraft` short-circuits both the public-form anchor and the CopyLinkButton.
    expect(screen.queryByText("Ver formulário")).toBeNull()
    expect(screen.queryByText("Copiar link")).toBeNull()
  })

  it("keeps the breadcrumb trail-breadcrumb ('← Viagens') on draft", () => {
    render(<TripEditorialHeader trip={makeDraftTrip()} />)
    const back = screen.getByRole("link", { name: /Viagens/ })
    expect(back).toHaveAttribute("href", "/trips")
  })
})