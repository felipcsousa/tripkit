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
