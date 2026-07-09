// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { Button } from "../button"

afterEach(cleanup)

describe("Button dark variant", () => {
  it("applies bg-foreground class when variant is dark", () => {
    const { getByRole } = render(<Button variant="dark">Criar plano</Button>)
    const btn = getByRole("button")
    expect(btn.className).toContain("bg-foreground")
    expect(btn.className).toContain("text-background")
  })

  it("preserves default yellow variant when no variant passed", () => {
    const { getByRole } = render(<Button>Criar viagem</Button>)
    const btn = getByRole("button")
    expect(btn.className).toContain("bg-primary")
  })

  it("dark variant has hover state that softens foreground", () => {
    const { getByRole } = render(<Button variant="dark">x</Button>)
    expect(getByRole("button").className).toContain("hover:bg-foreground/90")
  })
})

// G1 — Yellow scarcity: the `link` variant is a low-emphasis inline affordance.
// It must use ink (`text-foreground`), not Passport Yellow, so it doesn't compete
// with primary CTAs for the user's attention. See docs/design.md "Passport Yellow Rule".
describe("Button link variant — class contract: yellow scarcity (G1)", () => {
  it("link variant uses text-foreground, NOT text-primary", () => {
    const { getByRole } = render(
      <Button variant="link">Saiba mais</Button>,
    )
    const btn = getByRole("button")
    expect(btn.className).toMatch(/\btext-foreground\b/)
    expect(btn.className).not.toMatch(/\btext-primary\b/)
  })

  it("link variant still renders the underline affordance", () => {
    const { getByRole } = render(
      <Button variant="link">Saiba mais</Button>,
    )
    const btn = getByRole("button")
    expect(btn.className).toContain("underline-offset-4")
    expect(btn.className).toContain("hover:underline")
  })
})
