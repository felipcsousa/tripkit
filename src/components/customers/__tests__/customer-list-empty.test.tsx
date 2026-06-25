// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CustomerListEmpty } from "../customer-list-empty"

afterEach(() => cleanup())

describe("<CustomerListEmpty />", () => {
  it("renders no-data copy", () => {
    render(<CustomerListEmpty kind="no-data" />)
    expect(screen.getByText(/Você ainda não tem clientes/i)).toBeInTheDocument()
  })

  it("renders no-search-results with the term", () => {
    render(
      <CustomerListEmpty
        kind="no-search-results"
        searchTerm="maria"
        onClearSearch={() => {}}
      />,
    )
    expect(screen.getByText(/Nenhum resultado para/i)).toBeInTheDocument()
    expect(screen.getByText(/"maria"/)).toBeInTheDocument()
  })

  it("renders a clear-search button that fires onClearSearch", async () => {
    const user = userEvent.setup()
    const onClear = vi.fn()
    render(
      <CustomerListEmpty
        kind="no-search-results"
        searchTerm="x"
        onClearSearch={onClear}
      />,
    )
    await user.click(screen.getByRole("button", { name: /Limpar busca/i }))
    expect(onClear).toHaveBeenCalled()
  })

  it("does not render a clear-search button when onClearSearch is undefined", () => {
    render(<CustomerListEmpty kind="no-search-results" searchTerm="x" />)
    expect(screen.queryByRole("button", { name: /Limpar busca/i })).toBeNull()
  })
})
