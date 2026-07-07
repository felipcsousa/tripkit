// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FieldAddDrawer } from "@/views/trips/manage/form-builder/FieldAddDrawer"

describe("FieldAddDrawer", () => {
  afterEach(() => cleanup())

  it("renders as a bottom sheet with palette content", () => {
    render(<FieldAddDrawer open onOpenChange={vi.fn()} onAdd={vi.fn()} />)
    const content = document.querySelector("[data-slot='sheet-content']") as HTMLElement
    expect(content?.getAttribute("data-side")).toBe("bottom")
    expect(screen.getByText("Resposta curta")).toBeInTheDocument()
  })

  it("calls onAdd when a type is picked and onOpenChange(false) afterwards", () => {
    const onAdd = vi.fn()
    const onOpenChange = vi.fn()
    render(<FieldAddDrawer open onOpenChange={onOpenChange} onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith("short_text")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
