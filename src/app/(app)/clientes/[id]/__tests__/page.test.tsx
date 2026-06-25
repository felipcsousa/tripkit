// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import Page from "../page"

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: vi.fn(async () => "a-1"),
}))

const detail = {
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
}

vi.mock("@/domains/travelers/services/customers", () => ({
  loadCustomerDetail: vi.fn(async () => detail),
}))

afterEach(() => cleanup())

describe("/clientes/[id] page", () => {
  it("renders the customer name and identity section", async () => {
    const jsx = await Page({ params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) })
    render(jsx as React.ReactElement)
    expect(screen.getAllByRole("heading", { name: /Maria Silva/i }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/maria@example.com/i).length).toBeGreaterThan(0)
  })

  it("renders a contact actions row with email and whatsapp", async () => {
    const jsx = await Page({ params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) })
    render(jsx as React.ReactElement)
    expect(screen.getByRole("link", { name: /Enviar e-mail/i })).toHaveAttribute("href", "mailto:maria@example.com")
    expect(screen.getByRole("link", { name: /Abrir conversa no WhatsApp/i })).toHaveAttribute(
      "href",
      expect.stringContaining("wa.me"),
    )
  })
})
