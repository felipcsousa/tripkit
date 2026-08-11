// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const payInstallmentMock = vi.fn()
const unmarkInstallmentAsPaidActionMock = vi.fn()
const showErrorMock = vi.fn()
const showSuccessMock = vi.fn()

vi.mock("@/domains/payments/actions", () => ({
  payInstallment: (...args: unknown[]) => payInstallmentMock(...args),
  unmarkInstallmentAsPaidAction: (...args: unknown[]) =>
    unmarkInstallmentAsPaidActionMock(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showError: (...args: unknown[]) => showErrorMock(...args),
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
}))

import { RegisterInstallmentPayment, UnmarkInstallmentPayment } from "../register-installment-payment"
import type { PaymentConfirmationView } from "../register-installment-payment"

afterEach(cleanup)

beforeEach(() => {
  payInstallmentMock.mockReset()
  unmarkInstallmentAsPaidActionMock.mockReset()
  showErrorMock.mockReset()
  showSuccessMock.mockReset()
})

const props = {
  installmentId: "i-1",
  position: 2,
  amountCents: 150_000,
  dueDate: "2026-07-10",
  paidMethod: "pix" as const,
  travelerName: "Ana Silva",
  tripName: "Lençóis Maranhenses",
  trigger: (open: () => void) => (
    <button type="button" onClick={open}>Registrar pagamento</button>
  ),
  onRegistered: vi.fn(),
}

describe("RegisterInstallmentPayment", () => {
  it("requires confirmation before calling payInstallment", async () => {
    payInstallmentMock.mockResolvedValue({
      ok: true,
      data: { installmentId: "i-1" },
    })
    const user = userEvent.setup()
    render(<RegisterInstallmentPayment {...props} />)

    await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))
    expect(payInstallmentMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Confirmar pagamento" }))
    await waitFor(() => {
      expect(payInstallmentMock).toHaveBeenCalledWith({
        installmentId: "i-1",
        paidMethod: "pix",
      })
    })
  })

  it("shows the traveler, installment, amount, due date, and fixed plan method", async () => {
    const user = userEvent.setup()
    render(<RegisterInstallmentPayment {...props} />)

    await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))

    expect(screen.getByText("Viajante")).toBeInTheDocument()
    expect(screen.getByText("Ana Silva")).toBeInTheDocument()
    expect(screen.getByText("Viagem")).toBeInTheDocument()
    expect(screen.getByText("Lençóis Maranhenses")).toBeInTheDocument()
    expect(screen.getByText("Parcela")).toBeInTheDocument()
    expect(screen.getByText("02")).toBeInTheDocument()
    expect(screen.getByText("Valor (integral)")).toBeInTheDocument()
    expect(screen.getByText("R$ 1.500,00")).toBeInTheDocument()
    expect(screen.getByText("Vencimento")).toBeInTheDocument()
    expect(screen.getByText("10 jul")).toBeInTheDocument()
    expect(screen.getByText("Data (hoje · fixo)")).toBeInTheDocument()
    expect(screen.getByText("Método (fixo)")).toBeInTheDocument()
    expect(screen.getByText("Pix")).toBeInTheDocument()
  })

  it("calls onRegistered only after a successful payment", async () => {
    const onRegistered = vi.fn()
    const user = userEvent.setup()
    payInstallmentMock.mockResolvedValueOnce({ ok: false, error: "Falhou" })
    const { rerender } = render(
      <RegisterInstallmentPayment {...props} onRegistered={onRegistered} />,
    )

    await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))
    await user.click(screen.getByRole("button", { name: "Confirmar pagamento" }))
    await waitFor(() => expect(payInstallmentMock).toHaveBeenCalledTimes(1))
    expect(onRegistered).not.toHaveBeenCalled()
    expect(showErrorMock).toHaveBeenCalledWith("Falhou")
    await user.click(screen.getByRole("button", { name: "Cancelar" }))

    payInstallmentMock.mockRejectedValueOnce(new Error("network reset"))
    rerender(<RegisterInstallmentPayment {...props} onRegistered={onRegistered} />)
    await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))
    await user.click(screen.getByRole("button", { name: "Confirmar pagamento" }))
    await waitFor(() => expect(showErrorMock).toHaveBeenCalledWith(
      "Não foi possível registrar o pagamento.",
    ))
    expect(onRegistered).not.toHaveBeenCalled()
  })

  it("opens the dialog via keyboard Enter on the trigger element", async () => {
    const user = userEvent.setup()
    render(<RegisterInstallmentPayment {...props} />)

    const trigger = screen.getByRole("button", { name: "Registrar pagamento" })
    trigger.focus()
    expect(trigger).toHaveFocus()

    await user.keyboard("{Enter}")
    expect(
      await screen.findByRole("button", { name: "Confirmar pagamento" }),
    ).toBeInTheDocument()
  })

  it("opens the dialog via keyboard Space on the trigger element", async () => {
    const user = userEvent.setup()
    render(<RegisterInstallmentPayment {...props} />)

    const trigger = screen.getByRole("button", { name: "Registrar pagamento" })
    trigger.focus()
    expect(trigger).toHaveFocus()

    await user.keyboard(" ")
    expect(
      await screen.findByRole("button", { name: "Confirmar pagamento" }),
    ).toBeInTheDocument()
  })

  it("render-prop trigger receives an open callback that opens the dialog", async () => {
    let openFn: (() => void) | null = null
    render(
      <RegisterInstallmentPayment
        {...props}
        trigger={(open) => {
          openFn = open
          return <button type="button" onClick={open}>Registrar pagamento</button>
        }}
      />,
    )
    expect(
      screen.queryByRole("button", { name: "Confirmar pagamento" }),
    ).not.toBeInTheDocument()
    openFn!()
    expect(
      await screen.findByRole("button", { name: "Confirmar pagamento" }),
    ).toBeInTheDocument()
  })

  it("does not export PaymentConfirmationDialog (folded into RegisterInstallmentPayment)", async () => {
    const mod = await import("../register-installment-payment")
    expect((mod as Record<string, unknown>).PaymentConfirmationDialog).toBeUndefined()
  })

  it("refreshes the fixed today date on re-render after midnight (no stale paidAt state)", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-07-11T23:59:00.000Z"))
    try {
      render(<RegisterInstallmentPayment {...props} />)
      fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }))
      expect(screen.getByText("11 jul")).toBeInTheDocument()

      fireEvent.click(screen.getByRole("button", { name: "Cancelar" }))
      vi.setSystemTime(new Date("2026-07-12T00:01:00.000Z"))
      fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }))

      expect(screen.getByText("12 jul")).toBeInTheDocument()
      expect(screen.queryByText("11 jul")).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it("exports PaymentConfirmationView type with the shared confirmation fields", () => {
    const view: PaymentConfirmationView = {
      installmentId: "i-1",
      position: 2,
      amountCents: 150_000,
      dueDate: "2026-07-10",
      paidMethod: "pix",
      travelerName: "Ana Silva",
      tripName: "Lençóis Maranhenses",
    }
    expect(view.installmentId).toBe("i-1")
    expect(view.position).toBe(2)
    expect(view.amountCents).toBe(150_000)
    expect(view.dueDate).toBe("2026-07-10")
    expect(view.paidMethod).toBe("pix")
    expect(view.travelerName).toBe("Ana Silva")
    expect(view.tripName).toBe("Lençóis Maranhenses")
  })
})

describe("UnmarkInstallmentPayment (T27)", () => {
  // Cycle 3 — T27: the reversal flow mirrors RegisterInstallmentPayment's
  // trigger-render-prop + confirm surface, but the confirm body carries
  // a required-textarea for the motivo (the audit-row reason). The
  // service action (unmarkInstallmentAsPaidAction) is the bridge.
  const unmarkProps = {
    installmentId: "i-paid",
    position: 2,
    amountCents: 150_000,
    dueDate: "2026-07-10",
    paidMethod: "pix" as const,
    travelerName: "Ana Silva",
    tripName: "Lençóis Maranhenses",
    trigger: (open: () => void) => (
      <button type="button" onClick={open}>Estornar pagamento</button>
    ),
    onUnmarked: vi.fn(),
  }

  it("requires confirmation before calling unmarkInstallmentAsPaidAction", async () => {
    unmarkInstallmentAsPaidActionMock.mockResolvedValue({
      ok: true,
      data: { installmentId: "i-paid" },
    })
    const user = userEvent.setup()
    render(<UnmarkInstallmentPayment {...unmarkProps} />)

    await user.click(screen.getByRole("button", { name: "Estornar pagamento" }))
    expect(unmarkInstallmentAsPaidActionMock).not.toHaveBeenCalled()

    // The confirm button is disabled until the textarea has a reason.
    const confirm = screen.getByRole("button", { name: "Estornar pagamento" })
    expect(confirm).toBeDisabled()
  })

  it("disables the confirm button until the reason textarea has a non-whitespace value", async () => {
    unmarkInstallmentAsPaidActionMock.mockResolvedValue({
      ok: true,
      data: { installmentId: "i-paid" },
    })
    const user = userEvent.setup()
    render(<UnmarkInstallmentPayment {...unmarkProps} />)

    await user.click(screen.getByRole("button", { name: "Estornar pagamento" }))

    // Initially disabled (no reason).
    const confirm = screen.getByRole("button", { name: "Estornar pagamento" })
    expect(confirm).toBeDisabled()

    // Whitespace-only makes the confirm STAY disabled.
    const textarea = screen.getByLabelText(/motivo/i)
    await user.type(textarea, "   ")
    expect(confirm).toBeDisabled()

    // Real content enables the confirm.
    await user.clear(textarea)
    await user.type(textarea, "Estorno por duplicidade")
    expect(confirm).not.toBeDisabled()
  })

  it("calls unmarkInstallmentAsPaidAction with the trimmed reason and revalidates on success", async () => {
    unmarkInstallmentAsPaidActionMock.mockResolvedValue({
      ok: true,
      data: { installmentId: "i-paid" },
    })
    const onUnmarked = vi.fn()
    const user = userEvent.setup()
    render(
      <UnmarkInstallmentPayment
        {...unmarkProps}
        onUnmarked={onUnmarked}
      />,
    )

    await user.click(screen.getByRole("button", { name: "Estornar pagamento" }))
    const textarea = screen.getByLabelText(/motivo/i)
    await user.type(textarea, "  Estorno por duplicidade  ")
    // Two "Estornar pagamento" buttons now: the trigger and the confirm.
    const confirm = await screen.findByRole("button", { name: "Estornar pagamento" })
    await user.click(confirm)

    await waitFor(() => {
      expect(unmarkInstallmentAsPaidActionMock).toHaveBeenCalledWith({
        installmentId: "i-paid",
        reason: "Estorno por duplicidade",
      })
    })
    expect(showSuccessMock).toHaveBeenCalledWith("Pagamento estornado.")
    expect(onUnmarked).toHaveBeenCalledTimes(1)
  })

  it("shows the localized error string when the action returns ok:false (raw message is NOT leaked)", async () => {
    // The real action maps every conflict/P0001 to the static
    // STATIC_ERRORS.unmark_failed string. The component must toast
    // that localized fallback — never a raw Postgres code/message.
    unmarkInstallmentAsPaidActionMock.mockResolvedValueOnce({
      ok: false,
      error: "Não foi possível estornar o pagamento. Tente novamente.",
    })
    const user = userEvent.setup()
    render(<UnmarkInstallmentPayment {...unmarkProps} />)

    await user.click(screen.getByRole("button", { name: "Estornar pagamento" }))
    const textarea = screen.getByLabelText(/motivo/i)
    await user.type(textarea, "Tentativa de estorno")
    const confirm = await screen.findByRole("button", { name: "Estornar pagamento" })
    await user.click(confirm)

    await waitFor(() => {
      expect(unmarkInstallmentAsPaidActionMock).toHaveBeenCalled()
    })
    expect(showErrorMock).toHaveBeenCalledWith(
      "Não foi possível estornar o pagamento. Tente novamente.",
    )
    const calls = showErrorMock.mock.calls
    expect(calls.length).toBeGreaterThan(0)
    const lastArg = (calls[calls.length - 1]?.[0] ?? "") as string
    expect(lastArg).not.toMatch(/P0001|not paid|pending|sql|panic|undefined/i)
  })

  it("wires the surtoast fallback when the action throws (network/db failure)", async () => {
    unmarkInstallmentAsPaidActionMock.mockRejectedValueOnce(
      new Error("network reset"),
    )
    const user = userEvent.setup()
    render(<UnmarkInstallmentPayment {...unmarkProps} />)

    await user.click(screen.getByRole("button", { name: "Estornar pagamento" }))
    const textarea = screen.getByLabelText(/motivo/i)
    await user.type(textarea, "Tentativa de estorno")
    const confirm = await screen.findByRole("button", { name: "Estornar pagamento" })
    await user.click(confirm)

    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith(
        "Não foi possível estornar o pagamento.",
      )
    })
  })

  it("renders a responsive confirm dialog (mobile + desktop share the same surface)", async () => {
    unmarkInstallmentAsPaidActionMock.mockResolvedValue({
      ok: true,
      data: { installmentId: "i-paid" },
    })
    const user = userEvent.setup()
    render(<UnmarkInstallmentPayment {...unmarkProps} />)

    await user.click(screen.getByRole("button", { name: "Estornar pagamento" }))

    // The confirm title + description are present.
    expect(
      screen.getByRole("heading", { name: /estornar pagamento/i }),
    ).toBeInTheDocument()
    // The textarea is required-visible (label + element).
    expect(screen.getByLabelText(/motivo/i)).toBeInTheDocument()
    // The Cancel button is the standard escape hatch.
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument()
  })
})
