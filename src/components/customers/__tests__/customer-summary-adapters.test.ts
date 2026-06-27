import { describe, it, expect } from "vitest"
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
  lifetimeRevenueCents: 150_000,
  lastActivityAt: "2026-06-10T00:00:00.000Z",
      status: "recorrente" as const,
}

describe("toCustomerListViewFromCustomerView", () => {
  it("builds an href from id", () => {
    const view = toCustomerListViewFromCustomerView(base)
    expect(view.href).toBe(`/travelers/${base.id}`)
  })

  it("preserves fullName and splits first name", () => {
    const view = toCustomerListViewFromCustomerView(base)
    expect(view.fullName).toBe("Maria Silva")
    expect(view.firstName).toBe("Maria")
  })

  it("picks the first letter of the first name", () => {
    const view = toCustomerListViewFromCustomerView(base)
    expect(view.avatarInitial).toBe("M")
  })

  it("handles null lastActivityAt", () => {
    const view = toCustomerListViewFromCustomerView({ ...base, lastActivityAt: null })
    expect(view.lastActivityAt).toBeNull()
  })

  it("falls back to fullName when split returns empty (single-word name)", () => {
    const view = toCustomerListViewFromCustomerView({ ...base, fullName: "Madonna" })
    expect(view.firstName).toBe("Madonna")
    expect(view.avatarInitial).toBe("M")
  })
})
