// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import type { LossReason } from "@/domains/leads"
import { LossBreakdown } from "../loss-breakdown"

afterEach(() => {
  cleanup()
})

describe("LossBreakdown", () => {
  it("renders each reason with count, percentage, and bar", () => {
    render(
      <LossBreakdown
        breakdown={[
          { reason: "price" as LossReason, count: 4 },
          { reason: "competitor" as LossReason, count: 2 },
        ]}
      />,
    )
    expect(screen.getByText("Preço")).toBeInTheDocument()
    expect(screen.getByText("Concorrente")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("67%")).toBeInTheDocument()
    expect(screen.getByText("33%")).toBeInTheDocument()
    expect(screen.getAllByRole("progressbar")).toHaveLength(2)
  })

  it("renders empty state when breakdown is empty", () => {
    render(<LossBreakdown breakdown={[]} />)
    expect(screen.getByText(/sem perdas registradas/i)).toBeInTheDocument()
  })
})