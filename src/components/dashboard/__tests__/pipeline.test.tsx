// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { Pipeline } from "../pipeline"

afterEach(() => cleanup())

describe("Pipeline", () => {
  it("shows empty state when there is no pipeline activity", () => {
    render(
      <Pipeline
        pipelineCount={0}
        pipelineValueCents={0}
        newLeads={0}
        leadConversionRate={null}
      />,
    )
    expect(screen.getByText(/sem leads ativos/i)).toBeInTheDocument()
  })

  it("shows pipeline stats when there is activity", () => {
    render(
      <Pipeline
        pipelineCount={3}
        pipelineValueCents={1500000}
        newLeads={5}
        leadConversionRate={0.25}
      />,
    )
    expect(screen.getByText("Em negociação")).toBeInTheDocument()
    expect(screen.getByText("R$ 15.000,00")).toBeInTheDocument()
    expect(screen.getByText("Interessados ativos")).toBeInTheDocument()
    expect(screen.getByText("5")).toBeInTheDocument()
    expect(screen.getByText("Viagens no pipeline")).toBeInTheDocument()
    expect(screen.getByText("3")).toBeInTheDocument()
  })

  it("shows conversion rate from leadConversionRate", () => {
    render(
      <Pipeline
        pipelineCount={1}
        pipelineValueCents={0}
        newLeads={0}
        leadConversionRate={0.333}
      />,
    )
    expect(screen.getByText(/conversão/i)).toBeInTheDocument()
    expect(screen.getByText("33,3%")).toBeInTheDocument()
  })

  it("shows dash when leadConversionRate is null", () => {
    render(
      <Pipeline
        pipelineCount={1}
        pipelineValueCents={0}
        newLeads={0}
        leadConversionRate={null}
      />,
    )
    expect(screen.getByText("—")).toBeInTheDocument()
  })
})
