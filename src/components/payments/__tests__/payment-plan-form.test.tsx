// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, within } from "@testing-library/react"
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
  it("renders the locked closed value field showing total as BRL and disables the display element", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    const locked = screen.getByText(/valor fechado registrado/i)
    expect(locked).toBeInTheDocument()
    expect(screen.getAllByText(/4\.800,00/).length).toBeGreaterThan(0)
    // The "Valor fechado registrado" display is rendered as a styled
    // div, not an input — but the locking must still convey that the
    // value cannot be edited here. Assert the field does not expose a
    // mutable input.
    expect(
      screen.queryByLabelText(/valor fechado registrado/i),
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
    await user.type(screen.getByLabelText(/observa/i), "Pago parcial")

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

describe("PaymentPlanForm — mono rule (docs/design.md §3)", () => {
  it("renders the locked 'Valor fechado registrado' total inside a font-mono tabular-nums element", () => {
    render(
      <PaymentPlanForm totalCents={480_000} onSubmit={() => {}} />,
    )
    // The amount appears in both the locked display (top of the
    // form) and the installment preview row. Pick the locked one
    // explicitly via its nearest div with `bg-muted`.
    const lockedContainer = document.querySelector("div.bg-muted")
    expect(lockedContainer).not.toBeNull()
    expect(lockedContainer!.className).toContain("font-mono")
    expect(lockedContainer!.className).toContain("tabular-nums")
    expect(lockedContainer!.textContent).toMatch(/R\$\s*4\.800,00/)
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
