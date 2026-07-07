// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { ReceivablesHero } from "../receivables-hero"

afterEach(cleanup)

const props = {
  label: "A receber este mês · julho",
  value: "R$ 320.000",
  valueSuffix: ",00",
  context: "2 parcelas previstas · nenhuma em atraso",
  supportingStats: [
    { label: "Em atraso", value: "R$ 0", sub: "Sem pendências" },
    { label: "Recebido este mês", value: "R$ 0", sub: "Ainda sem confirmações" },
  ],
}

describe("ReceivablesHero", () => {
  it("renders hero value in mono font", () => {
    const { getByTestId } = render(<ReceivablesHero {...props} />)
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.textContent).toContain("R$ 320.000,00")
    expect(valueContainer.querySelector(".font-mono")).toBeTruthy()
  })

  it("renders supporting stat labels", () => {
    const { getByText } = render(<ReceivablesHero {...props} />)
    expect(getByText("Em atraso")).toBeTruthy()
    expect(getByText("Recebido este mês")).toBeTruthy()
  })

  it("renders context line in display font", () => {
    const { getByText } = render(<ReceivablesHero {...props} />)
    expect(
      getByText("2 parcelas previstas · nenhuma em atraso").className
    ).toContain("font-display")
  })

  it("renders the hero label", () => {
    const { getByText } = render(<ReceivablesHero {...props} />)
    expect(getByText("A receber este mês · julho")).toBeTruthy()
  })

  it("renders supporting stat sub-lines", () => {
    const { getByText } = render(<ReceivablesHero {...props} />)
    expect(getByText("Sem pendências")).toBeTruthy()
    expect(getByText("Ainda sem confirmações")).toBeTruthy()
  })

  it("applies muted treatment when muted prop is true (zero state)", () => {
    const { getByTestId } = render(<ReceivablesHero {...props} muted />)
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.className).toContain("text-muted-foreground")
  })

  it("does not apply muted treatment by default", () => {
    const { getByTestId } = render(<ReceivablesHero {...props} />)
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.className).not.toContain("text-muted-foreground")
  })
})
