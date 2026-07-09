// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { CustomerDetailView } from "../customer-detail-view"
import type { CustomerDetail360ViewModel } from "../customer-detail-adapters"

afterEach(() => cleanup())

const baseView: CustomerDetail360ViewModel = {
  customer: {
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
  },
  stats: {
    submissionsCount: 1,
    wonCount: 0,
    lifetimeRevenueCents: 0,
    activeInstallmentsCount: 0,
    overdueInstallmentsCount: 0,
    overdueAmountCents: 0,
    unpaidAmountCents: 0,
    lastActivityAt: null,
  },
  recentSubmissions: [],
  upcomingInstallments: [],
  trips: [],
  hasMoreSubmissions: false,
  hasMoreInstallments: false,
}

describe("<CustomerDetailView />", () => {
  it("renders the h1 with the customer full name", () => {
    render(<CustomerDetailView model={baseView} />)
    expect(screen.getByRole("heading", { level: 1, name: /Maria Silva/i })).toBeInTheDocument()
  })

  it("renders the three panels (Viagens, Interessados, Pagamentos)", () => {
    render(<CustomerDetailView model={baseView} />)
    expect(screen.getByRole("heading", { level: 2, name: /Viagens/ })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: /Interessados/ })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: /Pagamentos/ })).toBeInTheDocument()
  })

  it("renders the WhatsApp sticky CTA on mobile (md:hidden)", () => {
    render(<CustomerDetailView model={baseView} />)
    // AGENTS.md: assert behavior via testid/role, not Tailwind utility
    // classes that get rewritten by build tooling.
    expect(screen.getByTestId("sticky-mobile-whatsapp")).toBeInTheDocument()
  })

  it("uses z-10 for the mobile sticky CTA (AGENTS.md: sticky CTA = z-10; FAB = z-30; bottom nav = z-40)", () => {
    // Regression for C5: the sticky CTA had z-30, which collides with
    // the FAB layer. AGENTS.md locks the scale: bottom nav z-40, FAB
    // z-30, sticky CTA z-10. Pin the class so a future refactor cannot
    // re-introduce the bug.
    const { container } = render(<CustomerDetailView model={baseView} />)
    const sticky = container.querySelector('[data-testid="sticky-mobile-whatsapp"]') as HTMLElement | null
    expect(sticky).not.toBeNull()
    expect(sticky?.className).toMatch(/\bz-10\b/)
    expect(sticky?.className).not.toMatch(/\bz-30\b/)
  })

  it("uses pb-24 on the page root to clear the mobile sticky CTA + bottom nav (AGENTS.md + spec §4.6)", () => {
    // Regression for C5: the page root used pb-24 which left the bottom
    // 8px of content hidden under the sticky CTA. Spec §4.6 mandates
    // pb-24 on mobile. The desktop path resets to pb-0 (md:pb-0).
    const { container } = render(<CustomerDetailView model={baseView} />)
    const root = container.firstElementChild as HTMLElement | null
    expect(root).not.toBeNull()
    expect(root?.className).toMatch(/\bpb-24\b/)
  })

  it("renders one visible WhatsApp per breakpoint: PageHeader primary (desktop) + sticky-mobile (mobile)", () => {
    // docs/design.md: "Never render two yellow primary actions in the
    // same context." Exactly two WhatsApp buttons live in the document —
    // the PageHeader primary (desktop-only via `hidden md:inline-flex`)
    // and the sticky-mobile bar (mobile-only via `md:hidden`). The
    // identity card renders only E-mail + Call, never WhatsApp.
    render(<CustomerDetailView model={baseView} />)
    const waButtons = screen.getAllByRole("button", { name: /WhatsApp/i })
    expect(waButtons).toHaveLength(2)

    const [headerWa, stickyWa] = waButtons
    // PageHeader primary is the desktop canonical slot (not inside the sticky container).
    expect(headerWa.closest('[data-testid="sticky-mobile-whatsapp"]')).toBeNull()

    // sticky-mobile is the mobile canonical slot.
    expect(stickyWa.closest('[data-testid="sticky-mobile-whatsapp"]')).not.toBeNull()
  })

  it("renders no WhatsApp CTAs when phone is missing", () => {
    render(<CustomerDetailView model={{ ...baseView, customer: { ...baseView.customer, phone: "" } }} />)
    expect(screen.queryAllByRole("button", { name: /WhatsApp/i })).toHaveLength(0)
  })

  it("has no axe violations", async () => {
    const { container } = render(<CustomerDetailView model={baseView} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  describe("one editorial weight — Fraunces on the customer name", () => {
    it("the h1 customer name uses font-display (Fraunces editorial mode)", () => {
      render(<CustomerDetailView model={baseView} />)
      const h1 = screen.getByRole("heading", { level: 1 })
      expect(h1.className).toContain("font-display")
    })
  })
})
