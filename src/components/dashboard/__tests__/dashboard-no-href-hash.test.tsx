// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

const mocks = vi.hoisted(() => ({
  loadDashboardData: vi.fn(),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/dashboard/server", () => ({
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
    closedPax: 0,
    monthlyRevenueCents: 0,
    revenueLast30dCents: 0,
    pipelineCount: 0,
    publishedCount: 0,
    leadConversionRate: null,
    pipelineValueCents: 0,
    lossBreakdown: [],
  },
  isFirstRun: true,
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
