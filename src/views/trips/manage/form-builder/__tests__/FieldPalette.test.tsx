// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FieldPalette } from "@/views/trips/manage/form-builder/FieldPalette"
import type { FormFieldType } from "@/domains/trips"

describe("FieldPalette", () => {
  afterEach(() => cleanup())

  it("renders all 8 field types visible on any viewport", () => {
    render(<FieldPalette onAdd={vi.fn()} />)
    for (const label of [
      "Resposta curta",
      "Parágrafo",
      "Escolha única",
      "Múltipla escolha",
      "Número",
      "Data",
      "Email",
      "Telefone",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it("does not hide itself on mobile (no hidden class on root)", () => {
    const { container } = render(<FieldPalette onAdd={vi.fn()} />)
    expect(container.firstChild).not.toHaveClass("hidden")
  })

  it("renders the search input and 4 category labels", () => {
    render(<FieldPalette onAdd={vi.fn()} />)
    expect(screen.getByPlaceholderText("Buscar")).toBeInTheDocument()
    expect(screen.getByText("Texto")).toBeInTheDocument()
    expect(screen.getByText("Escolha")).toBeInTheDocument()
    expect(screen.getByText("Dados")).toBeInTheDocument()
    expect(screen.getByText("Contato")).toBeInTheDocument()
  })

  it("renders all 8 field-type buttons", () => {
    render(<FieldPalette onAdd={vi.fn()} />)
    expect(screen.getAllByTestId("field-type-button")).toHaveLength(8)
  })

  it("calls onAdd with the type when a button is clicked", () => {
    const onAdd = vi.fn()
    render(<FieldPalette onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith<[FormFieldType]>("short_text")
  })

  it("filters field types by search term", () => {
    render(<FieldPalette onAdd={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText("Buscar"), { target: { value: "email" } })
    const visible = screen.getAllByTestId("field-type-button")
    expect(visible).toHaveLength(1)
    expect(screen.getByText("Email")).toBeInTheDocument()
  })

  it("search input uses mobile-friendly h-10 / desktop h-9", () => {
    render(<FieldPalette onAdd={vi.fn()} />)
    const search = screen.getByPlaceholderText("Buscar")
    expect(search.className).toMatch(/h-10/)
    expect(search.className).toMatch(/md:h-9/)
    expect(search.className).toMatch(/text-sm/)
  })

  it("field-type buttons have min-h-11 on mobile and content-sized on desktop", () => {
    render(<FieldPalette onAdd={vi.fn()} />)
    const buttons = screen.getAllByTestId("field-type-button")
    buttons.forEach((btn) => {
      expect(btn.className).toMatch(/min-h-11/)
      expect(btn.className).toMatch(/md:min-h-0/)
    })
  })
})
