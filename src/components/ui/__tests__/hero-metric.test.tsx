// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import { HeroMetric } from "@/components/ui/hero-metric"

afterEach(cleanup)

describe("HeroMetric — mono rule (docs/design.md §3, §5)", () => {
  it("renders the value inside a span that carries font-mono and tabular-nums", () => {
    const { getByTestId } = render(
      <HeroMetric label="Receita" value="R$ 12.345" valueSuffix=",00" context="Mês atual" />
    )
    const valueContainer = getByTestId("hero-metric-value")
    const valueSpan = valueContainer.querySelector("span")
    expect(valueSpan).not.toBeNull()
    expect(valueSpan!.className).toContain("font-mono")
    expect(valueSpan!.className).toContain("tabular-nums")
  })

  it("applies tabular-nums to the value suffix span as well", () => {
    const { getByTestId } = render(
      <HeroMetric label="Receita" value="R$ 12.345" valueSuffix=",00" context="Mês atual" />
    )
    const valueContainer = getByTestId("hero-metric-value")
    const monoSpans = valueContainer.querySelectorAll("span")
    expect(monoSpans.length).toBeGreaterThanOrEqual(2)
    for (const span of monoSpans) {
      expect(span.className).toContain("font-mono")
      expect(span.className).toContain("tabular-nums")
    }
  })
})

describe("HeroMetric — locked label class (docs/design.md §3, §5)", () => {
  it("renders the eyebrow with the locked label class (uppercase tracked Manrope semibold)", () => {
    const { getByText } = render(
      <HeroMetric label="Receita" value="R$ 12.345" context="Mês atual" />
    )
    const label = getByText("Receita")
    expect(label.className).toContain("text-[10px]")
    expect(label.className).toContain("font-semibold")
    expect(label.className).toContain("uppercase")
    expect(label.className).toContain("tracking-[0.2em]")
    expect(label.className).toContain("text-muted-foreground")
  })
})

describe("HeroMetric — muted state (docs/design.md §5)", () => {
  it("applies text-muted-foreground on the value container when muted", () => {
    const { getByTestId } = render(
      <HeroMetric label="Vagas" value="0" context="sem captação" muted />
    )
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.className).toContain("text-muted-foreground")
  })

  it("does not apply text-muted-foreground on the value container by default", () => {
    const { getByTestId } = render(
      <HeroMetric label="Vagas" value="12" context="captação atual" />
    )
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.className).not.toContain("text-muted-foreground")
  })
})
