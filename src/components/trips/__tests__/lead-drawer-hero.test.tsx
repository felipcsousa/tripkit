// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

vi.mock("@/domains/messaging/actions", () => ({
  listTemplatesForContextAction: vi.fn(),
  logTemplateComposedAction: vi.fn(),
}))

afterEach(() => cleanup())

import { LeadDrawerHero } from "../lead-drawer-hero"

describe("LeadDrawerHero", () => {
  const baseProps = {
    fullName: "Felipe de Castro Sousa",
    email: "demo@example.com",
    phone: "(34) 99795-5422",
    submittedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
    currentStatus: "negotiating" as const,
    statusSince: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    source: "public_form" as const,
    tripName: "Patagônia 2026",
  }

  beforeEach(() => {
    useIsMobileMock.mockReturnValue(false)
  })

  it("renders avatar with first letter of the name", () => {
    render(<LeadDrawerHero {...baseProps} />)
    expect(screen.getByText("F")).toBeInTheDocument()
  })

  it("renders the full name as h2", () => {
    render(<LeadDrawerHero {...baseProps} />)
    expect(screen.getByRole("heading", { level: 2, name: "Felipe de Castro Sousa" })).toBeInTheDocument()
  })

  it("renders the email as muted meta", () => {
    render(<LeadDrawerHero {...baseProps} />)
    expect(screen.getByText("demo@example.com")).toBeInTheDocument()
  })

  it("shows status with time-in-status", () => {
    render(<LeadDrawerHero {...baseProps} />)
    expect(screen.getByText(/em negociação/i)).toBeInTheDocument()
    expect(screen.getByText(/há 3 dias/i)).toBeInTheDocument()
  })

  it("shows submission time as secondary context", () => {
    render(<LeadDrawerHero {...baseProps} />)
    expect(
      screen.getByText((_content, element) => {
        return element?.tagName === "SPAN" && /^manifestou\s/.test(element.textContent ?? "")
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("há 2 semanas")).toBeInTheDocument()
  })

  it("marks stale leads (>7 days) with destructive color", () => {
    const staleProps = {
      ...baseProps,
      statusSince: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    }
    render(<LeadDrawerHero {...staleProps} />)
    const statusLine = screen.getByText(/em negociação/i)
    expect(statusLine).toHaveClass("text-destructive")
  })

  it("does not mark fresh leads with destructive color", () => {
    const freshProps = {
      ...baseProps,
      statusSince: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    }
    render(<LeadDrawerHero {...freshProps} />)
    const statusLine = screen.getByText(/em negociação/i)
    expect(statusLine).not.toHaveClass("text-destructive")
  })

  // G3: hero name is a Fraunces Headline role (font-display); not the
  // default Manrope that the rest of the chrome inherits.
  it("renders the full name h2 with the display (Fraunces) font class", () => {
    render(<LeadDrawerHero {...baseProps} />)
    const h2 = screen.getByRole("heading", {
      level: 2,
      name: "Felipe de Castro Sousa",
    })
    expect(h2).toHaveClass("font-display")
  })

  it("renders the in-status relative time inside a font-mono span", () => {
    render(<LeadDrawerHero {...baseProps} />)
    const timeSpan = screen.getByText((_content, element) => {
      return (
        element?.tagName === "SPAN" &&
        /^há 3 dias$/.test((element.textContent ?? "").trim())
      )
    })
    expect(timeSpan).toHaveClass("font-mono")
  })

  it("renders the submission relative time inside a font-mono span", () => {
    render(<LeadDrawerHero {...baseProps} />)
    const timeSpan = screen.getByText((_content, element) => {
      return (
        element?.tagName === "SPAN" &&
        /^há 2 semanas$/.test((element.textContent ?? "").trim())
      )
    })
    expect(timeSpan).toHaveClass("font-mono")
  })

  /* ---------- WhatsApp single CTA (Task 6) ---------- */

  it("renders a single Conversar no WhatsApp button (no parallel wa.me link)", () => {
    render(<LeadDrawerHero {...baseProps} />)
    // Exactly one CTA, not a link, not a "Templates" button
    const buttons = screen.getAllByRole("button", { name: /conversar no whatsapp/i })
    expect(buttons).toHaveLength(1)
    expect(document.querySelector("a[href*='wa.me']")).toBeNull()
    expect(screen.queryByRole("button", { name: /^templates$/i })).not.toBeInTheDocument()
  })

  it("renders the Conversar no WhatsApp button using the dark variant", () => {
    render(<LeadDrawerHero {...baseProps} />)
    const btn = screen.getByRole("button", { name: /conversar no whatsapp/i })
    // The dark variant uses bg-foreground / text-background
    expect(btn.className).toMatch(/bg-foreground/)
    expect(btn.className).not.toMatch(/bg-primary/)
  })

  // M4: the disabled CTA stays visually consistent with the enabled one
  // (both use the dark variant). The hand-rolled outline+reason branch
  // was removed so the CTA can't drift away from the enabled look.
  it("uses the dark Button (matching enabled) for a disabled WhatsApp CTA", () => {
    render(<LeadDrawerHero {...baseProps} phone="" />)
    const btn = screen.getByRole("button", { name: /conversar no whatsapp/i })

    expect(btn).toHaveAttribute("data-slot", "button")
    expect(btn).toHaveAttribute("aria-describedby", "whatsapp-cta-reason")
    expect(btn).toHaveClass("w-full", "min-h-11", "md:min-h-10")
    // The dark variant is shared between enabled and disabled so the
    // disabled CTA reads as the same affordance, just inactive.
    expect(btn.className).toMatch(/bg-foreground/)
  })

  it("disables the CTA and explains when phone is missing", () => {
    render(<LeadDrawerHero {...baseProps} phone="" />)
    const btn = screen.getByRole("button", { name: /conversar no whatsapp/i })
    expect(btn).toBeDisabled()
    const note = screen.getByTestId("whatsapp-cta-reason")
    expect(note).toHaveTextContent(/telefone/i)
  })

  it("disables the CTA and explains when tripName is missing", () => {
    render(<LeadDrawerHero {...baseProps} tripName="" />)
    const btn = screen.getByRole("button", { name: /conversar no whatsapp/i })
    expect(btn).toBeDisabled()
    const note = screen.getByTestId("whatsapp-cta-reason")
    expect(note).toHaveTextContent(/viagem/i)
  })

  it("does not fabricate placeholder values when missing data", () => {
    render(<LeadDrawerHero {...baseProps} phone="" tripName="" />)
    const btn = screen.getByRole("button", { name: /conversar no whatsapp/i })
    expect(btn).toBeDisabled()
    const note = screen.getByTestId("whatsapp-cta-reason").textContent ?? ""
    expect(note).not.toMatch(/\[/)
    expect(note).not.toMatch(/placeholder/i)
  })
})