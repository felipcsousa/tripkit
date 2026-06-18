// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(() => cleanup())

import { MetricCards } from "../metric-cards"

describe("MetricCards", () => {
  it("renders all four metric cards with the provided values", () => {
    render(
      <MetricCards
        metrics={{
          newLeads: 12,
          pendingFollowUps: 3,
          closedClients: 5,
          monthlyRevenueCents: 2840000,
        }}
      />,
    )
    expect(screen.getByText("Novos interessados")).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("Follow-ups pendentes")).toBeInTheDocument()
    expect(screen.getByText("3")).toBeInTheDocument()
    expect(screen.getByText("Clientes fechados")).toBeInTheDocument()
    expect(screen.getByText("5")).toBeInTheDocument()
    expect(screen.getByText("Recebimentos no mês")).toBeInTheDocument()
    expect(screen.getByText("R$ 28.400,00")).toBeInTheDocument()
  })

  it("shows '—' delta when all values are zero (new account)", () => {
    render(
      <MetricCards
        metrics={{
          newLeads: 0,
          pendingFollowUps: 0,
          closedClients: 0,
          monthlyRevenueCents: 0,
        }}
      />,
    )
    const dashes = screen.getAllByText("—")
    expect(dashes.length).toBeGreaterThanOrEqual(4)
  })

  it("shows 'requer atenção' delta when there are pending follow-ups", () => {
    render(
      <MetricCards
        metrics={{
          newLeads: 0,
          pendingFollowUps: 2,
          closedClients: 0,
          monthlyRevenueCents: 0,
        }}
      />,
    )
    expect(screen.getByText(/requer atenção/i)).toBeInTheDocument()
  })
})
