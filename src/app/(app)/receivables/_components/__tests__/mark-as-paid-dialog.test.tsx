// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MarkAsPaidDialog } from "../mark-as-paid-dialog"

const baseProps = {
  open: true,
  onOpenChange: () => {},
  onConfirm: () => {},
  amountCents: 50000,
  paidAt: "2026-06-27",
  paidMethod: "pix" as const,
}

describe("MarkAsPaidDialog action verb", () => {
  it("uses the 'Registrar pagamento' verb on the confirm button (not 'Confirmar')", () => {
    render(<MarkAsPaidDialog {...baseProps} />)
    expect(screen.getByRole("button", { name: /registrar pagamento/i })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^confirmar$/i })).not.toBeInTheDocument()
  })
})

describe("MarkAsPaidDialog — surface ownership (ResponsiveConfirm)", () => {
  it("renders inside the ResponsiveConfirm wrapper (data-slot='responsive-confirm')", () => {
    // The previous implementation used Sheet directly with desktop
    // centering hacks. The surface decision (Sheet vs Dialog) now
    // belongs to ResponsiveConfirm, so the confirm surface carries
    // the responsive-confirm test hook rather than appearing as a
    // naked Sheet.
    const { container } = render(<MarkAsPaidDialog {...baseProps} />)
    const wrapper = container.querySelector(
      "[data-slot='responsive-confirm']"
    )
    expect(wrapper).not.toBeNull()
  })
})

describe("MarkAsPaidDialog — mono rule (docs/design.md §3)", () => {
  it("wraps the Valor amount in a font-mono tabular-nums element", () => {
    render(<MarkAsPaidDialog {...baseProps} />)
    // BaseUI Sheet renders the content twice (visible + inert
    // portal), so the amount appears in more than one <dd>. Assert
    // every match is mono-wrapped.
    const amounts = screen.getAllByText(/R\$\s*500,00/)
    expect(amounts.length).toBeGreaterThan(0)
    for (const amount of amounts) {
      const wrapper = amount.closest("dd")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })

  it("wraps the paid date in a font-mono tabular-nums element", () => {
    render(<MarkAsPaidDialog {...baseProps} />)
    const dates = screen.getAllByText("27 jun")
    expect(dates.length).toBeGreaterThan(0)
    for (const date of dates) {
      const wrapper = date.closest("dd")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })
})
