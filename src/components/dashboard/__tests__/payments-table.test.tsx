// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(() => cleanup())

import { PaymentsTable } from "../payments-table"

describe("PaymentsTable", () => {
  it("renders the monthly revenue and the empty state", () => {
    render(<PaymentsTable monthlyRevenueCents={2840000} />)
    expect(screen.getByText("Próximos vencimentos")).toBeInTheDocument()
    expect(screen.getByText("R$ 28.400,00")).toBeInTheDocument()
    expect(screen.getByText(/nenhum recebimento previsto/i)).toBeInTheDocument()
  })

  it("shows zero revenue when monthlyRevenueCents is 0", () => {
    render(<PaymentsTable monthlyRevenueCents={0} />)
    expect(screen.getByText("R$ 0,00")).toBeInTheDocument()
  })
})
