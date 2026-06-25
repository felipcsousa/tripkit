// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"
import { CustomerSummary } from "../customer-summary"
import { toCustomerListViewFromCustomerView } from "../customer-summary-adapters"
import type { CustomerView } from "@/domains/travelers"

const base: CustomerView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 11 99999-9999",
  agencyId: "a-1",
  createdAt: "2026-06-01T00:00:00.000Z",
  updatedAt: "2026-06-10T00:00:00.000Z",
  submissionsCount: 3,
  wonCount: 1,
  lifetimeRevenueCents: 0,
  lastActivityAt: "2026-06-10T00:00:00.000Z",
      status: "recorrente" as const,
}

afterEach(() => cleanup())

describe("<CustomerSummary /> a11y", () => {
  it("has no violations on list-row (wrapped in role=table)", async () => {
    const { container } = render(
      <div role="table" aria-label="Lista de clientes">
        <CustomerSummary
          customer={toCustomerListViewFromCustomerView(base)}
          variant="list-row"
        />
      </div>,
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it("has no violations on mobile-card", async () => {
    const { container } = render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="mobile-card"
      />,
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
