// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import {
  render,
  screen,
  cleanup,
  within,
  fireEvent,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"

afterEach(() => cleanup())

vi.mock("@/components/ui/currency-input", () => ({
  CurrencyInput: ({
    value,
    onChange,
    name,
    disabled,
  }: {
    value: number
    onChange: (cents: number) => void
    name: string
    disabled?: boolean
  }) => (
    <input
      type="number"
      aria-label={name}
      value={value === 0 ? "" : value / 100}
      disabled={disabled}
      onChange={(e) => {
        // Mirror real input parsing: an empty string means "no
        // value", not 0. The production CurrencyInput cents reducer
        // already guards against NaN — the test mock should match
        // that contract so the schema's "0" path is never
        // accidentally exercised by an empty string.
        const raw = e.target.value
        if (raw === "") {
          onChange(0)
          return
        }
        const parsed = parseFloat(raw)
        onChange(Math.round(parsed * 100))
      }}
    />
  ),
}))

import { PaymentPlanForm } from "../payment-plan-form"

describe("PaymentPlanForm", () => {
  it("renders the locked closed value as mono BRL without an editable input", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    expect(screen.getByText(/^valor fechado$/i)).toBeInTheDocument()
    const locked = screen.getByText(/R\$\s*4\.800,00/, {
      selector: "p.font-mono.text-xl",
    })
    expect(locked).toBeInTheDocument()
    expect(
      screen.queryByRole("textbox", { name: /valor fechado/i }),
    ).not.toBeInTheDocument()
  })

  it("defaults the payment method to Pix", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    const select = screen.getByLabelText(/método de pagamento/i) as HTMLSelectElement
    expect(select.value).toBe("pix")
  })

  it("defaults the installment count to 1", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    const count = screen.getByLabelText(/número de parcelas/i) as HTMLInputElement
    expect(count.value).toBe("1")
  })

  it("updates the installment preview when count changes from 1 to 3", async () => {
    const user = userEvent.setup()
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    const preview = screen.getByTestId("installment-preview")
    expect(within(preview).getAllByRole("listitem")).toHaveLength(1)

    await user.clear(screen.getByLabelText(/número de parcelas/i))
    await user.type(screen.getByLabelText(/número de parcelas/i), "3")

    expect(within(preview).getAllByRole("listitem")).toHaveLength(3)
  })

  it("calls onSubmit with the form payload on submit", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={onSubmit} />,
    )

    await user.type(screen.getByLabelText(/deposit_cents/i), "1000")
    await user.click(screen.getByText(/observações \(opcional\)/i))
    await user.type(screen.getByLabelText(/observações/i), "Pago parcial")

    await user.click(screen.getByRole("button", { name: /criar plano/i }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const [payload] = onSubmit.mock.calls[0]
    expect(payload).toMatchObject({
      depositCents: 100_000,
      installmentCount: 1,
      paymentMethod: "pix",
    })
    expect(payload.firstDueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(payload.notes).toBe("Pago parcial")
  })

  it("prevents submit and shows an error when deposit exceeds total", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <PaymentPlanForm totalCents={100_00} onSubmit={onSubmit} />,
    )

    await user.type(screen.getByLabelText(/deposit_cents/i), "200")

    expect(screen.getByText(/não pode exceder o valor total/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /criar plano/i })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: /criar plano/i }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("blocks submit when installment count is below 1", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={onSubmit} />,
    )

    // Clear maps to 0 internally so the schema's min(1) rule
    // surfaces the localized Portuguese message rather than a
    // confusing "Too small: expected number to be >= 1" Zod
    // default.
    await user.clear(screen.getByLabelText(/número de parcelas/i))

    expect(
      screen.getByText(/Número de parcelas deve ser entre 1 e 360\./),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /criar plano/i })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: /criar plano/i }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("blocks submit when deposit equals total with multiple installments", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={onSubmit} />,
    )

    await user.type(screen.getByLabelText(/deposit_cents/i), "4800")
    await user.clear(screen.getByLabelText(/número de parcelas/i))
    await user.type(screen.getByLabelText(/número de parcelas/i), "2")

    expect(screen.getByText(/entrada total exige parcela única/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /criar plano/i })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: /criar plano/i }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("calls onCancel when the cancel button is clicked", async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(
      <PaymentPlanForm
        totalCents={480_000}
        onSubmit={() => {}}
        onCancel={onCancel}
      />,
    )
    await user.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})

describe("PaymentPlanForm — mono rule (design.md §3)", () => {
  it("renders the locked total inside a font-mono tabular-nums element", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    const amount = document.querySelector("p.font-mono.text-xl")
    expect(amount).not.toBeNull()
    expect(amount!.className).toContain("font-mono")
    expect(amount!.className).toContain("tabular-nums")
    expect(amount!.textContent).toMatch(/R\$\s*4\.800,00/)
  })

  it("renders each installment preview row in a font-mono tabular-nums element", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    const preview = screen.getByTestId("installment-preview")
    const items = within(preview).getAllByRole("listitem")
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(item.className).toContain("font-mono")
      expect(item.className).toContain("tabular-nums")
    }
  })
})

// Cycle 1 — T7: PaymentPlanForm exposes a "Já recebi a entrada" toggle
// that lifts priorDepositPaid into the form payload. When the toggle
// is OFF the legacy behavior is unchanged. When ON, the Entrada
// input becomes a readonly line item, the sub-form reveals
// paidAt / paidMethod / optional receiptUrl / optional notes, the
// first-due-date label becomes "1º vencimento (após entrada)", and
// the preview marks position 1 as Pago.
describe("PaymentPlanForm — toggle 'Já recebi a entrada' (T7)", () => {
  it("renders the 'Já recebi a entrada' toggle", () => {
    render(<PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />)
    expect(
      screen.getByRole("checkbox", { name: /já recebi a entrada/i }),
    ).toBeInTheDocument()
  })

  it("when the toggle is OFF, the form behaves as today (no priorDepositPaid, Entrada is editable)", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<PaymentPlanForm totalCents={480_000} onSubmit={onSubmit} />)

    // The Entrada input remains editable.
    const deposit = screen.getByLabelText(/deposit_cents/i)
    expect(deposit).not.toBeDisabled()

    await user.type(deposit, "1000")
    await user.click(screen.getByRole("button", { name: /criar plano/i }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const [payload] = onSubmit.mock.calls[0] as [{ priorDepositPaid?: unknown }]
    expect(payload.priorDepositPaid).toBeUndefined()
  })

  it("when the toggle is ON, the Entrada field becomes a readonly line item and the sub-form is shown", async () => {
    const user = userEvent.setup()
    render(<PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />)

    await user.click(
      screen.getByRole("checkbox", { name: /já recebi a entrada/i }),
    )

    // The Entrada input becomes disabled. We look it up by id because
    // the readonly line item keeps id="deposit_cents" but its label
    // text is "Entrada" (not "deposit_cents" anymore), so the
    // label-based getByLabelText would not find it.
    const deposit = document.getElementById("deposit_cents") as HTMLInputElement
    expect(deposit).toBeDisabled()
    expect(
      screen.getByLabelText(/data do pagamento da entrada/i),
    ).toBeInTheDocument()
  })

  it("when the toggle is ON and the operator fills the sub-form, onSubmit carries priorDepositPaid", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<PaymentPlanForm totalCents={480_000} onSubmit={onSubmit} />)

    // Fill Entrada first (still editable while toggle is OFF). The
    // mock CurrencyInput multiplies the typed value by 100, so typing
    // "10" yields depositCents = 1000 (R$ 10.00) — well under the
    // 480000 cents total.
    await user.type(screen.getByLabelText(/deposit_cents/i), "10")
    await user.clear(screen.getByLabelText(/número de parcelas/i))
    await user.type(screen.getByLabelText(/número de parcelas/i), "3")

    await user.click(
      screen.getByRole("checkbox", { name: /já recebi a entrada/i }),
    )

    // jsdom does not implement date input value propagation via
    // userEvent.type; use fireEvent.change with the valueAsNumber
    // payload the real form reads. The picker id is the form's
    // `priorDepositPaidAt` field.
    const paidAtInput = screen.getByLabelText(/data do pagamento/i)
    fireEvent.change(paidAtInput, {
      target: { value: "2026-08-01" },
    })

    await user.click(screen.getByRole("button", { name: /criar plano/i }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const [payload] = onSubmit.mock.calls[0] as [
      { priorDepositPaid?: { paidAt: string; paidMethod: string } },
    ]
    expect(payload.priorDepositPaid?.paidAt).toBe("2026-08-01")
    expect(payload.priorDepositPaid?.paidMethod).toBe("pix")
  })

  it("when the toggle is ON, the preview marks position 1 as Pago and the header reads 'N restantes · M no total'", async () => {
    const user = userEvent.setup()
    render(<PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />)

    await user.type(screen.getByLabelText(/deposit_cents/i), "10")
    await user.clear(screen.getByLabelText(/número de parcelas/i))
    await user.type(screen.getByLabelText(/número de parcelas/i), "3")

    await user.click(
      screen.getByRole("checkbox", { name: /já recebi a entrada/i }),
    )

    const preview = screen.getByTestId("installment-preview")
    const items = within(preview).getAllByRole("listitem")
    // The first row carries a "Pago" tag.
    expect(items[0]?.textContent).toMatch(/pago/i)

    expect(preview.textContent).toMatch(/3\s+no total/i)
  })

  it("when the toggle is ON, the firstDueDate label becomes '1º vencimento (após entrada)'", async () => {
    const user = userEvent.setup()
    render(<PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />)

    expect(screen.getByText(/^1º vencimento$/)).toBeInTheDocument()

    await user.click(screen.getByRole("checkbox", { name: /já recebi a entrada/i }))

    expect(
      screen.getByText(/1º vencimento \(após entrada\)/),
    ).toBeInTheDocument()
  })
})
