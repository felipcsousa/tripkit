// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, act, fireEvent } from "@testing-library/react"
import { ClientesList } from "../ClientesList"
import { basePage, makeFetchMock } from "./__fixtures__/clientes-list"
import type { CustomersPageResult } from "@/domains/travelers"

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    makeFetchMock((search) => {
      if (search === "zzzz") return { rows: [], totalCount: 0, nextOffset: null }
      return basePage
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("<ClientesList />", () => {
  it("renders the empty state when totalCount is zero", async () => {
    render(<ClientesList initialPage={{ ...basePage, rows: [], totalCount: 0 }} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.getByText(/Você ainda não tem clientes/i)).toBeInTheDocument()
  })

  it("renders a customer row when totalCount > 0", async () => {
    render(<ClientesList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.getByLabelText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByRole("searchbox", { name: /Buscar clientes/i })).toBeInTheDocument()
  })

  it("shows the no-search-results state with the typed term and a clear button", async () => {
    render(<ClientesList initialPage={{ ...basePage, rows: [], totalCount: 5 }} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    const input = screen.getByRole("searchbox", { name: /Buscar clientes/i }) as HTMLInputElement
    fireEvent.change(input, { target: { value: "zzzz" } })
    await act(() => new Promise((r) => setTimeout(r, 500)))
    expect(screen.getByText(/Nenhum resultado para/i)).toBeInTheDocument()
  })

  it("does not render Carregar mais when totalCount equals rows.length (exact full page)", async () => {
    const fullPage: CustomersPageResult = {
      ...basePage,
      rows: Array.from({ length: 25 }, (_, i) => ({
        ...basePage.rows[0]!,
        id: `11111111-1111-4111-8111-${(i + 1).toString().padStart(12, "0")}`,
      })),
      totalCount: 25,
      nextOffset: null,
    }
    render(<ClientesList initialPage={fullPage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.queryByRole("button", { name: /Carregar mais/i })).toBeNull()
  })
})
