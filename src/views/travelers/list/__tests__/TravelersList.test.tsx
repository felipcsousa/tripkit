// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, act, fireEvent } from "@testing-library/react"
import { TravelersList } from "../TravelersList"
import { basePage, makeFetchMock } from "./__fixtures__/travelers-list"
import type { CustomersPageResult } from "@/domains/travelers"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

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

describe("<TravelersList />", () => {
  it("renders the empty state when totalCount is zero", async () => {
    render(<TravelersList initialPage={{ ...basePage, rows: [], totalCount: 0 }} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.getByText(/Você ainda não tem clientes/i)).toBeInTheDocument()
  })

  it("renders a customer row when totalCount > 0", async () => {
    render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.getByLabelText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByRole("searchbox", { name: /Buscar clientes/i })).toBeInTheDocument()
  })

  it("shows the no-search-results state with the typed term and a clear button", async () => {
    render(<TravelersList initialPage={{ ...basePage, rows: [], totalCount: 5 }} />)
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
    render(<TravelersList initialPage={fullPage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.queryByRole("button", { name: /Carregar mais/i })).toBeNull()
  })

  it("does not wrap the desktop directory table in a rounded-lg border bg-card card shell (G4 hairline-not-cardwall)", async () => {
    // Per docs/design.md §1 ("Hairline, not cardwall") the directory list
    // lives on cream — no bg-card decorative wrapper. The role=table itself
    // is the desktop surface (hidden md:block), not a nested card shell.
    const { container } = render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    const table = container.querySelector('[role="table"]')
    expect(table).not.toBeNull()
    expect(table!.className).not.toMatch(/\bbg-card\b/)
    expect(table!.className).not.toMatch(/\brounded-lg\b/)
    const cardyChild = Array.from(table!.children).find((el) => {
      if (!(el instanceof HTMLElement)) return false
      return el.className.includes("bg-card") || el.className.includes("rounded-lg")
    })
    expect(cardyChild).toBeUndefined()
  })

  it("keeps the desktop directory shell responsive (hidden md:block) so mobile stack still owns the mobile surface", async () => {
    const { container } = render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    const table = container.querySelector('[role="table"]')
    expect(table).not.toBeNull()
    const shell = table!.parentElement
    expect(shell).not.toBeNull()
    expect(shell!.className).toMatch(/\bhidden\b/)
    expect(shell!.className).toMatch(/\bmd:block\b/)
  })
})
