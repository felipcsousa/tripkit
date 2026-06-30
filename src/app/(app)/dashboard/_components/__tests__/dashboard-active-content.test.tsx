// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { DashboardData } from "@/domains/dashboard"

vi.mock("@/components/dashboard/metric-cards", () => ({
  MetricCards: () => null,
}))
vi.mock("@/components/dashboard/advanced-metrics", () => ({
  AdvancedMetrics: () => null,
}))
vi.mock("@/components/dashboard/groups-table", () => ({
  GroupsTable: () => null,
}))
vi.mock("@/components/dashboard/pipeline", () => ({
  Pipeline: () => null,
}))
vi.mock("@/components/dashboard/payments-table", () => ({
  PaymentsTable: () => null,
}))
vi.mock("@/components/trips/trip-summary-adapters", () => ({
  toTripSummaryViewsFromDashboardTrips: () => [],
}))

import { DashboardActiveContent } from "../dashboard-active-content"

const data = {
  trips: [],
  metrics: {
    newLeads: 0,
    pendingFollowUps: 0,
    closedPax: 0,
    monthlyRevenueCents: 0,
    revenueLast30dCents: 0,
    pipelineCount: 0,
    publishedCount: 0,
    leadConversionRate: null,
    pipelineValueCents: 0,
    lossBreakdown: [],
  },
} as unknown as DashboardData

describe("DashboardActiveContent — receivables panel", () => {
  it("titles the payments panel 'Recebíveis' (not the legacy 'Recebimentos')", () => {
    const html = renderToStaticMarkup(<DashboardActiveContent data={data} />)
    expect(html).toContain("Recebíveis")
    expect(html).not.toContain("Recebimentos")
  })

  it("links the 'Ver todos' action to the real /receivables route (not the /recebimentos stub)", () => {
    const html = renderToStaticMarkup(<DashboardActiveContent data={data} />)
    expect(html).toMatch(/href="\/receivables"/)
    expect(html).not.toMatch(/href="\/recebimentos"/)
  })
})
