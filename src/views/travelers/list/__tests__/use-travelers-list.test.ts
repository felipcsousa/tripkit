// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"
import { useTravelersList } from "../use-travelers-list"
import { basePage, makeFetchMock } from "./__fixtures__/travelers-list"
import { showError } from "@/lib/feedback"
import type { CustomersPageResult } from "@/domains/travelers"

vi.mock("@/lib/feedback", () => ({
  showError: vi.fn(),
}))

const mockShowError = vi.mocked(showError)

/** Node 20 CI lacks Promise.withResolvers (Node 22+). */
function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.stubGlobal("fetch", makeFetchMock(() => basePage))
  mockShowError.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("useTravelersList", () => {
  it("does not call fetch on mount when search equals initialSearch", async () => {
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () =>
      new Response(JSON.stringify(basePage), { status: 200 }),
    )
    vi.stubGlobal("fetch", fetchMock)

    renderHook(() =>
      useTravelersList({ initialPage: basePage, search: "", initialSearch: "" }),
    )
    await act(async () => {})
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("fetches on mount when search differs from initialSearch", async () => {
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () =>
      new Response(JSON.stringify(basePage), { status: 200 }),
    )
    vi.stubGlobal("fetch", fetchMock)

    renderHook(() =>
      useTravelersList({ initialPage: basePage, search: "maria", initialSearch: "" }),
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0]?.[0]).toContain("search=maria")
  })

  it("refetches when search changes back to a value the user already visited", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(basePage), { status: 200 }),
    )
    vi.stubGlobal("fetch", fetchMock)

    const { rerender } = renderHook(
      ({ search }: { search: string }) =>
        useTravelersList({ initialPage: basePage, search, initialSearch: "" }),
      { initialProps: { search: "abc" } },
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    rerender({ search: "abcd" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    rerender({ search: "abc" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  })

  it("append pages and updates nextOffset on fetchNextPage", async () => {
    const page1: CustomersPageResult = { ...basePage, nextOffset: 1 }
    const page2: CustomersPageResult = { ...basePage, rows: [], nextOffset: null }
    const fetchMock = vi.fn(async (url: string) => {
      const offset = Number(new URL(url, "http://x").searchParams.get("offset") ?? "0")
      const body = offset === 0 ? page1 : page2
      return new Response(JSON.stringify(body), { status: 200 })
    })
    vi.stubGlobal("fetch", fetchMock)

    const { result } = renderHook(() =>
      useTravelersList({
        initialPage: { ...basePage, nextOffset: 1 },
        search: "",
        initialSearch: "",
      }),
    )

    await act(async () => {
      await result.current.fetchNextPage()
    })

    expect(result.current.pages).toHaveLength(2)
    expect(result.current.hasNextPage).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("fetchNextPage is a no-op when nextOffset is null", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(basePage), { status: 200 }),
    )
    vi.stubGlobal("fetch", fetchMock)

    const { result } = renderHook(() =>
      useTravelersList({ initialPage: basePage, search: "", initialSearch: "" }),
    )
    await act(async () => {
      await result.current.fetchNextPage()
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("does not reuse the previous cursor while a new search is in flight", async () => {
    const initialPage: CustomersPageResult = { ...basePage, nextOffset: 1 }
    const anaPage: CustomersPageResult = { ...basePage, rows: [], totalCount: 0, nextOffset: null }
    const { promise: anaPagePromise, resolve: resolveAnaPage } = deferred<Response>()

    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async (url) => {
      const request = new URL(url, "http://x")
      const search = request.searchParams.get("search") ?? ""
      const offset = Number(request.searchParams.get("offset") ?? "0")
      if (search === "ana" && offset === 0) return anaPagePromise
      return new Response(JSON.stringify(anaPage), { status: 200 })
    })
    vi.stubGlobal("fetch", fetchMock)

    const { result, rerender } = renderHook(
      ({ search }: { search: string }) =>
        useTravelersList({ initialPage, search, initialSearch: "" }),
      { initialProps: { search: "" } },
    )

    rerender({ search: "ana" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await act(async () => {
      await result.current.fetchNextPage()
    })

    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("search=ana&offset=1"))

    resolveAnaPage(new Response(JSON.stringify(anaPage), { status: 200 }))
    await waitFor(() => expect(result.current.pages[0]?.totalCount).toBe(0))
  })

  it("discards a stale fetchNextPage response after search changes", async () => {
    const initialPage: CustomersPageResult = { ...basePage, nextOffset: 1 }
    const anaRow = {
      id: "22222222-2222-4222-8222-222222222222",
      fullName: "Ana Costa",
      email: "ana@example.com",
      phone: "+5511988887777",
      agencyId: "a-1",
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-10T00:00:00.000Z",
      submissionsCount: 2,
      wonCount: 1,
      lifetimeRevenueCents: 80_000,
      lastActivityAt: "2026-06-10T00:00:00.000Z",
      status: "novo" as const,
    }
    const anaPage: CustomersPageResult = {
      rows: [anaRow],
      totalCount: 1,
      nextOffset: null,
    }
    const staleEmptyPage: CustomersPageResult = {
      rows: [],
      totalCount: 0,
      nextOffset: 5,
    }

    const { promise: staleFetchPromise, resolve: resolveStaleFetch } =
      deferred<Response>()

    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async (url) => {
      const u = new URL(url, "http://x")
      const search = u.searchParams.get("search") ?? ""
      const offset = Number(u.searchParams.get("offset") ?? "0")
      if (search === "ana" && offset === 0) {
        return new Response(JSON.stringify(anaPage), { status: 200 })
      }
      if (search === "" && offset === 1) {
        return staleFetchPromise
      }
      throw new Error(`Unexpected fetch call: ${url}`)
    })
    vi.stubGlobal("fetch", fetchMock)

    const { result, rerender } = renderHook(
      ({ search }: { search: string }) =>
        useTravelersList({ initialPage, search, initialSearch: "" }),
      { initialProps: { search: "" } },
    )

    // Kick off a fetchNextPage for the empty search. Do NOT await — keep the
    // response pending while the search changes.
    act(() => {
      void result.current.fetchNextPage()
    })

    // Switch the active search to "ana". The hook fires a fresh fetch that
    // resolves immediately and replaces the state with Ana rows.
    rerender({ search: "ana" })

    await waitFor(() => {
      expect(result.current.pages[0]?.rows[0]?.fullName).toBe("Ana Costa")
    })
    // The active search has settled: the pagination loading flag for the
    // stale fetch must already be cleared, otherwise the UI would spin on the
    // old request even though it has been superseded by the new search.
    expect(result.current.isFetchingNextPage).toBe(false)

    // Settle the stale empty-search fetch. The hardening must reject
    // appending this page to the new search's state.
    resolveStaleFetch(new Response(JSON.stringify(staleEmptyPage), { status: 200 }))

    await waitFor(() => {
      expect(result.current.pages).toHaveLength(1)
    })

    expect(result.current.pages).toHaveLength(1)
    expect(result.current.pages[0]?.rows.map((r) => r.fullName)).toEqual(["Ana Costa"])
    expect(result.current.hasNextPage).toBe(false)

    // Even after the stale pagination promise finally resolves, the loading
    // flag must remain false — the hook must not flip it back on for a
    // response it has discarded as stale.
    expect(result.current.isFetchingNextPage).toBe(false)
  })

  it("invokes showError and retains existing rows when active search fails", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ error: "boom" }), { status: 500 }),
    )
    vi.stubGlobal("fetch", fetchMock)

    const { result } = renderHook(
      ({ search }: { search: string }) =>
        useTravelersList({ initialPage: basePage, search, initialSearch: "" }),
      { initialProps: { search: "ana" } },
    )

    await waitFor(() => {
      expect(mockShowError).toHaveBeenCalledWith("Não foi possível buscar clientes.")
    })

    expect(mockShowError).toHaveBeenCalledTimes(1)
    expect(result.current.pages).toHaveLength(1)
    expect(result.current.pages[0]?.rows[0]?.fullName).toBe("Maria Silva")
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
