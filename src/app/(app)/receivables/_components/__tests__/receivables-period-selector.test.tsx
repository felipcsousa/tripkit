// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { ReceivablesPeriodSelector } from "../receivables-period-selector"

afterEach(() => {
  cleanup()
})

describe("ReceivablesPeriodSelector", () => {
  it("renders one link chip per period preset", () => {
    render(<ReceivablesPeriodSelector active="next30" />)
    expect(screen.getByText("Próximos 30 dias")).toBeInTheDocument()
    expect(screen.getByText("Mês atual")).toBeInTheDocument()
    expect(screen.getByText("Todos")).toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(3)
  })

  it("marks the active chip with aria-current=true and writes period to the URL", () => {
    render(<ReceivablesPeriodSelector active="month" />)
    const active = screen.getByRole("link", { name: /mês atual/i })
    expect(active).toHaveAttribute("aria-current", "true")
    expect(active.getAttribute("href")).toMatch(/\?period=month$/)

    const inactive = screen.getByRole("link", { name: /próximos 30 dias/i })
    expect(inactive.getAttribute("aria-current")).toBeNull()
  })
})

// G1 — Yellow scarcity: the active chip must NOT be Passport Yellow. The
// selector is a navigational filter, not a creation CTA, so it should use
// ink active styling (e.g. bg-foreground text-background per the FilterPill
// pattern). See docs/design.md "Passport Yellow Rule".
describe("ReceivablesPeriodSelector — class contract: yellow scarcity (G1)", () => {
  it("active chip does NOT use bg-primary (Passport Yellow)", () => {
    render(<ReceivablesPeriodSelector active="next30" />)
    const active = screen.getByRole("link", { name: /próximos 30 dias/i })
    expect(active.className).not.toMatch(/\bbg-primary\b/)
  })

  it("active chip uses ink active styling (bg-foreground + text-background)", () => {
    render(<ReceivablesPeriodSelector active="next30" />)
    const active = screen.getByRole("link", { name: /próximos 30 dias/i })
    expect(active.className).toMatch(/\bbg-foreground\b/)
    expect(active.className).toMatch(/\btext-background\b/)
  })

  it("inactive chips never carry yellow either", () => {
    // Regression guard: the Fix should not regress the inactive chips.
    render(<ReceivablesPeriodSelector active="next30" />)
    const inactive = screen.getByRole("link", { name: /mês atual/i })
    expect(inactive.className).not.toMatch(/\bbg-primary\b/)
  })
})
