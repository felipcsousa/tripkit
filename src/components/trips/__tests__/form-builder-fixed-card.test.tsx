// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(cleanup)
import { FormBuilderFixedCard } from "@/components/trips/form-builder-fixed-card"
import { FIXED_FIELDS } from "@/lib/fixed-fields"

describe("FormBuilderFixedCard", () => {
  it("renders label, helpText, and required indicator", () => {
    const field = FIXED_FIELDS[0]
    render(<FormBuilderFixedCard field={field} index={0} />)
    expect(screen.getByText("Nome completo")).toBeInTheDocument()
    expect(screen.getByText("*")).toBeInTheDocument()
  })

  it("renders the correct input type for email", () => {
    const email = FIXED_FIELDS.find((f) => f.id === "email")!
    render(<FormBuilderFixedCard field={email} index={1} />)
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email")
  })

  it("renders a textarea for notes", () => {
    const notes = FIXED_FIELDS.find((f) => f.id === "notes")!
    render(<FormBuilderFixedCard field={notes} index={4} />)
    expect(screen.getByLabelText("Observações")).toBeInstanceOf(HTMLTextAreaElement)
  })

  it("has data-fixed attribute to prevent drag", () => {
    const field = FIXED_FIELDS[0]
    render(<FormBuilderFixedCard field={field} index={0} />)
    expect(screen.getByTestId(`fixed-card-${field.id}`)).toHaveAttribute("data-fixed", "true")
  })
})
