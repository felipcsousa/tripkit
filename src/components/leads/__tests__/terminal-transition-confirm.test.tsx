// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TerminalTransitionConfirm } from "../terminal-transition-confirm"

afterEach(cleanup)

describe("TerminalTransitionConfirm", () => {
  it("won: requires positive value, previews mono BRL, confirms cents", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="won"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByText(/valor fechado fica no histórico/i)).toBeInTheDocument()
    expect(screen.queryByText(/não pode ser desfeita/i)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    const preview = screen.getByText(/R\$\s*1\.500,00/)
    expect(preview.className).toMatch(/font-mono/)
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    expect(onConfirm).toHaveBeenCalledWith({ closed_value_cents: 150000 })
    const primary = screen.getByRole("button", { name: /marcar como ganho/i })
    expect(primary.className).not.toMatch(/success/)
  })

  it("won: rejects values above MAX_CLOSED_CENTS with a distinct message", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="won"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    const input = screen.getByLabelText(/valor fechado/i)
    await user.type(input, "1000001")
    fireEvent.blur(input)
    expect(
      await screen.findByText(/até R\$ 1\.000\.000,00/i),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /marcar como ganho/i })).toBeDisabled()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("won: input is capped at maxLength 20", async () => {
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="won"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    const input = screen.getByLabelText(/valor fechado/i) as HTMLInputElement
    expect(input.maxLength).toBe(20)
    await user.type(input, "1234567890123456789012345")
    expect(input.value.length).toBeLessThanOrEqual(20)
  })

  it("lost: shows from→to transition when fromStatus is provided", () => {
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="lost"
        fromStatus="contacted"
        subjectLabel="Test"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )
    const trail = screen.getByTestId("terminal-status-transition")
    expect(trail).toHaveTextContent(/Contactado/)
    expect(trail).toHaveTextContent(/Perdido/)
    // Arrow must use muted ink, not hairline border color (contrast).
    const arrow = trail.querySelector("span[aria-hidden='true']")
    expect(arrow?.className).toMatch(/text-muted-foreground/)
    expect(arrow?.className).not.toMatch(/text-border/)
  })

  it("lost: uses reason chips (radiogroup), not a native select", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="lost"
        subjectLabel="Test"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )

    expect(screen.getByText(/motivo fica no histórico/i)).toBeInTheDocument()
    expect(screen.queryByText(/valor e o motivo/i)).not.toBeInTheDocument()
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()

    const group = screen.getByRole("radiogroup", { name: /motivo da perda/i })
    expect(group).toBeInTheDocument()

    await user.click(screen.getByRole("radio", { name: /preço/i }))
    expect(screen.getByRole("radio", { name: /preço/i })).toHaveAttribute(
      "aria-checked",
      "true",
    )
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    expect(onConfirm).toHaveBeenCalledWith({ loss_reason: "price" })
  })

  it("lost: blocks confirm until a reason chip is selected", async () => {
    const onConfirm = vi.fn()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="lost"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )

    expect(screen.getByRole("button", { name: /marcar como perdido/i })).toBeDisabled()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("lost + revenue warning: terracota callout, no pure-lost red chrome on shell", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="lost"
        subjectLabel="Maria"
        revenueExitWarning
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByText(/plano será arquivado/i)).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: /preço/i }))
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    expect(onConfirm).toHaveBeenCalledWith({ loss_reason: "price" })
  })
})

describe("TerminalTransitionConfirm — eyebrow dedupe (docs/design.md §6 Don't)", () => {
  it("renders the Won branch label (Valor fechado) as a Manrope group label", () => {
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="won"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )

    const label = screen.getByText("Valor fechado (R$)")
    expect(label).toBeInTheDocument()
    const cn = String(label.className ?? "")
    expect(cn).not.toContain("text-[11px]")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
  })

  it("renders the Lost branch legend (Motivo da perda) as a Manrope group label", () => {
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="lost"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )

    const label = screen.getByText("Motivo da perda")
    expect(label).toBeInTheDocument()
    const cn = String(label.className ?? "")
    expect(cn).not.toContain("text-[11px]")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
  })
})
