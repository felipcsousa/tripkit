// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, act } from "@testing-library/react"
import Page from "../page"

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: vi.fn(async () => "a-1"),
}))

const list = {
  rows: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "Maria Silva",
      email: "maria@example.com",
      phone: "",
      agencyId: "a-1",
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-10T00:00:00.000Z",
      submissionsCount: 3,
      wonCount: 1,
      lifetimeRevenueCents: 150_000,
      lastActivityAt: "2026-06-10T00:00:00.000Z",
      status: "recorrente" as const,
    },
  ],
  totalCount: 1,
  nextCursor: null,
}

vi.mock("@/domains/travelers/services/customers", () => ({
  loadCustomersDirectory: vi.fn(async () => list),
}))

vi.mock("@/views/travelers/list/TravelersList", () => ({
  TravelersList: ({ initialPage }: { initialPage: { rows: unknown[]; totalCount: number } }) => (
    <div data-testid="travelers-list-stub">
      Stub listing {initialPage.rows.length} of {initialPage.totalCount}
    </div>
  ),
}))

afterEach(() => cleanup())

describe("/travelers page", () => {
  it("renders PageHeader with title Clientes", async () => {
    const jsx = await Page()
    await act(async () => {
      render(jsx as React.ReactElement)
    })
    expect(screen.getByRole("heading", { name: /Clientes/i })).toBeInTheDocument()
    expect(screen.getByText(/1 cliente registrado/i)).toBeInTheDocument()
  })

  it("renders the clientes list component with the initial page", async () => {
    const jsx = await Page()
    await act(async () => {
      render(jsx as React.ReactElement)
    })
    expect(screen.getByTestId("travelers-list-stub")).toBeInTheDocument()
  })

  it("renders the empty-state copy when there are no customers", async () => {
    vi.resetModules()
    vi.doMock("@/domains/_shared/current-agency", () => ({
      getCurrentAgencyId: vi.fn(async () => "a-1"),
    }))
    vi.doMock("@/domains/travelers/services/customers", () => ({
      loadCustomersDirectory: vi.fn(async () => ({
        rows: [],
        totalCount: 0,
        nextCursor: null,
      })),
    }))
    const { default: EmptyPage } = await import("../page")
    const jsx = await EmptyPage()
    render(jsx as React.ReactElement)
    expect(screen.getByText(/Seus clientes e leads aparecem aqui/i)).toBeInTheDocument()
    vi.doUnmock("@/domains/travelers/services/customers")
    vi.doUnmock("@/domains/_shared/current-agency")
  })
})
