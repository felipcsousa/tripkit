// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { Badge } from "../badge"

describe("Badge shape scale", () => {
  it("renders as a pill (rounded-full), never the forbidden rounded-4xl", () => {
    const { container } = render(<Badge>Novo</Badge>)
    const badge = container.querySelector("span")!
    expect(badge.className).toContain("rounded-full")
    expect(badge.className).not.toContain("rounded-4xl")
  })
})

describe("Badge success variant", () => {
  // DESIGN.md §2 Passport Yellow Rule: only the single primary creation CTA
  // wears bg-primary. `won` is a terminal success state, not a CTA, so it
  // must render with a green success treatment — distinct from both the
  // yellow `default` and the gray `secondary`.
  it("renders success variant with green tones, not primary yellow", () => {
    const { container } = render(<Badge variant="success">Ganho</Badge>)
    const badge = container.querySelector("span")!
    expect(badge.className).toContain("bg-success")
    expect(badge.className).not.toContain("bg-primary")
  })

  it("success variant is distinct from default and secondary", () => {
    const { container: successRoot } = render(<Badge variant="success">x</Badge>)
    const { container: defaultRoot } = render(<Badge variant="default">x</Badge>)
    const { container: secondaryRoot } = render(<Badge variant="secondary">x</Badge>)
    expect(successRoot.querySelector("span")!.className).not.toBe(defaultRoot.querySelector("span")!.className)
    expect(successRoot.querySelector("span")!.className).not.toBe(secondaryRoot.querySelector("span")!.className)
  })
})
