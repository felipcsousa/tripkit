// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { CustomerInsightBanner } from "../customer-insight-banner"
import type { CustomerDetail360ViewModel } from "../customer-detail-adapters"

afterEach(() => cleanup())

const baseCustomer: CustomerDetail360ViewModel["customer"] = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 11 99999-9999",
  agencyId: "a-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  submissionsCount: 1,
  wonCount: 0,
  lifetimeRevenueCents: 0,
  lastActivityAt: null,
  status: "novo",
}

const baseStats: CustomerDetail360ViewModel["stats"] = {
  submissionsCount: 1,
  wonCount: 0,
  lifetimeRevenueCents: 0,
  activeInstallmentsCount: 0,
  overdueInstallmentsCount: 0,
  overdueAmountCents: 0,
  unpaidAmountCents: 0,
  lastActivityAt: null,
}

function model(overrides: Partial<CustomerDetail360ViewModel>): CustomerDetail360ViewModel {
  return {
    customer: baseCustomer,
    stats: baseStats,
    recentSubmissions: [],
    upcomingInstallments: [],
    trips: [],
    hasMoreSubmissions: false,
    hasMoreInstallments: false,
    ...overrides,
  }
}

describe("<CustomerInsightBanner /> — overdue problem escalates to InsightCallout", () => {
  it("renders nothing when there is no insight (clean recurring customer, recent activity)", () => {
    const { container } = render(
      <CustomerInsightBanner
        model={model({
          customer: { ...baseCustomer, status: "recorrente", submissionsCount: 5 },
          stats: { ...baseStats, lastActivityAt: "2026-07-08T00:00:00.000Z" },
        })}
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  it("renders an InsightCallout (terracota soft + left border) when the customer is overdue", () => {
    const { container } = render(
      <CustomerInsightBanner
        model={model({
          stats: {
            ...baseStats,
            overdueInstallmentsCount: 2,
            overdueAmountCents: 75000,
          },
        })}
      />,
    )
    const aside = container.querySelector("aside")
    expect(aside).not.toBeNull()
    expect(aside!.className).toContain("bg-accent-terracota-soft")
    expect(aside!.className).toContain("border-accent-terracota-line")
  })

  it("the overdue InsightCallout carries a Fraunces display headline", () => {
    const { container } = render(
      <CustomerInsightBanner
        model={model({
          stats: {
            ...baseStats,
            overdueInstallmentsCount: 3,
            overdueAmountCents: 150000,
          },
        })}
      />,
    )
    const headline = container.querySelector(".font-display")
    expect(headline).not.toBeNull()
    expect(headline!.textContent).toMatch(/atrasad/)
  })

  it("non-overdue insights do NOT escalate to the InsightCallout", () => {
    const { container } = render(
      <CustomerInsightBanner model={model({})} />,
    )
    expect(container.querySelector("aside")).toBeNull()
  })

  it("the overdue InsightCallout surfaces the overdue amount in the headline", () => {
    const { container } = render(
      <CustomerInsightBanner
        model={model({
          stats: {
            ...baseStats,
            overdueInstallmentsCount: 2,
            overdueAmountCents: 75000,
          },
        })}
      />,
    )
    const aside = container.querySelector("aside")
    expect(aside).not.toBeNull()
    // Intl.NumberFormat emits a non-breaking space (U+00A0) in pt-BR;
    // \s matches both regular space and NBSP.
    expect(aside!.textContent ?? "").toMatch(/R\$\s*750,00/)
  })

  it("the overdue BRL amount inside the callout headline renders in font-mono", () => {
    const { container } = render(
      <CustomerInsightBanner
        model={model({
          stats: {
            ...baseStats,
            overdueInstallmentsCount: 2,
            overdueAmountCents: 75000,
          },
        })}
      />,
    )
    const headline = container.querySelector("aside .font-display")
    expect(headline).not.toBeNull()
    const amountNode = Array.from(headline!.querySelectorAll("span")).find(
      (n) => /R\$\s*750,00/.test(n.textContent ?? ""),
    )
    expect(amountNode).toBeDefined()
    expect(amountNode!.className).toContain("font-mono")
  })
})