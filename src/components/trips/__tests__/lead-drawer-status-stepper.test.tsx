// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, afterEach, vi } from "vitest"

afterEach(() => cleanup())

import { LeadDrawerStatusStepper } from "../lead-drawer-status-stepper"

describe("LeadDrawerStatusStepper", () => {
  it("renders all 5 stages with their Portuguese labels", () => {
    render(<LeadDrawerStatusStepper currentStatus="new" onSelect={() => {}} />)
    expect(screen.getByText("Novo")).toBeInTheDocument()
    expect(screen.getByText("Contactado")).toBeInTheDocument()
    expect(screen.getByText("Em negociação")).toBeInTheDocument()
    expect(screen.getByText("Fechado")).toBeInTheDocument()
    expect(screen.getByText("Perdido")).toBeInTheDocument()
  })

  it("marks the current status button with aria-current=step", () => {
    render(<LeadDrawerStatusStepper currentStatus="negotiating" onSelect={() => {}} />)
    const step = screen.getByRole("button", { name: "Mudar status para Em negociação" })
    expect(step).toHaveAttribute("aria-current", "step")
  })

  it("disables the current status (can't re-select)", () => {
    render(<LeadDrawerStatusStepper currentStatus="new" onSelect={() => {}} />)
    const step = screen.getByRole("button", { name: "Mudar status para Novo" })
    expect(step).toBeDisabled()
  })

  it("calls onSelect with the clicked status key", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<LeadDrawerStatusStepper currentStatus="new" onSelect={onSelect} />)
    await user.click(screen.getByRole("button", { name: "Mudar status para Contactado" }))
    expect(onSelect).toHaveBeenCalledWith("contacted")
  })

  it("when current is 'won', other stages are still selectable (for data correction)", () => {
    render(<LeadDrawerStatusStepper currentStatus="won" onSelect={() => {}} />)
    const lostStep = screen.getByRole("button", { name: "Mudar status para Perdido" })
    expect(lostStep).not.toBeDisabled()
    const wonStep = screen.getByRole("button", { name: "Mudar status para Fechado" })
    expect(wonStep).toBeDisabled()
  })

  it("shows time-in-status under the current stage when statusSince is provided", () => {
    render(
      <LeadDrawerStatusStepper
        currentStatus="negotiating"
        statusSince={new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()}
        onSelect={() => {}}
      />
    )
    expect(screen.getByText(/há 5 dias/i)).toBeInTheDocument()
  })

  it("does not show time when statusSince is not provided", () => {
    render(<LeadDrawerStatusStepper currentStatus="negotiating" onSelect={() => {}} />)
    expect(screen.queryByText(/^há /i)).not.toBeInTheDocument()
  })
})
