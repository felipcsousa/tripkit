// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, afterEach } from "vitest"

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
  }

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
    // G3 split the time into a mono span, so the "manifestou" label
    // and the relative time now live in adjacent elements. Use a
    // matcher for the multi-element text (RTL docs: "text broken up by
    // multiple elements") and a separate query for the mono span.
    expect(
      screen.getByText((_content, element) => {
        return element?.tagName === "SPAN" && /^manifestou\s/.test(element.textContent ?? "")
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("há 2 semanas")).toBeInTheDocument()
  })

  it("renders the WhatsApp link as a full-width primary action", () => {
    render(<LeadDrawerHero {...baseProps} />)
    const link = screen.getByText("Abrir conversa no WhatsApp").closest("a")
    expect(link).not.toBeNull()
    expect(link!.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/55/)
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noopener noreferrer")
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

  // G3: numeric fragments (relative times) live inside mono spans so
  // digits align vertically. The status label stays Manrope; only the
  // time-bearing span becomes mono.
  it("renders the in-status relative time inside a font-mono span", () => {
    render(<LeadDrawerHero {...baseProps} />)
    // baseProps.statusSince = 3 days ago → formatter returns "há 3 dias"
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
    // baseProps.submittedAt = 12 days ago → formatter picks "week" unit
    // and rounds to 2 → "há 2 semanas". This is unique to the submission
    // line (the status line is "há 3 dias").
    const timeSpan = screen.getByText((_content, element) => {
      return (
        element?.tagName === "SPAN" &&
        /^há 2 semanas$/.test((element.textContent ?? "").trim())
      )
    })
    expect(timeSpan).toHaveClass("font-mono")
  })
})
