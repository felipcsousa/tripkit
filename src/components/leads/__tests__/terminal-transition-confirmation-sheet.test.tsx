// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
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

    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))

    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.getByText(/selecione um motivo/i)).toBeInTheDocument()

    await user.selectOptions(screen.getByRole("combobox", { name: /motivo da perda/i }), "price")
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))

    expect(onConfirm).toHaveBeenCalledWith({ loss_reason: "price" })
  })

  it("resets field state when the sheet closes", async () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    )

    await userEvent.setup().type(screen.getByLabelText(/valor fechado/i), "42")

    rerender(
      <TerminalTransitionConfirmationSheet
        open={false}
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    )

    rerender(
      <TerminalTransitionConfirmationSheet
        open
        targetStatus="won"
        subjectLabel="Maria Silva"
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    )

    expect((screen.getByLabelText(/valor fechado/i) as HTMLInputElement).value).toBe("")
  })
})
