// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { DashboardData } from "@/domains/dashboard"

const mocks = vi.hoisted(() => ({
  loadDashboardData: vi.fn(),
  DashboardActiveContent: vi.fn(({ data }: { data: DashboardData }) => (
    <div data-testid="dashboard-active-content">
      count:{data.trips.length}
    </div>
  )),
  DashboardEmptyState: vi.fn(() => (
    <div data-testid="dashboard-empty-state">
      <p>Sua operação começa com uma viagem</p>
    </div>
  )),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/dashboard/server", () => ({
  loadDashboardData: () => mocks.loadDashboardData(),
}))

vi.mock("@/app/(app)/dashboard/_components/dashboard-active-content", () => ({
  DashboardActiveContent: (props: { data: DashboardData }) =>
    mocks.DashboardActiveContent(props),
}))

vi.mock("@/app/(app)/dashboard/_components/dashboard-empty-state", () => ({
  DashboardEmptyState: () => mocks.DashboardEmptyState(),
}))

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <span data-href={href}>{children}</span>
  ),
}))

import DashboardPage from "../page"

const emptyMetrics = {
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
}

function makeTrip(overrides: Partial<{ id: string; name: string }> = {}) {
  return {
    id: "trip-1",
    name: "Jalapão Aventura",
    destination: "Tocantins",
    departureDate: "2027-06-15",
    returnDate: "2027-06-22",
    totalSpots: 20,
    filledSpots: 0,
    interestedCount: 0,
    status: "capturing" as const,
    revenue: 0,
    ...overrides,
  }
}

describe("DashboardPage — first-run composition boundary", () => {
  beforeEach(() => {
    mocks.loadDashboardData.mockReset()
    mocks.DashboardActiveContent.mockClear()
    mocks.DashboardEmptyState.mockClear()
  })

  it("renders DashboardEmptyState and hides the PageHeader primary action when the agency is on first run", async () => {
    mocks.loadDashboardData.mockResolvedValue({
      trips: [],
      metrics: emptyMetrics,
      isFirstRun: true,
    })

    const element = await DashboardPage()
    const html = renderToStaticMarkup(element)

    expect(mocks.DashboardEmptyState).toHaveBeenCalledTimes(1)
    expect(mocks.DashboardActiveContent).not.toHaveBeenCalled()

    expect(html).toContain("dashboard-empty-state")
    const headerMatch = html.match(/<header[\s\S]*?<\/header>/)
    expect(headerMatch).not.toBeNull()
    expect(headerMatch?.[0]).not.toMatch(/data-href="\/trips\/new"/)
  })

  it("does not render MetricCards, AdvancedMetrics, or any pipeline/payments panel on first run", async () => {
    mocks.loadDashboardData.mockResolvedValue({
      trips: [],
      metrics: emptyMetrics,
      isFirstRun: true,
    })

    const element = await DashboardPage()
    const html = renderToStaticMarkup(element)

    // The ghost-town panels from the previous implementation are gone.
    expect(html).not.toContain("Grupos ativos")
    expect(html).not.toContain("Pipeline consolidado")
    expect(html).not.toContain("Recebimentos")
    expect(html).not.toContain("Sem leads ativos")
    expect(html).not.toContain("Você ainda não tem viagens")
  })

  it("renders DashboardActiveContent and keeps the PageHeader primary action when the agency has data", async () => {
    mocks.loadDashboardData.mockResolvedValue({
      trips: [makeTrip({ id: "trip-X", name: "Maragogi" })],
      metrics: { ...emptyMetrics, newLeads: 2, monthlyRevenueCents: 150000, pipelineCount: 1 },
      isFirstRun: false,
    })

    const element = await DashboardPage()
    const html = renderToStaticMarkup(element)

    expect(mocks.DashboardActiveContent).toHaveBeenCalledTimes(1)
    expect(mocks.DashboardEmptyState).not.toHaveBeenCalled()

    const activeArgs = mocks.DashboardActiveContent.mock.calls[0]?.[0] as {
      data: DashboardData
    }
    expect(activeArgs.data.trips).toHaveLength(1)
    expect(activeArgs.data.metrics.newLeads).toBe(2)
    expect(activeArgs.data.metrics.monthlyRevenueCents).toBe(150000)

    expect(html).toMatch(/data-href="\/trips\/new"/)
    expect(html).not.toContain("dashboard-empty-state")
  })
})