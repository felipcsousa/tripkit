// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"

import { CustomerActionCluster } from "../customer-action-cluster"
import type { CustomerView } from "@/domains/travelers"

afterEach(() => cleanup())

const base: CustomerView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 (11) 98888-1234",
  agencyId: "a-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  submissionsCount: 0,
  wonCount: 0,
  lifetimeRevenueCents: 0,
  lastActivityAt: null,
  status: "novo",
}

describe("<CustomerActionCluster />", () => {
  it("renders Email and Phone buttons when the customer has all fields (no WhatsApp — single primary rule)", () => {
    const { container } = render(<CustomerActionCluster customer={base} />)
    const mailLink = container.querySelector('a[aria-label="Enviar e-mail"]')
    expect(mailLink).toHaveAttribute("href", "mailto:maria@example.com")
    const telLink = container.querySelector('a[aria-label="Ligar"]')
    expect(telLink).toHaveAttribute("href", "tel:+55(11)98888-1234")
  })

  it("does not render a WhatsApp button (WhatsApp belongs in ONE canonical slot per breakpoint)", () => {
    const { container } = render(<CustomerActionCluster customer={base} />)
    expect(container.querySelector('a[aria-label*="WhatsApp" i]')).toBeNull()
  })

  it("hides Phone when phone is missing (Email always renders)", () => {
    const { container } = render(<CustomerActionCluster customer={{ ...base, phone: "" }} />)
    expect(container.querySelector('a[aria-label="Ligar"]')).toBeNull()
    expect(container.querySelector('a[aria-label*="WhatsApp" i]')).toBeNull()
    expect(container.querySelector('a[aria-label="Enviar e-mail"]')).not.toBeNull()
  })

  it("size='sm' applies the small button primitive size (h-9)", () => {
    const { container } = render(<CustomerActionCluster customer={base} size="sm" />)
    const buttons = container.querySelectorAll('[data-slot="button"]')
    expect(buttons.length).toBeGreaterThan(0)
    for (const b of buttons) {
      expect(b.className).toMatch(/h-9/)
    }
  })

  it("default size='md' uses h-11 from default variant", () => {
    const { container } = render(<CustomerActionCluster customer={base} />)
    const buttons = container.querySelectorAll('[data-slot="button"]')
    expect(buttons.length).toBeGreaterThan(0)
    for (const b of buttons) {
      expect(b.className).toMatch(/h-11/)
    }
  })
})