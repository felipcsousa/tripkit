// @vitest-environment jsdom

import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, afterEach } from "vitest"

afterEach(() => cleanup())

import { AdvancedMetrics } from "../advanced-metrics"

describe("AdvancedMetrics", () => {
  it("renders three metric cards and a loss breakdown panel", () => {
    render(
      <AdvancedMetrics
        pipelineValueCents={150000}
        revenueLast30dCents={80000}
        conversionRate={0.31}
        lossBreakdown={[{ reason: "price", count: 4 }]}
      />
    )
    expect(screen.getByText("Pipeline")).toBeInTheDocument()
    expect(screen.getByText("R$ 1.500,00")).toBeInTheDocument()
    expect(screen.getByText("Receita")).toBeInTheDocument()
    expect(screen.getByText("R$ 800,00")).toBeInTheDocument()
    expect(screen.getByText("Conversão")).toBeInTheDocument()
    expect(screen.getByText("31%")).toBeInTheDocument()
    expect(screen.getByText("Perdas")).toBeInTheDocument()
    expect(screen.getByText("Preço")).toBeInTheDocument()
  })

  it("renders null conversion when rate is null", () => {
    render(
      <AdvancedMetrics
        pipelineValueCents={0}
        revenueLast30dCents={0}
        conversionRate={null}
        lossBreakdown={[]}
      />
    )
    expect(screen.getByText("—")).toBeInTheDocument()
    expect(screen.getByText(/sem leads no período/i)).toBeInTheDocument()
    expect(screen.getByText(/sem perdas registradas/i)).toBeInTheDocument()
  })
})
