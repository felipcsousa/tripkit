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
