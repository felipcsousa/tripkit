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
  it("renders an editorial Clientes PageHeader when there is an active agency", async () => {
    const jsx = await Page()
    await act(async () => {
      render(jsx as React.ReactElement)
    })
    const h1 = screen.getByRole("heading", { name: /Clientes/i })
    expect(h1).toHaveClass("font-display")
    expect(h1).toHaveClass("text-5xl")
  })

  it("renders an editorial Clientes PageHeader when there is no active agency", async () => {
    vi.resetModules()
    vi.doMock("@/domains/_shared/current-agency", () => ({
      getCurrentAgencyId: vi.fn(async () => null),
    }))
    const { default: NoAgencyPage } = await import("../page")
    const jsx = await NoAgencyPage()
    render(jsx as React.ReactElement)
    const h1 = screen.getByRole("heading", { name: /Clientes/i })
    expect(h1).toHaveClass("font-display")
    expect(h1).toHaveClass("text-5xl")
    vi.doUnmock("@/domains/_shared/current-agency")
  })

  it("teaches the three-door map in the PageHeader description when there is at least one customer", async () => {
    // Spec: when totalCount > 0, the description must show the count
    // plus the route map for the three operational surfaces
    // (Clientes, Recebíveis, Interessados). Singular "1 pessoa".
    const jsx = await Page()

    const { container } = await act(async () => render(jsx as React.ReactElement))
    const headerText = (container.textContent ?? "").replace(/\s+/g, " ")
    expect(headerText).toMatch(
      /1 pessoa\s*·\s*Histórico e pendências por pessoa\.\s*Cobrança do dia em Recebíveis\.\s*Vendas em andamento ficam em Interessados, na viagem\./i,
    )
    // Legacy "cliente registrado" wording is removed.
    expect(screen.queryByText(/cliente registrado/i)).not.toBeInTheDocument()
  })

  it("uses plural 'pessoas' when the directory has more than one customer", async () => {
    vi.resetModules()
    vi.doMock("@/domains/_shared/current-agency", () => ({
      getCurrentAgencyId: vi.fn(async () => "a-1"),
    }))
    vi.doMock("@/domains/travelers/services/customers", () => ({
      loadCustomersDirectory: vi.fn(async () => ({
        ...list,
        totalCount: 7,
        rows: [
          ...list.rows,
          {
            ...list.rows[0],
            id: "22222222-2222-4222-8222-222222222222",
            fullName: "João Pereira",
            email: "joao@example.com",
          },
        ],
      })),
    }))
    const { default: PluralPage } = await import("../page")
    const jsx = await PluralPage()
    const { container } = render(jsx as React.ReactElement)
    const headerText = (container.textContent ?? "").replace(/\s+/g, " ")
    expect(headerText).toMatch(
      /7 pessoas\s*·\s*Histórico e pendências por pessoa\.\s*Cobrança do dia em Recebíveis\.\s*Vendas em andamento ficam em Interessados, na viagem\./i,
    )
    vi.doUnmock("@/domains/travelers/services/customers")
    vi.doUnmock("@/domains/_shared/current-agency")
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
