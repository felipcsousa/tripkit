// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { DashboardData } from "@/domains/dashboard"

import { DashboardActiveContent } from "../dashboard-active-content"

const data = {
  trips: [
    {
      id: "trip-1",
      name: "BATATA COM ARROZ",
      destination: "Araguari",
      departureDate: "2026-06-07",
      returnDate: "2026-06-14",
      totalSpots: 20,
      filledSpots: 10,
      interestedCount: 9,
      status: "capturing",
      revenue: 800000,
    },
  ],
  metrics: {
    newLeads: 4,
    pendingFollowUps: 1,
    closedPax: 2,
    monthlyRevenueCents: 48000000,
    revenueLast30dCents: 80000000,
    pipelineCount: 2,
    publishedCount: 1,
    leadConversionRate: 0.3,
    pipelineValueCents: 30000000,
    lossBreakdown: [{ reason: "price", count: 7 }],
  },
  upcomingInstallments: [],
  isFirstRun: false,
  wonWithoutPlanCount: 0,
} as unknown as DashboardData

describe("DashboardActiveContent — editorial composition", () => {
  const html = renderToStaticMarkup(<DashboardActiveContent data={data} />)

  it("renders the hero metric section with the monthly-revenue label and value", () => {
    expect(html).toContain("A receber este mês")
    // 48000000 cents = R$ 480.000,00
    expect(html).toContain("R$ 480.000")
    expect(html).toContain(",00")
  })

  it("renders supporting stats derived from metrics", () => {
    expect(html).toContain("Conversão 30d")
    expect(html).toContain("30%")
    expect(html).toContain("Novos interessados")
    expect(html).toContain("4")
  })

  it("renders the checklist section title", () => {
    expect(html).toContain("Passos pra fechar o mês")
  })

  it("renders the trips pipeline with trip name and pipeline bars", () => {
    expect(html).toContain("Suas viagens")
    expect(html).toContain("BATATA COM ARROZ")
    expect(html).toContain("Pipeline")
    expect(html).toContain("Em negociação")
    expect(html).toContain("Ganho (30d)")
    expect(html).toContain("Perdido · Preço")
  })

  it("does not render the legacy card-grid panels", () => {
    expect(html).not.toContain("Grupos ativos")
    expect(html).not.toContain("Pipeline consolidado")
  })

  it("does not render won-without-plan callout when count is 0", () => {
    expect(html).not.toContain("sem plano")
  })

  it("renders won-without-plan callout when count > 0", () => {
    const dataWithPlans = { ...data, wonWithoutPlanCount: 2 } as unknown as DashboardData
    const htmlWithPlans = renderToStaticMarkup(<DashboardActiveContent data={dataWithPlans} />)
    expect(htmlWithPlans).toContain("sem plano")
    expect(htmlWithPlans).toContain("2")
  })
})
