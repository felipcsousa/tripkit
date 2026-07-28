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
import type { CustomerNextAction } from "@/domains/travelers/services/customer-next-action"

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
  wonWithoutPlan: null,
  followUp: null,
  nextAction: null,
}

const collectAction: CustomerNextAction = {
  kind: "collect",
  label: "Cobrar R$ 750,00",
  href: "/receivables?traveler=11111111-1111-4111-8111-111111111111",
  headline: "2 parcelas em atraso",
  body: "Entre em contato para regularizar o pagamento.",
  callout: true,
}

describe("<CustomerDetailView />", () => {
  it("renders the h1 with the customer full name", () => {
    render(<CustomerDetailView model={baseView} />)
    expect(screen.getByRole("heading", { level: 1, name: /Maria Silva/i })).toBeInTheDocument()
  })

  it("renders the two panels (Viagens de interesse, Pagamentos) and never a separate Inscrições panel", () => {
    // Truth-in-labeling: the trips panel is interest-derived from
    // demonstrated submissions, not confirmed travel. It counts UNIQUE
    // trip groups, so its heading is "Viagens de interesse" — distinct
    // from "Inscrições", which counted submission records on a separate
    // panel. P1 critique: collapse the duplicate panel into the trips
    // surface (submission rows nest under their trip inside
    // `CustomerTripsPanel`), so the 360 has one participation surface.
    render(<CustomerDetailView model={baseView} />)
    expect(
      screen.getByRole("heading", { level: 2, name: /^Viagens de interesse$/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2, name: /Pagamentos/ })).toBeInTheDocument()
    // The duplicate Inscrições h2 must be GONE — the trips panel owns
    // submission history now.
    expect(screen.queryByRole("heading", { level: 2, name: /^Inscrições$/ })).not.toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { level: 2, name: /^Viagens$/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { level: 2, name: /^Interesses$/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { level: 2, name: /^Interessados$/ }),
    ).not.toBeInTheDocument()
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
    // design.md: "Never render two yellow primary actions in the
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

  describe("next-action block ownership of the PageHeader description", () => {
    it("does NOT render the legacy CustomerInsightBanner — only the next-action block owns the slot", () => {
      // Regression for the customer-next-action-loop cycle: the fiche
      // must surface a single prioritized CTA, not the previous passive
      // banner + competing WhatsApp primary. Even when nextAction is
      // null, no second banner can creep in.
      const { container } = render(<CustomerDetailView model={baseView} />)
      // The old banner reused InsightCallout for overdue. With null
      // nextAction the page must not render a terracota callout.
      const aside = container.querySelector("aside")
      expect(aside).toBeNull()
    })

    it("renders the overdue InsightCallout from the next-action block when kind is collect", () => {
      const { container } = render(
        <CustomerDetailView model={{ ...baseView, nextAction: collectAction }} />,
      )
      const aside = container.querySelector("aside")
      expect(aside).not.toBeNull()
      expect(aside!.className).toContain("bg-accent-terracota-soft")
    })

    it("does NOT render the muted description wrapper when the callout is required", () => {
      // Spec: `InsightCallout` must NOT sit inside `PageHeader
      // description` — that wrapper is `text-sm text-muted-foreground
      // max-w-2xl` and would dim the terracota warning. The collect
      // action owns a full-width section BELOW the header instead. We
      // assert this by checking that the muted description wrapper is
      // ABSENT (description={undefined}) AND the callout sits inside
      // its dedicated full-width section.
      const { container } = render(
        <CustomerDetailView model={{ ...baseView, nextAction: collectAction }} />,
      )
      // No muted description wrapper — `description` was set to undefined.
      expect(
        container.querySelector("header > div > div.text-muted-foreground"),
      ).toBeNull()
      // The full-width callout section is rendered and owns the aside.
      const section = container.querySelector(
        '[data-testid="customer-next-action-callout-section"]',
      )
      expect(section).not.toBeNull()
      const aside = container.querySelector("aside")
      expect(aside).not.toBeNull()
      expect(section!.contains(aside!)).toBe(true)
      // Pinned visual treatment: terracota wash, not muted foreground.
      expect(aside!.className).toContain("bg-accent-terracota-soft")
      expect(aside!.className).not.toMatch(/\btext-muted-foreground\b/)
    })

    it("keeps the soft next-action inside the muted PageHeader description wrapper", () => {
      // Symmetric regression: when callout is NOT required (soft
      // create_plan / follow_up), the inline next-action block stays
      // inside the header description. The full-width section below
      // the header must NOT render.
      const softAction: CustomerNextAction = {
        kind: "create_plan",
        label: "Criar plano de pagamento",
        href: "/trips/abc/submissions?submission=xyz",
        headline: "Plano pendente",
        body: "Crie o plano para essa venda ganha.",
        callout: false,
      }
      const { container } = render(
        <CustomerDetailView model={{ ...baseView, nextAction: softAction }} />,
      )
      // Soft actions don't render an InsightCallout <aside>.
      expect(container.querySelector("aside")).toBeNull()
      // No full-width callout section.
      expect(
        container.querySelector('[data-testid="customer-next-action-callout-section"]'),
      ).toBeNull()
      // The description wrapper is present and contains the soft block.
      const mutedWrapper = container.querySelector(
        "header > div > div.text-muted-foreground",
      )
      expect(mutedWrapper).not.toBeNull()
      expect(mutedWrapper!.textContent).toMatch(/Plano pendente/)
    })

    it("demotes WhatsApp in the PageHeader when nextAction.kind === 'collect' (no competing primary)", () => {
      // Spec: when collect is the priority, WhatsApp must not compete
      // with the overdue CTA on the desktop PageHeader. The mobile sticky
      // bar remains for the field operator. This is the locked demotion.
      render(
        <CustomerDetailView model={{ ...baseView, nextAction: collectAction }} />,
      )
      const waButtons = screen.getAllByRole("button", { name: /WhatsApp/i })
      // Only the sticky-mobile remains. The PageHeader desktop primary
      // is omitted by passing `undefined` to primaryAction.
      expect(waButtons).toHaveLength(1)
      expect(waButtons[0]!.closest('[data-testid="sticky-mobile-whatsapp"]')).not.toBeNull()
    })

    it("still renders the collect CTA as the only operational primary on the fiche", () => {
      render(
        <CustomerDetailView model={{ ...baseView, nextAction: collectAction }} />,
      )
      // Exactly one overdue CTA — the locked amount-aware label.
      const ctas = screen.getAllByRole("button", { name: /Cobrar R\$\s*750,00/i })
      expect(ctas).toHaveLength(1)
      expect(ctas[0]?.getAttribute("href")).toBe(
        "/receivables?traveler=11111111-1111-4111-8111-111111111111"
      )
    })

    it("distills the payments panel when nextAction.kind === 'collect' (no KPI group, no destructive chip)", () => {
      // Spec: when collecting, the terracota callout already owns the
      // overdue signal — the payment panel drops its KPI row + the
      // "N em atraso" badge so neither competes with the callout.
      // CustomerPaymentsPanel derives the collect state from the same model.
      const overduePaymentView = {
        ...baseView,
        stats: {
          ...baseView.stats,
          overdueInstallmentsCount: 2,
          overdueAmountCents: 75000,
          unpaidAmountCents: 175000,
          lifetimeRevenueCents: 480000,
        },
        upcomingInstallments: [
          {
            id: "00000000-0000-4000-8000-000000000001",
            tripGroupId: "00000000-0000-4000-8000-000000000099",
            tripName: "Noronha",
            paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
            position: 1,
            dueDate: "2026-06-01",
            amountCents: 75000,
            effectiveStatus: "overdue" as const,
            currency: "BRL",
            paidAmountCents: null,
            paidAt: null,
          },
        ],
        nextAction: collectAction,
      }
      render(<CustomerDetailView model={overduePaymentView} />)
      // KPI group is gone
      expect(
        screen.queryByRole("group", { name: /Indicadores financeiros/i }),
      ).toBeNull()
      // Destructive chip is gone
      expect(screen.queryByLabelText(/parcelas em atraso/i)).toBeNull()
      // Receivables link still present (the deep-link from the callout)
      expect(screen.getByRole("link", { name: /ver recebíveis/i })).toBeInTheDocument()
    })
  })
})
