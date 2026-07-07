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
