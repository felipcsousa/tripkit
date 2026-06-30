// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"
import { useTravelersList } from "../use-travelers-list"
import { basePage, makeFetchMock } from "./__fixtures__/travelers-list"
import type { CustomersPageResult } from "@/domains/travelers"

beforeEach(() => {
  vi.stubGlobal("fetch", makeFetchMock(() => basePage))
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
    await act(() => new Promise((r) => setTimeout(r, 0)))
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
      useTravelersList({ initialPage: { ...basePage, nextOffset: 1 }, search: "", initialSearch: "" }),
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
})
