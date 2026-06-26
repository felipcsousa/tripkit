// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { WhatsAppButton } from "../whatsapp-button"
import type { CustomerView } from "@/domains/travelers"

afterEach(() => cleanup())

const baseCustomer: CustomerView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 11 99999-9999",
  agencyId: "a-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  submissionsCount: 0,
  wonCount: 0,
  lifetimeRevenueCents: 0,
  lastActivityAt: null,
  status: "novo",
}

describe("<WhatsAppButton />", () => {
  it("renders an anchor with the wa.me href for a customer with a phone", () => {
    render(<WhatsAppButton customer={baseCustomer} />)
    const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\//)
    expect(link.getAttribute("target")).toBe("_blank")
    expect(link.getAttribute("rel")).toBe("noopener noreferrer")
  })

  it("renders nothing when the customer has no phone (no broken anchor)", () => {
    render(<WhatsAppButton customer={{ ...baseCustomer, phone: "" }} />)
    expect(screen.queryByRole("button", { name: /Conversar no WhatsApp/i })).toBeNull()
  })

  it("sticky-mobile variant renders a full-width button", () => {
    render(
      <WhatsAppButton customer={baseCustomer} variant="sticky-mobile" />
    )
    const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
    expect(link).toBeInTheDocument()
    expect(link.className).toMatch(/\bw-full\b/)
  })

  it("honors an explicit className override", () => {
    render(
      <WhatsAppButton customer={baseCustomer} className="custom-class" />
    )
    const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
    expect(link.className).toMatch(/custom-class/)
  })

  it("embeds the localized greeting with the customer's first name in the wa.me text param", () => {
    render(<WhatsAppButton customer={baseCustomer} />)
    const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
    const href = link.getAttribute("href") ?? ""
    // First name "Maria" + Olá greeting; encoded with %C3%A1 for 'á'.
    expect(href).toMatch(/text=Ol%C3%A1%20Maria/)
  })
})