// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { MockPublicForm } from "../mock-public-form"

afterEach(() => cleanup())

const baseProps = {
  agencyName: "R4 Agency",
  tripName: "Chapada Diamantina — 4 dias",
  tripDestination: "Lençóis, BA",
  tripDate: "15 a 18 de novembro",
}

describe("MockPublicForm", () => {
  it("shows domain success default when copy.success is null", () => {
    render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="success"
      />
    )

    expect(
      screen.getByText("Interesse enviado para R4 Agency.")
    ).toBeInTheDocument()
    expect(
      screen.queryByText(/Recebemos sua manifestação/i)
    ).not.toBeInTheDocument()
  })

  it("shows custom success message when provided", () => {
    render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: {
            success: "Valeu! Falamos em breve.",
            closed: null,
            deadline_passed: null,
          },
        }}
        previewMode="success"
      />
    )

    expect(screen.getByText("Valeu! Falamos em breve.")).toBeInTheDocument()
  })

  it("shows domain closed and deadline defaults", () => {
    const { rerender } = render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="closed"
      />
    )
    expect(
      screen.getByText("As inscrições para esta viagem foram encerradas.")
    ).toBeInTheDocument()

    rerender(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="deadline_passed"
      />
    )
    expect(
      screen.getByText(
        "O prazo para manifestar interesse nesta viagem já passou."
      )
    ).toBeInTheDocument()
  })
})
