// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

import { PanelActionLink } from "@/components/ui/panel-action-link"

describe("PanelActionLink", () => {
  afterEach(cleanup)

  it("renders as a link with the supplied href and child text", () => {
    render(<PanelActionLink href="/trips">Ver todos</PanelActionLink>)
    const link = screen.getByRole("link", { name: "Ver todos" })
    expect(link).toBeInTheDocument()
    expect(link).toHaveAttribute("href", "/trips")
  })

  it("applies the locked visual classes when active", () => {
    render(<PanelActionLink href="/trips">Ver todos</PanelActionLink>)
    const link = screen.getByRole("link", { name: "Ver todos" })
    const className = link.className
    expect(className).toContain("rounded-sm")
    expect(className).toContain("text-xs")
    expect(className).toContain("font-medium")
    expect(className).toContain("text-muted-foreground")
    expect(className).toContain("focus-visible:ring-2")
    expect(className).toContain("focus-visible:ring-ring")
  })

  it("renders a non-interactive span when disabled", () => {
    render(
      <PanelActionLink href="/trips" disabled>
        Ver detalhes
      </PanelActionLink>
    )
    const span = screen.getByText("Ver detalhes")
    expect(span.tagName).toBe("SPAN")
    expect(span).toHaveAttribute("aria-disabled", "true")
    expect(span).toHaveAttribute("tabindex", "-1")
    expect(span).not.toHaveAttribute("href")
  })

  it("applies cursor-not-allowed to the disabled variant", () => {
    render(
      <PanelActionLink href="/trips" disabled>
        Ver detalhes
      </PanelActionLink>
    )
    const span = screen.getByText("Ver detalhes")
    expect(span.className).toContain("cursor-not-allowed")
  })

  it("appends a custom className to the locked classes", () => {
    render(
      <PanelActionLink href="/trips" className="mt-2">
        Ver todos
      </PanelActionLink>
    )
    const link = screen.getByRole("link", { name: "Ver todos" })
    expect(link.className).toContain("mt-2")
    expect(link.className).toContain("rounded-sm")
  })
})
