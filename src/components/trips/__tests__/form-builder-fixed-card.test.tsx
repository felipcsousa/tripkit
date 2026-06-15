// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(cleanup)
import { FormBuilderFixedCard } from "@/components/trips/form-builder-fixed-card"
import { FIXED_FIELDS } from "@/lib/fixed-fields"

describe("FormBuilderFixedCard", () => {
  it("renders label, helpText, and required indicator", () => {
    const field = FIXED_FIELDS[0]
    render(<FormBuilderFixedCard field={field} />)
    expect(screen.getByText("Nome completo")).toBeInTheDocument()
    expect(screen.getByLabelText("Obrigatório")).toBeInTheDocument()
  })

  it("renders the lock icon with the locked-field aria-label", () => {
    const email = FIXED_FIELDS.find((f) => f.id === "email")!
    render(<FormBuilderFixedCard field={email} />)
    expect(screen.getByLabelText("Campo fixo")).toBeInTheDocument()
  })

  it("does not render a preview input or textarea", () => {
    const notes = FIXED_FIELDS.find((f) => f.id === "notes")!
    render(<FormBuilderFixedCard field={notes} />)
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument()
  })

  it("has data-fixed attribute to prevent drag", () => {
    const field = FIXED_FIELDS[0]
    render(<FormBuilderFixedCard field={field} />)
    expect(screen.getByTestId(`fixed-card-${field.id}`)).toHaveAttribute("data-fixed", "true")
  })

  it("does not render the Fixo pill or count footer", () => {
    const field = FIXED_FIELDS[0]
    render(<FormBuilderFixedCard field={field} />)
    expect(screen.queryByText(/Fixo/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Campo \d+ de 5 fixos/)).not.toBeInTheDocument()
  })

  it("renders helpText when provided", () => {
    const notes = FIXED_FIELDS.find((f) => f.id === "notes")!
    render(<FormBuilderFixedCard field={notes} />)
    expect(screen.getByText("Opcional")).toBeInTheDocument()
  })
})
