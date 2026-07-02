// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, vi, afterEach } from "vitest"

afterEach(() => cleanup())

vi.mock("@/domains/leads/services/metrics", () => ({
  getTripMetrics: vi.fn().mockResolvedValue({
    funnel: { new: 10, contacted: 6, negotiating: 4, won: 2, lost: 1 },
    closedRevenueCents: 200000,
    averageTicketCents: 100000,
    pipelineQuotedCents: 100000,
    topContactMethod: { method: "whatsapp", count: 3 },
    topLossReason: { reason: "price", count: 1 },
  }),
  getAgencyMetrics: vi.fn(),
}))

vi.mock("@/domains/leads/services/submissions", () => ({
  getStats: vi.fn().mockResolvedValue({ total: 23, won: 2, conversionRate: 0.087, partySizeSum: 30 }),
}))

import { OverviewTab } from "../OverviewTab"

const trip = {
  id: "t-1",
  name: "BATATA COM ARROZ",
  destination: "araguari",
  departure_date: "2026-08-01",
  return_date: "2026-08-10",
  total_spots: 30,
  price_per_person_cents: 50000,
  currency: "BRL",
  status: "capturing" as const,
  agency_id: "a-1",
  slug: "batata",
  cover_image_url: null,
  public_description: null,
  interest_deadline: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  deleted_at: null,
  agencies: { slug: "batata-agency" },
}

describe("OverviewTab", () => {
  it("renders the Distribuição por status section, the operational metric strip, and the health row", async () => {
    const jsx = await OverviewTab({ trip })
    render(jsx)
    expect(screen.getByText("Distribuição por status")).toBeInTheDocument()
    expect(screen.getByText(/onde estão seus interessados agora/i)).toBeInTheDocument()
    expect(screen.getByText("R$ 2.000,00")).toBeInTheDocument()
    expect(screen.getByText("R$ 1.000,00")).toBeInTheDocument()
    expect(screen.getAllByText("100%").length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText("Booking")).not.toBeInTheDocument()
    expect(screen.queryByText(/reservas confirmadas/i)).not.toBeInTheDocument()
    expect(screen.getByText("Canal top")).toBeInTheDocument()
    expect(screen.getByText("Perda nº 1")).toBeInTheDocument()
  })
})
