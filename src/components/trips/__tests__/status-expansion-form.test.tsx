// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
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
      value={value / 100}
      disabled={disabled}
      onChange={(e) => onChange(Math.round(Number(e.target.value) * 100))}
    />
  ),
}))

import { StatusExpansionForm } from "../status-expansion-form"

describe("StatusExpansionForm", () => {
  it("renders the target status label for 'won'", () => {
    render(
      <StatusExpansionForm targetStatus="won" onCancel={() => {}} onSave={() => {}} />,
    )
    expect(screen.getByText(/mudando para.*ganho/i)).toBeInTheDocument()
  })

  it("renders required value field for 'won'", () => {
    render(
      <StatusExpansionForm targetStatus="won" onCancel={() => {}} onSave={() => {}} />,
    )
    expect(screen.getByText(/valor fechado/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/closed_value_cents/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/reserva confirmada/i)).not.toBeInTheDocument()
  })

  it("renders required reason field for 'lost'", () => {
    render(
      <StatusExpansionForm targetStatus="lost" onCancel={() => {}} onSave={() => {}} />,
    )
    expect(screen.getByText(/motivo da perda/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/motivo/i)).toBeInTheDocument()
  })

  it("blocks save for 'lost' without loss_reason", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm
        targetStatus="lost"
        onCancel={() => {}}
        onSave={onSave}
      />,
    )
    await user.click(screen.getByRole("button", { name: /salvar/i }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText(/selecione um motivo/i)).toBeInTheDocument()
  })

  it("calls onSave with parsed metadata when required fields are filled", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm
        targetStatus="lost"
        onCancel={() => {}}
        onSave={onSave}
      />,
    )
    await user.selectOptions(screen.getByLabelText(/motivo/i), "price")
    await user.click(screen.getByRole("button", { name: /salvar/i }))
    expect(onSave).toHaveBeenCalledWith({
      metadata: expect.objectContaining({ loss_reason: "price" }),
    })
  })

  it("submits won metadata without booking_confirmed", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm
        targetStatus="won"
        onCancel={() => {}}
        onSave={onSave}
      />,
    )
    await user.clear(screen.getByLabelText(/closed_value_cents/i))
    await user.type(screen.getByLabelText(/closed_value_cents/i), "1200")
    await user.click(screen.getByRole("button", { name: /salvar/i }))
    expect(onSave).toHaveBeenCalledTimes(1)
    const [payload] = onSave.mock.calls[0]
    expect(payload.metadata).toEqual({ closed_value_cents: 120000 })
    expect(payload.metadata).not.toHaveProperty("booking_confirmed")
    expect(payload.paymentPlan).toBeUndefined()
  })

  it("calls onCancel when Cancelar is clicked", async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm
        targetStatus="won"
        onCancel={onCancel}
        onSave={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(onCancel).toHaveBeenCalled()
  })

  it("disables the loss reason select when the parent is saving", () => {
    render(
      <StatusExpansionForm
        targetStatus="lost"
        onCancel={() => {}}
        onSave={() => {}}
        saving
      />,
    )
    expect(screen.getByLabelText(/motivo/i)).toBeDisabled()
  })

  it("disables the closed value input and the submit/cancel buttons when the parent is saving", () => {
    render(
      <StatusExpansionForm
        targetStatus="won"
        onCancel={() => {}}
        onSave={() => {}}
        saving
      />,
    )
    expect(screen.getByLabelText(/closed_value_cents/i)).toBeDisabled()
    expect(screen.getByRole("button", { name: /salvar/i })).toBeDisabled()
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeDisabled()
  })

  it("disables the notes textarea when the parent is saving", () => {
    render(
      <StatusExpansionForm
        targetStatus="contacted"
        onCancel={() => {}}
        onSave={() => {}}
        saving
      />,
    )
    expect(screen.getByLabelText(/notas/i)).toBeDisabled()
  })

  it("won form shows 'Criar plano agora' toggle", () => {
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={vi.fn()} />,
    )
    expect(screen.getByText(/criar plano agora/i)).toBeInTheDocument()
  })

  it("disables 'Criar plano agora' when closed value is 0", () => {
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={vi.fn()} />,
    )
    const toggle = screen.getByText(/criar plano agora/i).closest("button")
    expect(toggle).toBeDisabled()
  })

  it("shows helper text when plan toggle is disabled", () => {
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={vi.fn()} />,
    )
    expect(
      screen.getByText(/defina um valor para liberar o plano/i),
    ).toBeInTheDocument()
  })

  it("expands payment plan form when 'Criar plano agora' is clicked", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={onSave} />,
    )
    await user.clear(screen.getByLabelText(/closed_value_cents/i))
    await user.type(screen.getByLabelText(/closed_value_cents/i), "1200")
    const toggle = screen.getByText(/criar plano agora/i).closest("button")!
    expect(toggle).not.toBeDisabled()
    await user.click(toggle)
    expect(screen.getByText(/número de parcelas/i)).toBeInTheDocument()
  })

  it("calls onSave with payment plan when plan form is submitted", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={onSave} />,
    )
    await user.clear(screen.getByLabelText(/closed_value_cents/i))
    await user.type(screen.getByLabelText(/closed_value_cents/i), "1200")
    await user.click(screen.getByText(/criar plano agora/i))
    await user.click(
      screen.getByRole("button", { name: /marcar como ganho e criar plano/i }),
    )
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    const [payload] = onSave.mock.calls[0]
    expect(payload).toEqual(
      expect.objectContaining({
        metadata: expect.objectContaining({ closed_value_cents: 120000 }),
        paymentPlan: expect.objectContaining({
          installmentCount: 1,
          paymentMethod: "pix",
        }),
      }),
    )
  })

  it("disables the outer 'Salvar' button when the plan form is open (M8 dual-submit guard)", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={onSave} />,
    )
    await user.clear(screen.getByLabelText(/closed_value_cents/i))
    await user.type(screen.getByLabelText(/closed_value_cents/i), "1200")
    await user.click(screen.getByText(/criar plano agora/i))
    // The outer Salvar must NOT also be clickable: pressing it would
    // discard the typed PaymentPlanForm state silently. The helper
    // text guides the user to the per-plan submit button.
    const salvar = screen.getByRole("button", { name: /^salvar$/i })
    expect(salvar).toBeDisabled()
    expect(
      screen.getByText(/use.*marcar como ganho e criar plano.*abaixo/i),
    ).toBeInTheDocument()
  })

  it("does not show plan toggle for non-won statuses", () => {
    render(
      <StatusExpansionForm targetStatus="lost" onCancel={vi.fn()} onSave={vi.fn()} />,
    )
    expect(screen.queryByText(/criar plano agora/i)).not.toBeInTheDocument()
  })

  it("collapses the plan form after a successful plan submission (m6 reset)", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={onSave} />,
    )
    await user.clear(screen.getByLabelText(/closed_value_cents/i))
    await user.type(screen.getByLabelText(/closed_value_cents/i), "1200")
    await user.click(screen.getByText(/criar plano agora/i))
    expect(screen.getByText(/número de parcelas/i)).toBeInTheDocument()
    await user.click(
      screen.getByRole("button", { name: /marcar como ganho e criar plano/i }),
    )
    await waitFor(() =>
      expect(
        screen.queryByText(/número de parcelas/i),
      ).not.toBeInTheDocument()
    )
  })

  it("collapses the plan form regardless of onSave's outcome (m6 unconditional reset)", async () => {
    // The form's `submit()` runs its `finally` block to reset
    // `showPlanForm` on every outcome (success or error), so
    // reopening the form for a different status does not show a
    // stale "Criar plano agora" expanded state. We test against a
    // resolved promise here; the throwing-rejection case is exercised
    // by the parent `submissions-drawer` test, which owns the action
    // call site and the surrounding try/catch plumbing.
    const onSave = vi.fn(async () => undefined)
    const user = userEvent.setup()
    render(
      <StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={onSave} />,
    )
    await user.clear(screen.getByLabelText(/closed_value_cents/i))
    await user.type(screen.getByLabelText(/closed_value_cents/i), "1200")
    await user.click(screen.getByText(/criar plano agora/i))
    await user.click(
      screen.getByRole("button", { name: /marcar como ganho e criar plano/i }),
    )
    await waitFor(() =>
      expect(
        screen.queryByText(/número de parcelas/i),
      ).not.toBeInTheDocument()
    )
  })
})
