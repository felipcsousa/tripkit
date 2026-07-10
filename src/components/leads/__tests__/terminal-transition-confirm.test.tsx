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
    expect(screen.getByText(/histórico/i)).toBeInTheDocument()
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
    // 1_000_001,00 BRL → 100_000_100 cents > 100_000_000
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

  it("lost: blocks until reason; revenue warning when flagged", async () => {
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
    const select = screen.getByRole("combobox", { name: /motivo da perda/i })
    fireEvent.blur(select)
    expect(await screen.findByText(/selecione um motivo/i)).toBeInTheDocument()
    await user.selectOptions(select, "price")
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    expect(onConfirm).toHaveBeenCalledWith({ loss_reason: "price" })
  })
})

describe("TerminalTransitionConfirm — eyebrow dedupe (docs/design.md §6 Don't)", () => {
  // Both won/lost branches use Manrope group labels
  // (`text-sm font-medium text-muted-foreground`). No tracked eyebrow
  // tokens ship from this dialog (moved here from the deleted
  // LeadStatusChangeDropdown Sheet).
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
    expect(cn).not.toContain("font-semibold")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
    expect(screen.getByRole("textbox", { name: /valor fechado/i })).toBeInTheDocument()
  })

  it("renders the Lost branch label (Motivo da perda) as a Manrope group label", () => {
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
    expect(cn).not.toContain("font-semibold")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
  })
})
