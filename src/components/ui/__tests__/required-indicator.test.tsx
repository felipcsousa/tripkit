// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { RequiredIndicator } from "@/components/ui/required-indicator"

describe("RequiredIndicator", () => {
  afterEach(cleanup)

  it("renders a destructive dot by default", () => {
    render(<RequiredIndicator />)
    const dot = screen.getByLabelText("Obrigatório")
    expect(dot.className).toMatch(/\bbg-destructive\b/)
  })

  it("renders a primary dot when tone is 'primary'", () => {
    render(<RequiredIndicator tone="primary" />)
    const dot = screen.getByLabelText("Obrigatório")
    expect(dot.className).toMatch(/\bbg-primary\b/)
  })

  it("uses a custom ariaLabel when provided", () => {
    render(<RequiredIndicator ariaLabel="Required" />)
    expect(screen.getByLabelText("Required")).toBeInTheDocument()
  })

  it("uses role='img' so aria-label is valid on the span (axe: aria-prohibited-attr)", () => {
    render(<RequiredIndicator />)
    expect(screen.getByLabelText("Obrigatório")).toHaveAttribute("role", "img")
  })
})
