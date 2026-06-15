// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { AutoSaveIndicator } from "@/components/trips/auto-save-indicator"

describe("AutoSaveIndicator", () => {
  afterEach(cleanup)

  it("renders nothing when status is 'idle' and no error", () => {
    const { container } = render(<AutoSaveIndicator status="idle" error={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("renders 'Salvando…' when status is 'saving'", () => {
    render(<AutoSaveIndicator status="saving" error={null} />)
    expect(screen.getByText(/Salvando/)).toBeInTheDocument()
  })

  it("renders 'Salvo' when status is 'saved'", () => {
    render(<AutoSaveIndicator status="saved" error={null} />)
    expect(screen.getByText(/Salvo/)).toBeInTheDocument()
  })

  it("renders the error message when status is 'error'", () => {
    render(<AutoSaveIndicator status="error" error="Falha de rede" />)
    expect(screen.getByText("Falha de rede")).toBeInTheDocument()
  })
})
