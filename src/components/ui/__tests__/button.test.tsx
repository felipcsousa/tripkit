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
