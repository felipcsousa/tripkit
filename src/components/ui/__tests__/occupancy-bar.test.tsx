// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { OccupancyBar } from "../occupancy-bar"

afterEach(cleanup)

describe("<OccupancyBar />", () => {
  it("renders the filled count and the percentage, with a proportional fill", () => {
    render(<OccupancyBar filled={8} total={20} />)
    expect(screen.getByText("8")).toBeInTheDocument()
    expect(screen.getByText(/40%/)).toBeInTheDocument()
    const fill = document.querySelector("[data-slot='occupancy-fill']") as HTMLElement
    expect(fill.style.width).toBe("40%")
  })

  it("clamps overflow beyond total at 100% (fill + label)", () => {
    render(<OccupancyBar filled={25} total={20} />)
    expect(screen.getByText(/100%/)).toBeInTheDocument()
    const fill = document.querySelector("[data-slot='occupancy-fill']") as HTMLElement
    expect(fill.style.width).toBe("100%")
  })

  it("renders 'Vagas não definidas' when total is 0 or missing", () => {
    render(<OccupancyBar filled={0} total={0} />)
    expect(screen.getByText(/vagas não definidas/i)).toBeInTheDocument()
  })

  // G1 — Yellow scarcity: occupancy fill must not be Passport Yellow.
  // See docs/design.md "Passport Yellow Rule" (yellow = single primary CTA only).
  describe("class contract: yellow scarcity (G1)", () => {
    it("occupancy fill is NOT bg-primary (Passport Yellow)", () => {
      const { container } = render(<OccupancyBar filled={8} total={20} />)
      const fill = container.querySelector("[data-slot='occupancy-fill']")
      expect(fill).not.toBeNull()
      expect(fill!.className).not.toMatch(/\bbg-primary\b/)
    })

    it("occupancy fill uses a structural ink/foreground or muted token", () => {
      const { container } = render(<OccupancyBar filled={8} total={20} />)
      const fill = container.querySelector("[data-slot='occupancy-fill']")
      expect(fill).not.toBeNull()
      // Acceptable structural tokens: bg-foreground / bg-foreground\/<alpha>
      // or muted. We forbid bg-primary specifically.
      const cls = fill!.className
      const isAcceptable =
        /\bbg-foreground(\b|\/)/.test(cls) || /\bbg-muted\b/.test(cls)
      expect(isAcceptable).toBe(true)
    })
  })

  // G1 — Mono rule: filled/total and percent labels are mono so columns of
  // numbers do not jitter. See docs/design.md "Mono Font".
  describe("class contract: mono on labels (G1)", () => {
    it("filled count renders with font-mono", () => {
      render(<OccupancyBar filled={8} total={20} />)
      const filledNode = screen.getByText("8")
      expect(filledNode.className).toMatch(/\bfont-mono\b/)
    })

    it("percent label renders with font-mono", () => {
      render(<OccupancyBar filled={8} total={20} />)
      const pctNode = screen.getByText("40%")
      expect(pctNode.className).toMatch(/\bfont-mono\b/)
    })
  })
})
