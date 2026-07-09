// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { RevenueExitConfirmDialog } from "../revenue-exit-confirm-dialog"

afterEach(() => cleanup())

const baseProps = {
  onCancel: vi.fn(),
  onConfirm: vi.fn(),
  saving: false,
}

describe("RevenueExitConfirmDialog", () => {
  it("renders the confirmation heading and description", () => {
    render(<RevenueExitConfirmDialog {...baseProps} />)
    expect(
      screen.getByRole("heading", { name: /confirmar saída de ganho/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/parcelas pendentes serão canceladas/i)).toBeInTheDocument()
  })

  it("calls onCancel when the Cancelar button is clicked", async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<RevenueExitConfirmDialog {...baseProps} onCancel={onCancel} />)
    await user.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it("calls onConfirm when the Confirmar button is clicked", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(<RevenueExitConfirmDialog {...baseProps} onConfirm={onConfirm} />)
    await user.click(screen.getByRole("button", { name: /confirmar/i }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("disables both buttons while saving", () => {
    render(<RevenueExitConfirmDialog {...baseProps} saving />)
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeDisabled()
    expect(screen.getByRole("button", { name: /confirmando/i })).toBeDisabled()
  })

  it("renders as a dialog with proper modal semantics (M12)", () => {
    render(<RevenueExitConfirmDialog {...baseProps} />)
    // Base UI wires the role="dialog" + tabIndex=-1 +
    // aria-labelledby onto the SheetContent popup. The contract the
    // review asked us to prove: a real dialog primitive replaces the
    // old plain div. We don't assert `aria-modal` because Base UI's
    // popup doesn't set it by default; focus trap is wired through
    // the FOCUSABLE_POPUP_PROPS helper and the focus-scope state.
    const dialog = screen.getByRole("dialog")
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveAttribute("aria-labelledby")
  })

  it("closes the dialog when Escape is pressed (M12)", async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<RevenueExitConfirmDialog {...baseProps} onCancel={onCancel} />)
    await user.keyboard("{Escape}")
    expect(onCancel).toHaveBeenCalled()
  })

  it("uses the destructive-solid button variant on the Confirmar action (P0)", () => {
    // docs/design.md §5: confirmation modal CTAs must use the
    // `destructive-solid` variant (`bg-destructive
    // text-destructive-foreground`) — NOT `destructive`
    // (`bg-destructive/10 text-destructive`), which is reserved for
    // inline row destructive actions. The previous rendering used
    // `variant="destructive"` and was a P0 visual bug.
    render(<RevenueExitConfirmDialog {...baseProps} />)
    const confirmButton = screen.getByRole("button", { name: /confirmar/i })
    expect(confirmButton.className).toContain("text-destructive-foreground")
    // The solid bg token is the unqualified `bg-destructive`, not the
    // soft tint `bg-destructive/10` reserved for inline row destructive.
    expect(confirmButton.className).toContain("bg-destructive")
    expect(confirmButton.className).not.toContain("bg-destructive/10")
  })
})
