// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { InsightCallout } from "../insight-callout"

afterEach(cleanup)

describe("InsightCallout", () => {
  it("renders label, headline, and children", () => {
    const { getByText } = render(
      <InsightCallout label="Atenção · perdidos" headline="7 interessados perdidos.">
        Body explanation.
      </InsightCallout>
    )
    expect(getByText("Atenção · perdidos")).toBeTruthy()
    expect(getByText("7 interessados perdidos.")).toBeTruthy()
    expect(getByText("Body explanation.")).toBeTruthy()
  })

  it("uses terracota token via accent-terracota class", () => {
    const { container } = render(
      <InsightCallout label="x" headline="y">z</InsightCallout>
    )
    const aside = container.querySelector("aside")
    expect(aside?.className).toContain("bg-accent-terracota-soft")
  })

  it("does not render the legacy side-stripe (border-l-2 + border-accent-terracota-line)", () => {
    // The critic's P1 call: the side-stripe competed with the warm panel
    // background and was too quiet. We removed the entire border-l-2 +
    // border-accent-terracota-line pair so the callout now relies solely
    // on the soft terracota background for its visual weight.
    const { container } = render(
      <InsightCallout label="x" headline="y">z</InsightCallout>
    )
    const aside = container.querySelector("aside")
    expect(aside?.className ?? "").not.toMatch(/\bborder-l-2\b/)
    expect(aside?.className ?? "").not.toMatch(/\bborder-accent-terracota-line\b/)
  })

  it("renders headline in display font", () => {
    const { getByText } = render(
      <InsightCallout label="x" headline="headline text">y</InsightCallout>
    )
    expect(getByText("headline text").className).toContain("font-display")
  })

  it("label text conveys meaning (not color-only signal)", () => {
    const { getByText } = render(
      <InsightCallout label="Atenção · perdidos" headline="x">y</InsightCallout>
    )
    expect(getByText("Atenção · perdidos")).toBeTruthy()
  })
})
