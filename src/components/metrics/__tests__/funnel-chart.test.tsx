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
    expect(screen.getByText("Fechado")).toBeInTheDocument()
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
})