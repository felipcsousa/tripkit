// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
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
    expect(screen.getByText(/mudando para.*fechado/i)).toBeInTheDocument()
  })

  it("renders required value field for 'won'", () => {
    render(
      <StatusExpansionForm targetStatus="won" onCancel={() => {}} onSave={() => {}} />,
    )
    expect(screen.getByText(/valor fechado/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/closed_value_cents/i)).toBeInTheDocument()
    expect(screen.getByText(/reserva confirmada/i)).toBeInTheDocument()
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
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ loss_reason: "price" }))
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
})
