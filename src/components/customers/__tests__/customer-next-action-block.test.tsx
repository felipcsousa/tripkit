// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, within, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { CustomerNextActionBlock } from "../customer-next-action-block"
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
  body: "Mensagem de cobrança definida pelo domínio.",
  callout: true,
}

const collectActionWithLargeAmount: CustomerNextAction = {
  ...collectAction,
  label: "Cobrar R$\u00a01.234,56",
}

const createPlanAction: CustomerNextAction = {
  kind: "create_plan",
  label: "Criar plano de pagamento",
  href: "/trips/22222222-2222-4222-8222-222222222222/submissions?submission=33333333-3333-4333-8333-333333333333",
  headline: "Venda confirmada sem plano de pagamento",
  body: "Organize os próximos recebimentos desta venda.",
  callout: false,
}

const followUpAction: CustomerNextAction = {
  kind: "follow_up",
  label: "Continuar atendimento",
  href: "/trips/22222222-2222-4222-8222-222222222222/submissions?submission=33333333-3333-4333-8333-333333333333",
  headline: "Atendimento aberto",
  body: "Retome a conversa para avançar este atendimento.",
  callout: false,
}

describe("<CustomerNextActionBlock /> — collect", () => {
  it("renders the collect action as the semantic InsightCallout aside", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )

    const callout = screen.getByTestId("customer-next-action-callout")
    expect(callout.tagName).toBe("ASIDE")
  })

  it("keeps the terracota-soft visual contract on the overdue callout", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )

    expect(screen.getByTestId("customer-next-action-callout")).toHaveClass(
      "bg-accent-terracota-soft",
    )
  })

  it("surfaces a large overdue BRL amount in the collect CTA with an NBSP-safe matcher", () => {
    render(
      <CustomerNextActionBlock
        model={{ ...baseView, nextAction: collectActionWithLargeAmount }}
      />,
    )

    const callout = screen.getByTestId("customer-next-action-callout")
    expect(
      within(callout).getByRole("button", {
        name: /Cobrar R\$\s*1\.234,56/i,
      }),
    ).toBeInTheDocument()
  })

  it("keeps the overdue body and collect action inside the callout", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )

    const callout = screen.getByTestId("customer-next-action-callout")
    expect(
      within(callout).getByText("Mensagem de cobrança definida pelo domínio."),
    ).toBeInTheDocument()
    expect(
      within(callout).getByRole("button", {
        name: /Cobrar R\$\s*750,00/i,
      }),
    ).toBeInTheDocument()
  })

  it("renders an InsightCallout (terracota) for the collect kind", () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )
    const aside = container.querySelector("aside")
    expect(aside).not.toBeNull()
    expect(aside!.className).toContain("bg-accent-terracota-soft")
  })

  it("InsightCallout does not render the legacy side-stripe (P1 critique)", () => {
    // The critic removed border-l-2 + border-accent-terracota-line because
    // the stripe was too quiet against the warm panel background. The
    // callout now relies on the soft terracota background alone.
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )
    const aside = container.querySelector("aside")
    expect(aside).not.toBeNull()
    expect(aside!.className ?? "").not.toMatch(/\bborder-l-2\b/)
    expect(aside!.className ?? "").not.toMatch(/\bborder-accent-terracota-line\b/)
  })

  it("renders the overdue headline inside the callout", () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )
    const headline = container.querySelector(".font-display")
    expect(headline).not.toBeNull()
    expect(headline!.textContent).toMatch(/2 parcelas em atraso/i)
  })

  it("renders the body supplied by the action contract", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )
    expect(
      screen.getByText("Mensagem de cobrança definida pelo domínio."),
    ).toBeInTheDocument()
    expect(
      screen.queryByText("Entre em contato para regularizar o pagamento."),
    ).toBeNull()
  })

  it("renders exactly one primary CTA with the amount-aware label", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )
    const primaryCtas = screen.getAllByRole("button", { name: /Cobrar R\$\s*750,00/i })
    expect(primaryCtas).toHaveLength(1)
    expect(primaryCtas[0]?.tagName).toBe("A")
    expect(primaryCtas[0]?.getAttribute("href")).toBe(
      "/receivables?traveler=11111111-1111-4111-8111-111111111111"
    )
  })

  it("renders zero-safe collect label without a zero currency", () => {
    const zeroAction: CustomerNextAction = {
      ...collectAction,
      label: "Cobrar no Recebíveis",
      headline: "1 parcela em atraso",
    }
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: zeroAction }} />,
    )
    const primaryCtas = screen.getAllByRole("button", { name: /Cobrar no Recebíveis/i })
    expect(primaryCtas).toHaveLength(1)
  })
})

describe("<CustomerNextActionBlock /> — create_plan", () => {
  it("does not escalate to InsightCallout (soft surface)", () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: createPlanAction }} />,
    )
    expect(container.querySelector("aside")).toBeNull()
  })

  it("renders the create-plan body supplied by the action contract", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: createPlanAction }} />,
    )
    expect(
      screen.getByText(/Organize os próximos recebimentos desta venda\./i),
    ).toBeInTheDocument()
  })

  it("renders exactly one primary CTA labeled 'Criar plano de pagamento'", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: createPlanAction }} />,
    )
    // Soft actions render as a Next-Link, which exposes role='link'
    // (not 'button'). The single-CTA contract still holds via the
    // anchor count pinned in the contract suite below.
    const primaryCtas = screen.getAllByRole("link", { name: /Criar plano de pagamento/i })
    expect(primaryCtas).toHaveLength(1)
    expect(primaryCtas[0]?.tagName).toBe("A")
    expect(primaryCtas[0]?.getAttribute("href")).toBe(
      "/trips/22222222-2222-4222-8222-222222222222/submissions?submission=33333333-3333-4333-8333-333333333333"
    )
  })

  it("does not render a second composer or payment control", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: createPlanAction }} />,
    )
    expect(screen.queryByRole("textbox")).toBeNull()
    expect(screen.queryByRole("button", { name: /pagar/i })).toBeNull()
  })
})

describe("<CustomerNextActionBlock /> — follow_up", () => {
  it("does not escalate to InsightCallout (soft surface)", () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: followUpAction }} />,
    )
    expect(container.querySelector("aside")).toBeNull()
  })

  it("renders the follow-up body supplied by the action contract", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: followUpAction }} />,
    )
    expect(
      screen.getByText(/Retome a conversa para avançar este atendimento\./i),
    ).toBeInTheDocument()
  })

  it("renders exactly one primary CTA labeled 'Continuar atendimento'", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: followUpAction }} />,
    )
    const primaryCtas = screen.getAllByRole("link", { name: /Continuar atendimento/i })
    expect(primaryCtas).toHaveLength(1)
    expect(primaryCtas[0]?.tagName).toBe("A")
    expect(primaryCtas[0]?.getAttribute("href")).toBe(
      "/trips/22222222-2222-4222-8222-222222222222/submissions?submission=33333333-3333-4333-8333-333333333333"
    )
  })
})

describe("<CustomerNextActionBlock /> — null nextAction", () => {
  it("reassures when no next action is required", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: null }} />,
    )
    expect(screen.getByText("Tudo em dia por aqui.", { exact: true })).toBeInTheDocument()
  })

  it("renders no operational CTA when nextAction is null", () => {
    render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: null }} />,
    )
    expect(screen.queryByRole("button", { name: /Cobrar/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /Criar plano/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /Continuar atendimento/i })).toBeNull()
    expect(screen.queryByRole("link", { name: /Cobrar/i })).toBeNull()
    expect(screen.queryByRole("link", { name: /Criar plano/i })).toBeNull()
    expect(screen.queryByRole("link", { name: /Continuar atendimento/i })).toBeNull()
  })
})

describe("<CustomerNextActionBlock /> — single CTA contract", () => {
  it.each([
    ["collect", collectAction],
    ["create_plan", createPlanAction],
    ["follow_up", followUpAction],
  ] as const)("%s renders exactly one anchor inside the block", (_kind, action) => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: action }} />,
    )
    const root = container.firstElementChild as HTMLElement | null
    expect(root).not.toBeNull()
    const anchors = root!.querySelectorAll("a")
    expect(anchors).toHaveLength(1)
  })

  it.each([
    ["collect", collectAction],
    ["create_plan", createPlanAction],
    ["follow_up", followUpAction],
  ] as const)("%s primary CTA keeps the mobile 44px touch-target contract", (_kind, action) => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: action }} />,
    )
    const link = container.querySelector("a")
    expect(link).not.toBeNull()
    const className = link!.className ?? ""
    // AGENTS.md: 44px mobile touch target. The repository's Button
    // primitive (collect path) achieves it via `h-11` from the `default`
    // size variant. The soft paths (create_plan, follow_up) achieve it
    // via explicit `min-h-11` on the inline Link — neither shrinks
    // below the mobile rule, even though the desktop rendering shaves
    // to h-9 so the action sits inline with the body copy.
    const hasMobileTouchTarget =
      /\bmin-h-11\b/.test(className) || /\bh-11\b/.test(className) || /\bh-12\b/.test(className)
    expect(hasMobileTouchTarget).toBe(true)
  })
})

describe("<CustomerNextActionBlock /> — soft-link visual proportion", () => {
  // The soft actions (create_plan / follow_up) used to render as a 44px
  // Button with `variant="link"` inside an inline-flex span, which
  // dominated the surrounding 12px body copy. They now render as a
  // bare Next-Link with explicit h-9 on desktop (md:min-h-0 md:h-9)
  // so they read as an underlined chip rather than a giant button.
  it.each(["create_plan", "follow_up"] as const)(
    "%s uses the bare Next-Link (no Button wrapping)",
    (kind) => {
      const action = kind === "create_plan" ? createPlanAction : followUpAction
      const { container } = render(
        <CustomerNextActionBlock model={{ ...baseView, nextAction: action }} />,
      )
      const link = container.querySelector("a")
      expect(link).not.toBeNull()
      // The Link element must carry data-slot="link" from the Next
      // primitive; NOT data-slot="button" from the Button primitive.
      expect(link).not.toHaveAttribute("data-slot", "button")
    },
  )

  it.each(["create_plan", "follow_up"] as const)(
    "%s uses h-9 on desktop so the action reads inline with body copy",
    (kind) => {
      const action = kind === "create_plan" ? createPlanAction : followUpAction
      const { container } = render(
        <CustomerNextActionBlock model={{ ...baseView, nextAction: action }} />,
      )
      const link = container.querySelector("a")
      expect(link).not.toBeNull()
      const className = link!.className ?? ""
      // md:h-9 sets the desktop height; md:min-h-0 releases the
      // mobile floor. Together they let the inline chip shrink to
      // match the surrounding text-xs baseline.
      expect(className).toMatch(/\bmd:h-9\b/)
      expect(className).toMatch(/\bmd:min-h-0\b/)
    },
  )
})

describe("<CustomerNextActionBlock /> — accessibility", () => {
  it("collect callout has no axe violations", async () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: collectAction }} />,
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it("soft create_plan action has no axe violations", async () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: createPlanAction }} />,
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it("null nextAction renders nothing without axe violations", async () => {
    const { container } = render(
      <CustomerNextActionBlock model={{ ...baseView, nextAction: null }} />,
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
