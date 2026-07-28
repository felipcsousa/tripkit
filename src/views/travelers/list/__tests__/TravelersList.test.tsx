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

const useIsMobileMock = vi.fn<() => boolean | undefined>(() => undefined)
vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

beforeEach(() => {
  useIsMobileMock.mockReset()
  useIsMobileMock.mockReturnValue(undefined)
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
    useIsMobileMock.mockReturnValue(false)
    render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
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

  it("renders a neutral directory placeholder while useIsMobile is undefined (SSR)", async () => {
    // AGENTS.md Mobile UX: nullable hook returns undefined during SSR to
    // avoid dual hidden DOM. Next prerenders Client Components to HTML, so
    // painting mobile cards (or a desktop table) before matchMedia resolves
    // would flash the wrong surface. Unresolved = neutral placeholder only.
    useIsMobileMock.mockReturnValue(undefined)
    const { container } = render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))

    expect(
      screen.getByTestId("travelers-directory-pending"),
    ).toBeInTheDocument()
    expect(container.querySelector('a[aria-label="Maria Silva"]')).toBeNull()
    expect(container.querySelector('[role="table"]')).toBeNull()
    expect(screen.queryByRole("table")).toBeNull()
  })

  it("renders only the mobile customer link and no directory table when useIsMobile returns true", async () => {
    useIsMobileMock.mockReturnValue(true)
    const { container } = render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))

    const link = container.querySelector('a[aria-label="Maria Silva"]')
    expect(link).not.toBeNull()
    expect(link?.parentElement?.className ?? "").toMatch(/\bmd:hidden\b/)

    expect(container.querySelector('[role="table"]')).toBeNull()
    expect(screen.queryByRole("table")).toBeNull()
    expect(screen.queryByTestId("travelers-directory-pending")).toBeNull()
  })

  it("renders only the directory table and no mobile customer link when useIsMobile returns false", async () => {
    useIsMobileMock.mockReturnValue(false)
    const { container } = render(<TravelersList initialPage={basePage} />)
    await act(() => new Promise((r) => setTimeout(r, 0)))

    const table = container.querySelector('[role="table"]')
    expect(table).not.toBeNull()

    expect(container.querySelector('a[aria-label="Maria Silva"]')).toBeNull()
    expect(screen.queryByTestId("travelers-directory-pending")).toBeNull()
  })
})