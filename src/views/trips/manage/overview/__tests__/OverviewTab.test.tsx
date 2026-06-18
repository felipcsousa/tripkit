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
    bookingConfirmed: { confirmed: 1, total: 2 },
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
}

describe("OverviewTab", () => {
  it("renders the Distribuição por status section, 3 new metric cards, and health row", async () => {
    const jsx = await OverviewTab({ trip })
    render(jsx)
    expect(screen.getByText("Distribuição por status")).toBeInTheDocument()
    expect(screen.getByText(/onde estão seus leads agora/i)).toBeInTheDocument()
    expect(screen.getAllByText("R$ 2.000,00").length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText("R$ 1.000,00").length).toBeGreaterThanOrEqual(2)
    expect(
      screen.getAllByText((_, node) => node?.textContent?.replace(/\s+/g, " ").match(/booking:\s*1\/2/i) !== null).length
    ).toBeGreaterThanOrEqual(1)
    expect(
      screen.getAllByText((_, node) => node?.textContent?.replace(/\s+/g, " ").match(/canal top:.*whatsapp/i) !== null).length
    ).toBeGreaterThanOrEqual(1)
    expect(
      screen.getAllByText((_, node) => node?.textContent?.replace(/\s+/g, " ").match(/perda nº 1:.*preço/i) !== null).length
    ).toBeGreaterThanOrEqual(1)
  })
})
