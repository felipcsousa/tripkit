// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(cleanup)
import { FormBuilderEmpty } from "@/components/trips/form-builder-empty"

describe("FormBuilderEmpty", () => {
  it("shows the empty-state message and CTA hint", () => {
    render(<FormBuilderEmpty />)
    expect(screen.getByText(/Nenhum campo personalizado/)).toBeInTheDocument()
    expect(screen.getByText(/Adicione um campo na barra lateral/)).toBeInTheDocument()
  })
})
