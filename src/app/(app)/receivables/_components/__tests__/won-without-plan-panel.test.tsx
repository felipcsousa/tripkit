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

  it("renders rows when pendingLeads has items", () => {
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
    expect(screen.getByText("Ganhos sem plano")).toBeInTheDocument()
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText(/Jalapão/)).toBeInTheDocument()
    expect(screen.getByText("João Costa")).toBeInTheDocument()
    expect(screen.getAllByText(/criar plano/i).length).toBe(2)
    expect(screen.getAllByText(/sem plano/i).length).toBeGreaterThanOrEqual(2)
  })

  it("shows 'Ver todos' when more than 5 items and expands on click", () => {
    const leads = Array.from({ length: 6 }, (_, i) => mkLead(i + 1))
    render(<WonWithoutPlanPanel pendingLeads={leads} />)

    expect(screen.getByText("Ver todos")).toBeInTheDocument()
    expect(screen.queryByText("Viajante 6")).not.toBeInTheDocument()

    fireEvent.click(screen.getByText("Ver todos"))

    expect(screen.getByText("Viajante 6")).toBeInTheDocument()
  })

  it("filters by traveler name", () => {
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
        query="maria"
      />
    )
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.queryByText("João Costa")).not.toBeInTheDocument()
  })

  it("filters by trip name (case-insensitive)", () => {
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
        query="maragogi"
      />
    )
    expect(screen.getByText("João Costa")).toBeInTheDocument()
    expect(screen.queryByText("Maria Silva")).not.toBeInTheDocument()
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

  it("shows the 'no results for filters' hint when the search matches nothing", () => {
    render(
      <WonWithoutPlanPanel
        pendingLeads={[mkLead(1, { travelers: { full_name: "Maria" }, trip_groups: { name: "A" } })]}
        query="xyz"
      />
    )
    expect(
      screen.getByText(/Nenhum resultado para os filtros/i)
    ).toBeInTheDocument()
  })
})
