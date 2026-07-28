// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { CustomerDetailSkeleton } from "../customer-detail-skeleton"

afterEach(() => cleanup())

describe("<CustomerDetailSkeleton />", () => {
  it("renders a page header skeleton with title + description bars", () => {
    render(<CustomerDetailSkeleton />)
    expect(screen.getByTestId("skeleton-header")).toBeInTheDocument()
  })

  it("renders a 5-column grid shell with identity + 2 panel skeletons", () => {
    render(<CustomerDetailSkeleton />)
    const panels = screen.getAllByTestId("skeleton-panel")
    expect(panels.length).toBe(2)
  })

  it("renders mobile sticky CTA bar skeleton (md:hidden)", () => {
    render(<CustomerDetailSkeleton />)
    expect(screen.getByTestId("skeleton-mobile-sticky")).toBeInTheDocument()
  })

  it("uses data-slot=skeleton primitives", () => {
    const { container } = render(<CustomerDetailSkeleton />)
    const skeletons = container.querySelectorAll('[data-slot="skeleton"]')
    expect(skeletons.length).toBeGreaterThan(10)
  })

  it("sets aria-busy and aria-live for screen readers", () => {
    render(<CustomerDetailSkeleton />)
    const root = screen.getByTestId("customer-detail-skeleton")
    expect(root).toHaveAttribute("aria-busy", "true")
    expect(root).toHaveAttribute("aria-live", "polite")
  })

  it("uses z-10 on the mobile sticky CTA skeleton to match the real view (AGENTS.md z-index scale)", () => {
    render(<CustomerDetailSkeleton />)
    const sticky = screen.getByTestId("skeleton-mobile-sticky")
    expect(sticky.className).toMatch(/\bz-10\b/)
    expect(sticky.className).not.toMatch(/\bz-30\b/)
  })

  it("uses pb-24 on the skeleton root to track the real view's mobile safe area", () => {
    render(<CustomerDetailSkeleton />)
    const root = screen.getByTestId("customer-detail-skeleton")
    expect(root.className).toMatch(/\bpb-24\b/)
  })
})
