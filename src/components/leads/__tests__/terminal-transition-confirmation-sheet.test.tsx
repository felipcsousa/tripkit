// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TerminalTransitionConfirmationSheet } from "../terminal-transition-confirmation-sheet"

afterEach(() => cleanup())

describe("TerminalTransitionConfirmationSheet", () => {
  it("builds won metadata from the closed value and confirms it", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const onOpenChange = vi.fn()
    const user = userEvent.setup()

    render(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    )

    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    expect(screen.getByText(/maria silva/i)).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/valor fechado/i))
    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    expect(onConfirm).toHaveBeenCalledWith({ closed_value_cents: 150000 })
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it("blocks lost confirmation until a reason is selected", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()

    render(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="lost"
        subjectLabel="3 leads selecionados"
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    )

    const select = screen.getByRole("combobox", { name: /motivo da perda/i })
    fireEvent.focus(select)
    fireEvent.blur(select)

    expect(onConfirm).not.toHaveBeenCalled()
    expect(await screen.findByText(/selecione um motivo/i)).toBeInTheDocument()

    await user.selectOptions(select, "price")
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))

    expect(onConfirm).toHaveBeenCalledWith({ loss_reason: "price" })
  })

  it("resets field state on fresh mount (parent unmounts on close)", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    const { unmount } = render(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    )

    await user.type(screen.getByLabelText(/valor fechado/i), "42")
    expect((screen.getByLabelText(/valor fechado/i) as HTMLInputElement).value).toBe("42")

    // Parent unmounts the sheet when closed, then remounts on next open.
    // A fresh mount must start with clean state.
    unmount()
    render(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    )

    expect((screen.getByLabelText(/valor fechado/i) as HTMLInputElement).value).toBe("")
  })
})

describe("TerminalTransitionConfirmationSheet — mono rule (docs/design.md §3)", () => {
  it("renders the live preview of the closed amount in a font-mono tabular-nums element", async () => {
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    )

    await user.clear(screen.getByLabelText(/valor fechado/i))
    await user.type(screen.getByLabelText(/valor fechado/i), "1500")

    // Preview appears once a non-zero value is typed
    const preview = screen.getByText(/R\$\s*1\.500,00/)
    const wrapper = preview.closest("p")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("font-mono")
    expect(wrapper!.className).toContain("tabular-nums")
  })
})
