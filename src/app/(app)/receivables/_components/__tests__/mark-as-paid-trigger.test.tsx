// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MarkAsPaidTrigger } from "../mark-as-paid-trigger"

const refreshMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

const capturedProps: Array<Record<string, unknown>> = []

vi.mock("@/components/payments/register-installment-payment", () => ({
  RegisterInstallmentPayment: (props: Record<string, unknown>) => {
    capturedProps.push(props)
    const triggerFn = props.trigger as (open: () => void) => React.ReactNode
    return (
      <>
        {triggerFn(() => {})}
        <button type="button" onClick={() => void (props.onRegistered as () => void | Promise<void>)()}>
          Confirmar pagamento mock
        </button>
      </>
    )
  },
}))

afterEach(cleanup)

const props = {
  installmentId: "i-1",
  amountCents: 10000,
  paidMethod: "pix" as const,
  position: 3,
  dueDate: "2026-08-15",
  travelerName: "Ana Silva",
  tripName: "Lençóis Maranhenses",
}

describe("<MarkAsPaidTrigger />", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    capturedProps.length = 0
  })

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

  it("calls router.refresh after the shared confirmation reports success", async () => {
    const user = userEvent.setup()

    render(<MarkAsPaidTrigger {...props} />)
    await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))
    await user.click(
      screen.getByRole("button", { name: "Confirmar pagamento mock" }),
    )

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1)
    })
  })

  it("forwards position, dueDate, travelerName, and tripName to RegisterInstallmentPayment (no silent defaults)", () => {
    render(<MarkAsPaidTrigger {...props} />)
    expect(capturedProps).toHaveLength(1)
    const forwarded = capturedProps[0]
    expect(forwarded.position).toBe(3)
    expect(forwarded.dueDate).toBe("2026-08-15")
    expect(forwarded.travelerName).toBe("Ana Silva")
    expect(forwarded.tripName).toBe("Lençóis Maranhenses")
  })
})
