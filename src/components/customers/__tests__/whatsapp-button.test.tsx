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

  // G1 — Yellow scarcity: WhatsAppButton is a reactive contact action, not
  // a primary creation CTA. It must NOT use the default yellow variant. The
  // contact action should use `variant="dark"` or `outline`.
  // See docs/design.md "Passport Yellow Rule".
  describe("class contract: yellow scarcity (G1)", () => {
    it("default variant is NOT the yellow primary (bg-primary)", () => {
      render(<WhatsAppButton customer={baseCustomer} />)
      const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
      expect(link.className).not.toMatch(/\bbg-primary\b/)
    })

    it("sticky-mobile variant is also NOT yellow primary", () => {
      render(
        <WhatsAppButton customer={baseCustomer} variant="sticky-mobile" />,
      )
      const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
      expect(link.className).not.toMatch(/\bbg-primary\b/)
    })

    it("default variant uses dark or outline structural styling", () => {
      // Acceptable structural tokens: bg-foreground (dark) OR outline's
      // `border-border bg-card hover:bg-muted`. We assert the bg-foreground
      // branch (the canonical 'dark' variant) covers the default variant.
      render(<WhatsAppButton customer={baseCustomer} />)
      const link = screen.getByRole("button", { name: /Conversar no WhatsApp/i })
      const cls = link.className
      const isStructural =
        /\bbg-foreground(\b|\/)/.test(cls) ||
        /\bborder-border\b/.test(cls) ||
        /\bbg-card\b/.test(cls)
      expect(isStructural).toBe(true)
    })

    it("preserves anchor href/target/rel/sticky behavior after variant swap", () => {
      // Regression guard: only the variant changes; the link contract and
      // sticky full-width behavior must remain identical.
      const { rerender } = render(
        <WhatsAppButton customer={baseCustomer} />,
      )
      const defaultLink = screen.getByRole("button", {
        name: /Conversar no WhatsApp/i,
      })
      const defaultHref = defaultLink.getAttribute("href")
      const defaultTarget = defaultLink.getAttribute("target")
      const defaultRel = defaultLink.getAttribute("rel")
      expect(defaultHref).toMatch(/^https:\/\/wa\.me\//)
      expect(defaultTarget).toBe("_blank")
      expect(defaultRel).toBe("noopener noreferrer")

      rerender(
        <WhatsAppButton customer={baseCustomer} variant="sticky-mobile" />,
      )
      const stickyLink = screen.getByRole("button", {
        name: /Conversar no WhatsApp/i,
      })
      expect(stickyLink.getAttribute("href")).toBe(defaultHref)
      expect(stickyLink.getAttribute("target")).toBe(defaultTarget)
      expect(stickyLink.getAttribute("rel")).toBe(defaultRel)
      expect(stickyLink.className).toMatch(/\bw-full\b/)
    })
  })
})