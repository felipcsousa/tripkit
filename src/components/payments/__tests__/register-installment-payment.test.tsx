// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const payInstallmentMock = vi.fn()
const showErrorMock = vi.fn()
const showSuccessMock = vi.fn()

vi.mock("@/domains/payments/actions", () => ({
  payInstallment: (...args: unknown[]) => payInstallmentMock(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showError: (...args: unknown[]) => showErrorMock(...args),
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
}))

import { RegisterInstallmentPayment } from "../register-installment-payment"
import type { PaymentConfirmationView } from "../register-installment-payment"

afterEach(cleanup)

beforeEach(() => {
  payInstallmentMock.mockReset()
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
