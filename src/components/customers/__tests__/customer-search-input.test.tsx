// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import { CustomerSearchInput } from "../customer-search-input"

afterEach(() => cleanup())

describe("<CustomerSearchInput />", () => {
  it("renders an input with placeholder", () => {
    render(<CustomerSearchInput value="" onChange={() => {}} />)
    expect(screen.getByPlaceholderText(/Buscar/i)).toBeInTheDocument()
  })

  it("renders the controlled value", () => {
    render(<CustomerSearchInput value="maria" onChange={() => {}} />)
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("maria")
  })

  it("reflects prop changes via rerender", () => {
    const { rerender } = render(<CustomerSearchInput value="abc" onChange={() => {}} />)
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("abc")
    rerender(<CustomerSearchInput value="xyz" onChange={() => {}} />)
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("xyz")
  })

  it("calls onChange with the typed string on user input", () => {
    const onChange = vi.fn()
    render(<CustomerSearchInput value="" onChange={onChange} />)
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "foo" } })
    expect(onChange).toHaveBeenCalledWith("foo")
  })

  it("exposes searchbox role with accessible name", () => {
    render(<CustomerSearchInput value="" onChange={() => {}} />)
    expect(screen.getByRole("searchbox", { name: /Buscar clientes/i })).toBeInTheDocument()
  })

  it("renders through the shared Input primitive (data-slot='input')", () => {
    render(<CustomerSearchInput value="" onChange={() => {}} />)
    expect(screen.getByRole("searchbox")).toHaveAttribute("data-slot", "input")
  })
})
