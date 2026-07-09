// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { FunnelChart } from "../funnel-chart"

afterEach(() => {
  cleanup()
})

describe("FunnelChart", () => {
  it("renders each stage with count", () => {
    render(
      <FunnelChart
        funnel={{ new: 10, contacted: 6, negotiating: 4, won: 2, lost: 1 }}
      />,
    )
    expect(screen.getByText("Novo")).toBeInTheDocument()
    expect(screen.getByText("Contactado")).toBeInTheDocument()
    expect(screen.getByText("Em negociação")).toBeInTheDocument()
    expect(screen.getByText("Ganho")).toBeInTheDocument()
    expect(screen.getByText("Perdido")).toBeInTheDocument()
    expect(screen.getByText("10")).toBeInTheDocument()
    expect(screen.getAllByRole("progressbar")).toHaveLength(5)
  })

  it("renders empty state when funnel is all zero", () => {
    render(
      <FunnelChart
        funnel={{ new: 0, contacted: 0, negotiating: 0, won: 0, lost: 0 }}
      />,
    )
    expect(screen.getByText(/sem submissões nesta viagem/i)).toBeInTheDocument()
  })

  // G1 — Yellow scarcity: bar fill must be structural ink/foreground or muted,
  // never Passport Yellow. See docs/design.md "Passport Yellow Rule".
  describe("class contract: yellow scarcity (G1)", () => {
    it("bar fills do NOT use bg-primary (Passport Yellow)", () => {
      const { container } = render(
        <FunnelChart
          funnel={{ new: 10, contacted: 6, negotiating: 4, won: 2, lost: 1 }}
        />,
      )
      const fills = container.querySelectorAll('[role="progressbar"]')
      expect(fills.length).toBeGreaterThan(0)
      fills.forEach((fill) => {
        expect(fill.className).not.toMatch(/\bbg-primary\b/)
      })
    })
  })

  // G1 — Mono rule: counts render with font-mono so numeric columns are
  // trust signals, not ambiguous line widths. See docs/design.md "Mono Font".
  describe("class contract: mono on counts (G1)", () => {
    it("per-stage counts render with font-mono", () => {
      render(
        <FunnelChart
          funnel={{ new: 10, contacted: 6, negotiating: 4, won: 2, lost: 1 }}
        />,
      )
      const count10 = screen.getByText("10")
      expect(count10.className).toMatch(/\bfont-mono\b/)
    })
  })
})