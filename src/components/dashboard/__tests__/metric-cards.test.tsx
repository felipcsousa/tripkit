// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(() => cleanup())

import { MetricCards } from "../metric-cards"
import type { DashboardMetrics } from "@/domains/dashboard"

function makeMetrics(overrides: Partial<DashboardMetrics> = {}): DashboardMetrics {
  return {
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
    ...overrides,
  }
}

describe("MetricCards", () => {
  it("renders all four metric cards with the provided values", () => {
    render(
      <MetricCards
        metrics={{
          ...makeMetrics({
            newLeads: 12,
            pendingFollowUps: 3,
            closedPax: 5,
            monthlyRevenueCents: 2840000,
          }),
        }}
      />,
    )
    expect(screen.getByText("Novos interessados")).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("Follow-ups pendentes")).toBeInTheDocument()
    expect(screen.getByText("3")).toBeInTheDocument()
    expect(screen.getByText("Viajantes fechados")).toBeInTheDocument()
    expect(screen.getByText("5")).toBeInTheDocument()
    expect(screen.getByText("Recebimentos no mês")).toBeInTheDocument()
    expect(screen.getByText("R$ 28.400,00")).toBeInTheDocument()
  })

  it("shows '—' delta when all values are zero (new account)", () => {
    render(
      <MetricCards
        metrics={makeMetrics()}
      />,
    )
    const dashes = screen.getAllByText("—")
    expect(dashes.length).toBeGreaterThanOrEqual(4)
  })

  it("shows 'requer atenção' delta when there are pending follow-ups", () => {
    render(
      <MetricCards
        metrics={{
          ...makeMetrics({ pendingFollowUps: 2 }),
        }}
      />,
    )
    expect(screen.getByText(/requer atenção/i)).toBeInTheDocument()
  })
})
