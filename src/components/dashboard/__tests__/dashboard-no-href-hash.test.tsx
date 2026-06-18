// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

const mocks = vi.hoisted(() => ({
  loadDashboardData: vi.fn(),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/trips/services/dashboard", () => ({
  loadDashboardData: () => mocks.loadDashboardData(),
}))

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

import DashboardPage from "@/app/(app)/dashboard/page"

const emptyDashboard = {
  trips: [],
  metrics: {
    newLeads: 0,
    pendingFollowUps: 0,
    closedClients: 0,
    monthlyRevenueCents: 0,
    pipelineCount: 0,
    conversionRatePercent: 0,
    pipelineValueCents: 0,
    lossBreakdown: [],
  },
  hasData: false,
}

describe("DashboardPage — composition rules (no href=\"#\")", () => {
  beforeEach(() => {
    mocks.loadDashboardData.mockReset()
    mocks.loadDashboardData.mockResolvedValue(emptyDashboard)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("dashboard does not render any `href=\"#\"` placeholders", async () => {
    const element = await DashboardPage()
    const html = renderToStaticMarkup(element)

    expect(html).not.toMatch(/href="#"/)
  })
})
