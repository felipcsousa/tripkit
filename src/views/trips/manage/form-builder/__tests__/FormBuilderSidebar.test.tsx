// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FormBuilderSidebar } from "@/views/trips/manage/form-builder/FormBuilderSidebar"
import type { FormFieldType } from "@/domains/trips"

describe("FormBuilderSidebar", () => {
  afterEach(() => cleanup())

  it("renders the search input and 4 category headings", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    expect(screen.getByPlaceholderText("Buscar tipo de campo")).toBeInTheDocument()
    expect(screen.getByText("Texto")).toBeInTheDocument()
    expect(screen.getByText("Escolha")).toBeInTheDocument()
    expect(screen.getByText("Dados")).toBeInTheDocument()
    expect(screen.getByText("Contato")).toBeInTheDocument()
  })

  it("renders all 8 field-type buttons", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    expect(screen.getAllByTestId("field-type-button")).toHaveLength(8)
  })

  it("calls onAdd with the type when a button is clicked", () => {
    const onAdd = vi.fn()
    render(<FormBuilderSidebar onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith<[FormFieldType]>("short_text")
  })

  it("filters field types by search term", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText("Buscar tipo de campo"), { target: { value: "email" } })
    const visible = screen.getAllByTestId("field-type-button")
    expect(visible).toHaveLength(1)
    expect(screen.getByText("Email")).toBeInTheDocument()
  })
})
