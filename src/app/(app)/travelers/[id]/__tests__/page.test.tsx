// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

const notFoundMock = vi.fn<(...args: unknown[]) => unknown>(() => {
  const err = new Error("NEXT_HTTP_ERROR_FALLBACK;404")
  ;(err as Error & { __notFound: true }).__notFound = true
  throw err
})

vi.mock("next/navigation", () => ({
  notFound: (...args: unknown[]) => notFoundMock(...args),
}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: vi.fn(async () => "a-1"),
}))

const fullDetail = {
  customer: {
    id: "11111111-1111-4111-8111-111111111111",
    fullName: "Maria Silva",
    email: "maria@example.com",
    phone: "+55 11 99999-9999",
    agencyId: "a-1",
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-10T00:00:00.000Z",
    submissionsCount: 3,
    wonCount: 1,
    lifetimeRevenueCents: 150_000,
    lastActivityAt: "2026-06-10T00:00:00.000Z",
    status: "recorrente" as const,
  },
  submissions: [],
  installments: [],
  hasMoreSubmissions: false,
  hasMoreInstallments: false,
  stats: {
    submissionsCount: 3,
    wonCount: 1,
    lifetimeRevenueCents: 150_000,
    activeInstallmentsCount: 0,
    overdueInstallmentsCount: 0,
    overdueAmountCents: 0,
    lastActivityAt: "2026-06-10T00:00:00.000Z",
  },
}

const { loadCustomerFullDetailMock } = vi.hoisted(() => ({
  loadCustomerFullDetailMock: vi.fn<(...args: unknown[]) => Promise<typeof fullDetail | null>>(
    async () => fullDetail
  ),
}))

vi.mock("@/domains/travelers/server", () => ({
  loadCustomerFullDetail: (...args: unknown[]) => loadCustomerFullDetailMock(...args),
}))

vi.mock("@/components/customers/customer-detail-view", () => ({
  CustomerDetailView: ({ model }: { model: { customer: { fullName: string } } }) => (
    <div data-testid="customer-detail-view">
      <h1>{model.customer.fullName}</h1>
    </div>
  ),
}))

import Page from "../page"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  loadCustomerFullDetailMock.mockResolvedValue(fullDetail)
  vi.mocked(getCurrentAgencyId).mockResolvedValue("a-1")
})

describe("/travelers/[id] page", () => {
  it("renders the CustomerDetailView with the loaded customer full detail", async () => {
    const jsx = await Page({ params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) })
    render(jsx as React.ReactElement)
    expect(screen.getByTestId("customer-detail-view")).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: /Maria Silva/i })).toBeInTheDocument()
  })

  it("calls notFound when the agency id is missing", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValueOnce(null)
    await expect(
      Page({ params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) })
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404")
    expect(notFoundMock).toHaveBeenCalled()
  })

  it("calls notFound when the traveler does not belong to the agency", async () => {
    loadCustomerFullDetailMock.mockResolvedValueOnce(null)
    await expect(
      Page({ params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) })
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404")
    expect(notFoundMock).toHaveBeenCalled()
  })
})
