// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { TripStatusBadge } from "../trip-status-badge"

afterEach(() => cleanup())

describe("<TripStatusBadge />", () => {
  // DESIGN.md §2 Passport Yellow Rule: Passport Yellow is reserved for the
  // single primary CTA on a screen. `capturing` is the canonical
  // pulse-animated yellow CTM (it IS the active recruitment state); every
  // other highlighted status must not wear bg-primary.
  it("keeps capturing on the primary (yellow) variant", () => {
    const { container } = render(<TripStatusBadge status="capturing" />)
    // capturing is wrapped in a motion.span; pick the inner badge span that
    // carries the variant classes.
    const badge = container.querySelector("span > span")!
    expect(badge).not.toBeNull()
    expect(badge.className).toContain("bg-primary")
  })

  it("renders confirmed on the success (green) variant, not primary yellow", () => {
    // `confirmed` is a terminal success state, not a creation CTA, so it
    // must use the green success treatment.
    const { container } = render(<TripStatusBadge status="confirmed" />)
    const badge = container.querySelector("span")!
    expect(badge.className).toContain("bg-success")
    expect(badge.className).not.toContain("bg-primary")
  })

  it("renders the label text for each status", () => {
    render(<TripStatusBadge status="confirmed" />)
    expect(screen.getByText("Confirmada")).toBeInTheDocument()
  })

  it("renders an em-dash placeholder when status is null", () => {
    render(<TripStatusBadge status={null} />)
    expect(screen.getByText("—")).toBeInTheDocument()
  })
})
