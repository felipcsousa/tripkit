import { describe, it, expect } from "vitest"
import fs from "node:fs"
import path from "node:path"

const css = fs.readFileSync(
  path.resolve(process.cwd(), "src/app/globals.css"),
  "utf8"
)

const layout = fs.readFileSync(
  path.resolve(process.cwd(), "src/app/layout.tsx"),
  "utf8"
)

describe("design tokens (editorial redesign)", () => {
  it("exposes --font-display token in globals.css", () => {
    expect(css).toContain("--font-display:")
  })

  it("exposes --accent-terracota tokens in globals.css", () => {
    expect(css).toContain("--accent-terracota:")
    expect(css).toContain("--accent-terracota-soft:")
    expect(css).toContain("--accent-terracota-line:")
  })

  it("exposes --border-hairline token in globals.css", () => {
    expect(css).toContain("--border-hairline:")
  })

  it("maps terracota and hairline tokens in @theme inline", () => {
    expect(css).toContain("--color-accent-terracota:")
    expect(css).toContain("--color-border-hairline:")
  })

  it("imports Fraunces from next/font/google in layout", () => {
    expect(layout).toMatch(
      /import\s*\{\s*Fraunces\s*\}\s*from\s*"next\/font\/google"/
    )
  })

  it("applies fraunces.variable to the html element", () => {
    expect(layout).toContain("fraunces.variable")
  })
})
