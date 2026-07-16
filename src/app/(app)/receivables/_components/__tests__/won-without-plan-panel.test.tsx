// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { WonWithoutPlanPanel } from "../won-without-plan-panel"
import type { WonWithoutPlanLead } from "../types"

afterEach(cleanup)

function mkLead(i: number, overrides: Partial<WonWithoutPlanLead> = {}): WonWithoutPlanLead {
  return {
    id: `sub-${i}`,
    trip_group_id: `trip-${i}`,
    submitted_at: "2026-06-20T12:00:00.000Z",
    travelers: { full_name: `Viajante ${i}` },
    trip_groups: { name: `Viagem ${i}` },
    ...overrides,
  }
}

describe("<WonWithoutPlanPanel />", () => {
  it("renders nothing when pendingLeads is empty", () => {
    const { container } = render(<WonWithoutPlanPanel pendingLeads={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("renders rows inside the terracota insight callout when pendingLeads has items", () => {
    render(
      <WonWithoutPlanPanel
        pendingLeads={[
          mkLead(1, {
            travelers: { full_name: "Maria Silva" },
            trip_groups: { name: "Jalapão" },
          }),
          mkLead(2, {
            travelers: { full_name: "João Costa" },
            trip_groups: { name: "Maragogi" },
          }),
        ]}
      />
    )
    expect(screen.getByText(/atenção/i)).toBeInTheDocument()
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText(/Jalapão/)).toBeInTheDocument()
    expect(screen.getByText("João Costa")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: /^criar plano para/i })).toHaveLength(2)
    expect(screen.getAllByText(/^sem plano$/i).length).toBeGreaterThanOrEqual(2)
  })

  it("renders 'Criar plano' CTAs with the dark variant", () => {
    render(<WonWithoutPlanPanel pendingLeads={[mkLead(1), mkLead(2)]} />)
    const criar = screen.getAllByRole("button", { name: /^criar plano para/i })
    expect(criar).toHaveLength(2)
    for (const node of criar) {
      const cta = node.closest("[data-slot='button']") ?? node
      expect(cta.className).toContain("bg-foreground")
    }
  })

  it("uses the terracota callout surface (no side-stripe)", () => {
    // P1 critique: the side-stripe (border-l-2 border-accent-terracota-line)
    // was too quiet against the warm panel background and was dropped.
    // The callout now relies on the soft terracota background alone.
    const { container } = render(<WonWithoutPlanPanel pendingLeads={[mkLead(1)]} />)
    const callout = container.querySelector("aside")
    expect(callout?.className).toContain("bg-accent-terracota-soft")
    expect(callout?.className ?? "").not.toMatch(/\bborder-l-2\b/)
    expect(callout?.className ?? "").not.toMatch(/\bborder-accent-terracota-line\b/)
  })

  it("shows 'Ver todos' when more than 5 items and expands on click", () => {
    const leads = Array.from({ length: 6 }, (_, i) => mkLead(i + 1))
    render(<WonWithoutPlanPanel pendingLeads={leads} />)

    expect(screen.getByText("Ver todos")).toBeInTheDocument()
    expect(screen.queryByText("Viajante 6")).not.toBeInTheDocument()

    fireEvent.click(screen.getByText("Ver todos"))

    expect(screen.getByText("Viajante 6")).toBeInTheDocument()
  })

  it("BUG-002: keeps showing leads regardless of table search (panel is independent)", () => {
    // Search filters the receivables table only. The "won without plan"
    // alert is independent — a zero-hit table search must not empty this panel.
    render(
      <WonWithoutPlanPanel
        pendingLeads={[
          mkLead(1, {
            travelers: { full_name: "Maria Silva" },
            trip_groups: { name: "Jalapão" },
          }),
          mkLead(2, {
            travelers: { full_name: "João Costa" },
            trip_groups: { name: "Maragogi" },
          }),
        ]}
      />,
    )
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText("João Costa")).toBeInTheDocument()
    expect(
      screen.queryByText(/Nenhum resultado para os filtros/i),
    ).not.toBeInTheDocument()
  })

  it("collapses back to the initial 5 rows when Recolher is clicked after expand", () => {
    const leads = Array.from({ length: 6 }, (_, i) => mkLead(i + 1))
    render(<WonWithoutPlanPanel pendingLeads={leads} />)

    fireEvent.click(screen.getByText("Ver todos"))
    expect(screen.getByText("Viajante 6")).toBeInTheDocument()
    expect(screen.getByText("Recolher")).toBeInTheDocument()

    fireEvent.click(screen.getByText("Recolher"))
    expect(screen.queryByText("Viajante 6")).not.toBeInTheDocument()
    expect(screen.getByText("Ver todos")).toBeInTheDocument()
  })

  it("uses plain-language copy instead of 'lead ganho' jargon", () => {
    const { container } = render(
      <WonWithoutPlanPanel
        pendingLeads={[
          mkLead(1, {
            travelers: { full_name: "Maria Silva" },
            trip_groups: { name: "Jalapão" },
          }),
        ]}
      />,
    )
    expect(container.textContent).toMatch(/confirmou/)
    expect(container.textContent).toMatch(/cronograma de pagamento/)
    expect(container.textContent).not.toMatch(/lead ganho/i)
  })
})
