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

  it("renders the Próximos passos panel (inlined from OverviewSections)", async () => {
    const jsx = await OverviewTab({ trip })
    render(jsx)
    expect(screen.getByText("Próximos passos")).toBeInTheDocument()
    // The Próximos passos panel lives next to the metric strip and
    // provides a Ver formulário link to the public form.
    expect(screen.getByText(/ver formulário/i)).toBeInTheDocument()
    // The 'capturing' description is the default for non-draft trips.
    expect(
      screen.getByText(/sua viagem está captando/i),
    ).toBeInTheDocument()
  })

  it("renders the five MetricTile tiles from a single local helper (no MetricCard import)", async () => {
    const jsx = await OverviewTab({ trip })
    const { container } = render(jsx)
    // The 5 tile occurrences: Ocupação, Receita, Pipeline orçado,
    // Canal top, Perda nº 1. Each renders a `data-testid="metric-tile"`
    // wrapper (the local MetricTile helper) so the count is exact.
    const tiles = container.querySelectorAll("[data-testid='metric-tile']")
    expect(tiles).toHaveLength(5)
  })

  it("MetricTile values render in font-mono tabular-nums (mono rule, design.md §3)", async () => {
    const jsx = await OverviewTab({ trip })
    const { container } = render(jsx)
    // The MetricTile value span carries the locked mono+tabular-nums pair
    // (matching the same lock on TripSummary/HeroMetric). We assert that
    // every tile's value span carries both classes.
    const tiles = Array.from(
      container.querySelectorAll("[data-testid='metric-tile']"),
    )
    expect(tiles.length).toBeGreaterThan(0)
    for (const tile of tiles) {
      const value = tile.querySelector("[data-testid='metric-tile-value']")
      expect(value).not.toBeNull()
      expect(value?.className).toMatch(/\bfont-mono\b/)
      expect(value?.className).toMatch(/\btabular-nums\b/)
    }
  })

  it("MetricTile surfaces do not paint with bg-primary (yellow scarcity, design.md §2)", async () => {
    const jsx = await OverviewTab({ trip })
    const { container } = render(jsx)
    const tiles = Array.from(
      container.querySelectorAll("[data-testid='metric-tile']"),
    )
    expect(tiles.length).toBeGreaterThan(0)
    for (const tile of tiles) {
      // Surfaces that recede (bg-muted/30 + hairline border) — never
      // yellow. The class is checked on the tile itself (not its
      // descendants) to avoid false positives from descendants that
      // legitimately use yellow (e.g., a future CTA inside a tile).
      expect(tile.className).not.toMatch(/\bbg-primary\b/)
      expect(tile.className).not.toMatch(/\bbg-primary\//)
    }
  })

  it("MetricTile uses the contained-surface chrome token (border-border-subtle), not the editorial hairline", async () => {
    // docs/design.md §6 Do's reserves `border-border-hairline` for
    // editorial content sections (separators between major sections on
    // a page). The recede-tone metric tile is a contained-surface
    // card, not an editorial divider — it must use the contained-
    // surface chrome token (`border-border-subtle`), matching the
    // same token used on `Panel` headers and table column headers.
    const jsx = await OverviewTab({ trip })
    const { container } = render(jsx)
    const tiles = Array.from(
      container.querySelectorAll("[data-testid='metric-tile']"),
    )
    expect(tiles.length).toBe(5)
    for (const tile of tiles) {
      // Editorial hairline reserved for content sections only.
      expect(tile.className).not.toMatch(/\bborder-border-hairline\b/)
      // Contained-surface chrome (Panel header / table header token).
      expect(tile.className).toMatch(/\bborder-border-subtle\b/)
    }
  })
})
