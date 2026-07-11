// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, afterEach } from "vitest"

afterEach(() => cleanup())

import { LeadDrawerStatusStepper } from "../lead-drawer-status-stepper"

describe("LeadDrawerStatusStepper", () => {
  it("renders all 5 stages with their Portuguese labels", () => {
    render(<LeadDrawerStatusStepper currentStatus="new" />)
    expect(screen.getByText("Novo")).toBeInTheDocument()
    expect(screen.getByText("Contactado")).toBeInTheDocument()
    expect(screen.getByText("Em negociação")).toBeInTheDocument()
    expect(screen.getByText("Ganho")).toBeInTheDocument()
    expect(screen.getByText("Perdido")).toBeInTheDocument()
  })

  it("marks the current status with aria-current=step and a focus ring", () => {
    render(<LeadDrawerStatusStepper currentStatus="negotiating" />)
    const step = screen.getByText("Em negociação").closest("li")
    expect(step?.querySelector("[aria-current='step']")).toBeInTheDocument()
    const currentDot = step?.querySelector("[aria-current='step']")
    expect(currentDot?.className).toMatch(/ring-2/)
  })

  it("exposes a pipeline aria-label with the current stage", () => {
    render(<LeadDrawerStatusStepper currentStatus="contacted" />)
    expect(
      screen.getByLabelText(/pipeline do lead: contactado/i),
    ).toBeInTheDocument()
  })

  it("does not render interactive buttons (read-only)", () => {
    render(<LeadDrawerStatusStepper currentStatus="new" />)
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("shows time-in-status under the current stage when statusSince is provided", () => {
    render(
      <LeadDrawerStatusStepper
        currentStatus="negotiating"
        statusSince={new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()}
      />
    )
    const time = screen.getByText(/há 5 dias/i)
    expect(time).toBeInTheDocument()
    expect(time.className).toMatch(/font-mono/)
    expect(time.className).toMatch(/tabular-nums/)
  })

  it("shows mono tabular relative time under terminal won stage", () => {
    render(
      <LeadDrawerStatusStepper
        currentStatus="won"
        statusSince={new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()}
      />
    )
    const time = screen.getByText(/há 5 dias/i)
    expect(time.className).toMatch(/font-mono/)
    expect(time.className).toMatch(/tabular-nums/)
  })

  it("does not show time when statusSince is not provided", () => {
    render(<LeadDrawerStatusStepper currentStatus="negotiating" />)
    expect(screen.queryByText(/^há /i)).not.toBeInTheDocument()
  })
})
