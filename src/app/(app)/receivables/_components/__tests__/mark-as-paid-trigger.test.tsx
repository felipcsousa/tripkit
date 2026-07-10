// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MarkAsPaidTrigger } from "../mark-as-paid-trigger"
import { payInstallment } from "@/domains/payments/actions"
import { showSuccess } from "@/lib/feedback"

const refreshMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

// Lightweight dialog stand-in: exposes confirm so the pay success path
// can be exercised without mounting ResponsiveConfirm/portal chrome.
vi.mock("../mark-as-paid-dialog", () => ({
  MarkAsPaidDialog: ({
    open,
    onConfirm,
  }: {
    open: boolean
    onConfirm: () => void
  }) =>
    open ? (
      <button type="button" onClick={onConfirm}>
        Confirmar pagamento mock
      </button>
    ) : null,
}))

vi.mock("@/domains/payments/actions", () => ({
  payInstallment: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))

afterEach(cleanup)

const props = {
  installmentId: "i-1",
  amountCents: 10000,
  paidMethod: "pix" as const,
}

describe("<MarkAsPaidTrigger />", () => {
  beforeEach(() => {
    vi.clearAllMocks()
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

  it("calls router.refresh after a successful pay confirmation", async () => {
    const user = userEvent.setup()
    vi.mocked(payInstallment).mockResolvedValue({
      ok: true,
      data: { installmentId: "i-1" },
    })

    render(<MarkAsPaidTrigger {...props} />)
    await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))
    await user.click(
      screen.getByRole("button", { name: "Confirmar pagamento mock" }),
    )

    await waitFor(() => {
      expect(payInstallment).toHaveBeenCalledWith({
        installmentId: "i-1",
        paidMethod: "pix",
      })
      expect(showSuccess).toHaveBeenCalledWith("Pagamento registrado.")
      expect(refreshMock).toHaveBeenCalledTimes(1)
    })
  })
})
