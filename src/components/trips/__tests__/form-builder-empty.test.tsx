// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(cleanup)
import { FormBuilderEmpty } from "@/components/trips/form-builder-empty"

describe("FormBuilderEmpty", () => {
  it("shows the empty-state message and CTA hint", () => {
    render(<FormBuilderEmpty />)
    expect(screen.getByText("Sem campos personalizados")).toBeInTheDocument()
    expect(screen.getByText(/Os campos fixos \(nome, email, telefone\) já cobrem o básico/)).toBeInTheDocument()
    expect(screen.getByText(/Use a barra lateral à direita para adicionar perguntas específicas desta viagem/)).toBeInTheDocument()
  })
})
