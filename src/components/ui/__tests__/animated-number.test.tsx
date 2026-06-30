// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { AnimatedNumber } from "../animated-number"

describe("<AnimatedNumber />", () => {
  it("renders the formatted final value", () => {
    render(<AnimatedNumber value={3} format={(n) => `${n}`} />)
    // The final formatted value must be present in the DOM (animation is visual only)
    expect(screen.getByText("3")).toBeInTheDocument()
  })

  it("respects a custom formatter (e.g. BRL)", () => {
    const brl = (n: number) =>
      n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    render(<AnimatedNumber value={1500} format={brl} />)
    // Currency formatting uses a non-breaking space; match on the numeric group.
    expect(screen.getByText(/1\.500,00/)).toBeInTheDocument()
  })
})
