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
    expect(screen.getByText(/manifestou há/i)).toBeInTheDocument()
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
})
