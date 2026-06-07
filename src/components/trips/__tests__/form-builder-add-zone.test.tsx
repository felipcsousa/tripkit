// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

afterEach(cleanup)
import { FormBuilderAddZone } from "@/components/trips/form-builder-add-zone"

describe("FormBuilderAddZone", () => {
  it("renders a dashed zone with plus icon and label", () => {
    render(<FormBuilderAddZone onClick={vi.fn()} />)
    expect(screen.getByText("Adicionar campo")).toBeInTheDocument()
  })

  it("calls onClick when activated", () => {
    const onClick = vi.fn()
    render(<FormBuilderAddZone onClick={onClick} />)
    fireEvent.click(screen.getByTestId("add-zone"))
    expect(onClick).toHaveBeenCalled()
  })
})
