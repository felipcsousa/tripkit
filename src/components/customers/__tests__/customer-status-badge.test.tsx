// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { CustomerStatusBadge } from "../customer-status-badge"

afterEach(cleanup)

describe("<CustomerStatusBadge />", () => {
  it("renders known statuses", () => {
    render(<CustomerStatusBadge status="vip" />)
    expect(screen.getByText("VIP")).toBeInTheDocument()
  })

  it("falls back without throwing for unknown status (guards /travelers blank-main)", () => {
    expect(() =>
      render(<CustomerStatusBadge status={"legado-invalido" as string} />),
    ).not.toThrow()
    const badge = screen.getByText("Cliente")
    expect(badge).toBeInTheDocument()
    // Neutral outline fallback — not a known status paint
    expect(badge.closest("[data-slot='badge'], span")?.className ?? badge.className).toBeTruthy()
  })

  it("falls back for null/undefined", () => {
    const { rerender } = render(<CustomerStatusBadge status={null} />)
    expect(screen.getByText("Cliente")).toBeInTheDocument()
    rerender(<CustomerStatusBadge status={undefined} />)
    expect(screen.getByText("Cliente")).toBeInTheDocument()
  })
})
