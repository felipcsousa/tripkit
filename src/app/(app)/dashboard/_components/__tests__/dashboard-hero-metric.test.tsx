// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { DashboardHeroMetric } from "../dashboard-hero-metric"

afterEach(cleanup)

const props = {
  label: "A receber este mês",
  value: "R$ 480.000",
  valueSuffix: ",00",
  context: (
    <>
      3 recebimentos de <b>BATATA COM ARROZ</b>
    </>
  ),
  darkActionLabel: "Criar plano para Felipe",
  darkActionHref: "/receivables",
  linkLabel: "Ver todos os 8 vencimentos",
  linkHref: "/receivables",
  supportingStats: [
    { label: "Conversão 30d", value: "30%" },
    { label: "Novos interessados", value: "0", sub: "Convide via formulário público" },
  ],
}

describe("DashboardHeroMetric", () => {
  it("renders the label text", () => {
    const { getByText } = render(<DashboardHeroMetric {...props} />)
    expect(getByText("A receber este mês")).toBeTruthy()
  })

  it("renders the value inside an element with font-mono class", () => {
    const { getByText } = render(<DashboardHeroMetric {...props} />)
    const value = getByText("R$ 480.000")
    expect(value.className).toContain("font-mono")
  })

  it("renders supporting stats", () => {
    const { getByText } = render(<DashboardHeroMetric {...props} />)
    expect(getByText("Conversão 30d")).toBeTruthy()
    expect(getByText("30%").className).toContain("font-mono")
    expect(getByText("Novos interessados")).toBeTruthy()
    expect(getByText("Convide via formulário público")).toBeTruthy()
  })

  it("applies muted treatment when muted prop is true (zero state)", () => {
    const { getByTestId } = render(<DashboardHeroMetric {...props} muted />)
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.className).toContain("text-muted-foreground")
  })

  it("does not apply muted treatment by default", () => {
    const { getByTestId } = render(<DashboardHeroMetric {...props} />)
    const valueContainer = getByTestId("hero-metric-value")
    expect(valueContainer.className).not.toContain("text-muted-foreground")
  })
})

// R2: supporting stat labels demote to Manrope group label; HeroMetric keeps the eyebrow.
describe("DashboardHeroMetric — supporting stat label class contract (R2)", () => {
  const trackedEyebrowTokens = [
    "text-[10px]",
    "uppercase",
    "tracking-[0.2em]",
  ] as const
  const groupLabelTokens = ["text-sm", "font-medium", "text-muted-foreground"] as const

  function findLabelByText(container: HTMLElement, text: string): HTMLElement | undefined {
    return Array.from(container.querySelectorAll("div")).find(
      (el) => el.textContent?.trim() === text,
    )
  }

  for (const statLabel of ["Conversão 30d", "Novos interessados"]) {
    it(`'${statLabel}' label uses the Manrope group label class (text-sm font-medium text-muted-foreground)`, () => {
      const { container } = render(<DashboardHeroMetric {...props} />)
      const label = findLabelByText(container, statLabel)
      expect(label).not.toBeNull()
      const cn = String(label?.className ?? "")
      for (const tok of groupLabelTokens) {
        expect(cn).toContain(tok)
      }
    })

    it(`'${statLabel}' label does NOT use tracked eyebrow tokens`, () => {
      const { container } = render(<DashboardHeroMetric {...props} />)
      const label = findLabelByText(container, statLabel)
      expect(label).not.toBeNull()
      const cn = String(label?.className ?? "")
      for (const tok of trackedEyebrowTokens) {
        expect(cn).not.toContain(tok)
      }
    })
  }

  it("HeroMetric label keeps the tracked eyebrow (screen-wide lock: one eyebrow only)", () => {
    const { container } = render(<DashboardHeroMetric {...props} />)
    const heroLabel = findLabelByText(container, "A receber este mês")
    expect(heroLabel).not.toBeNull()
    const cn = String(heroLabel?.className ?? "")
    expect(cn).toContain("text-[10px]")
    expect(cn).toContain("uppercase")
    expect(cn).toContain("tracking-[0.2em]")
  })
})
