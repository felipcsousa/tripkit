// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, it, expect } from "vitest"
import { MetricCard } from "../metric-card"

afterEach(() => {
  cleanup()
})

describe("MetricCard", () => {
  it("renders label, value, and helper when provided", () => {
    render(<MetricCard label="Pipeline" value="R$ 18.400" helper="8 em negociação" />)
    expect(screen.getByText("Pipeline")).toBeInTheDocument()
    expect(screen.getByText("R$ 18.400")).toBeInTheDocument()
    expect(screen.getByText("8 em negociação")).toBeInTheDocument()
  })

  it("renders without helper when not provided", () => {
    render(<MetricCard label="Receita" value="R$ 0" />)
    expect(screen.getByText("Receita")).toBeInTheDocument()
    expect(screen.getByText("R$ 0")).toBeInTheDocument()
    expect(screen.queryByText(/em/i)).not.toBeInTheDocument()
  })
})
