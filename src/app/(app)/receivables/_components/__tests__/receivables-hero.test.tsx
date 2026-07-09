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

// R2: supporting stat labels demote to Manrope group label; HeroMetric keeps the eyebrow.
describe("ReceivablesHero — supporting stat label class contract (R2)", () => {
  const trackedEyebrowTokens = [
    "text-[10px]",
    "uppercase",
    "tracking-[0.2em]",
  ] as const
  const groupLabelTokens = ["text-sm", "font-medium", "text-muted-foreground"] as const

  function findLabelByText(container: HTMLElement, text: string): HTMLElement | undefined {
    // Prefer exact text match on any element (not only div) so non-div
    // labels still resolve; pick the deepest match to avoid ancestors.
    const matches = Array.from(container.querySelectorAll("*")).filter(
      (el) => el.childNodes.length === 1 && el.textContent?.trim() === text,
    ) as HTMLElement[]
    return matches[matches.length - 1]
  }

  for (const statLabel of ["Em atraso", "Recebido este mês"]) {
    it(`'${statLabel}' label uses the Manrope group label class (text-sm font-medium text-muted-foreground)`, () => {
      const { container } = render(<ReceivablesHero {...props} />)
      const label = findLabelByText(container, statLabel)
      expect(label).not.toBeNull()
      const cn = String(label?.className ?? "")
      for (const tok of groupLabelTokens) {
        expect(cn).toContain(tok)
      }
    })

    it(`'${statLabel}' label does NOT use tracked eyebrow tokens`, () => {
      const { container } = render(<ReceivablesHero {...props} />)
      const label = findLabelByText(container, statLabel)
      expect(label).not.toBeNull()
      const cn = String(label?.className ?? "")
      for (const tok of trackedEyebrowTokens) {
        expect(cn).not.toContain(tok)
      }
    })
  }

  it("HeroMetric label keeps the tracked eyebrow (screen-wide lock: one eyebrow only)", () => {
    const { container } = render(<ReceivablesHero {...props} />)
    const heroLabel = findLabelByText(container, "A receber este mês · julho")
    expect(heroLabel).not.toBeNull()
    const cn = String(heroLabel?.className ?? "")
    expect(cn).toContain("text-[10px]")
    expect(cn).toContain("uppercase")
    expect(cn).toContain("tracking-[0.2em]")
  })
})
