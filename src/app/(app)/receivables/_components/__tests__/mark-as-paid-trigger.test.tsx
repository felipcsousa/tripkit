// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MarkAsPaidTrigger } from "../mark-as-paid-trigger"

vi.mock("../mark-as-paid-dialog", () => ({
  MarkAsPaidDialog: () => null,
}))

vi.mock("@/domains/payments/actions", () => ({
  payInstallment: vi.fn(),
}))

afterEach(cleanup)

const props = {
  installmentId: "i-1",
  amountCents: 10000,
  paidMethod: "pix" as const,
}

describe("<MarkAsPaidTrigger />", () => {
  it("default mode shows the full label on wider viewports", () => {
    render(<MarkAsPaidTrigger {...props} />)
    const btn = screen.getByRole("button", { name: "Registrar pagamento" })
    expect(btn).toBeInTheDocument()
    expect(btn.className).toMatch(/\bborder\b/)
  })

  it("compact mode is ghost/icon toolbar control with aria-label (design.md dense rows)", () => {
    render(<MarkAsPaidTrigger {...props} compact />)
    const btn = screen.getByRole("button", { name: "Registrar pagamento" })
    expect(btn).toBeInTheDocument()
    // No visible full label text node inside compact button
    expect(btn.textContent?.replace(/\s/g, "")).not.toMatch(/Registrarpagamento/)
    // Touch target floor on mobile
    expect(btn.className).toMatch(/min-h-11/)
    expect(btn.className).toMatch(/min-w-11/)
  })

  it("compact mode exposes the label in a tooltip on hover", async () => {
    const user = userEvent.setup()
    render(<MarkAsPaidTrigger {...props} compact />)
    const btn = screen.getByRole("button", { name: "Registrar pagamento" })
    await user.hover(btn)
    // Tooltip content may appear as role=tooltip or plain text after delay
    expect(
      await screen.findByText("Registrar pagamento", {}, { timeout: 2000 }),
    ).toBeInTheDocument()
  })
})
