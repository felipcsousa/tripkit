// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FormBuilderAddDrawer } from "@/views/trips/manage/form-builder/FormBuilderAddDrawer"

describe("FormBuilderAddDrawer", () => {
  afterEach(() => cleanup())

  it("renders the sidebar content when open", () => {
    render(<FormBuilderAddDrawer open onOpenChange={vi.fn()} onAdd={vi.fn()} />)
    expect(screen.getByTestId("form-builder-sidebar")).toBeInTheDocument()
  })

  it("calls onAdd when a type is picked and onOpenChange(false) afterwards", () => {
    const onAdd = vi.fn()
    const onOpenChange = vi.fn()
    render(<FormBuilderAddDrawer open onOpenChange={onOpenChange} onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith("short_text")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
