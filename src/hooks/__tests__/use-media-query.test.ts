// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useMediaQuery } from "@/hooks/use-media-query"

describe("useMediaQuery", () => {
  const mockMatchMedia = (matches: boolean) => {
    const listeners: Array<(e: { matches: boolean }) => void> = []
    const mql = {
      matches,
      media: "",
      onchange: null,
      addEventListener: vi.fn((_e: string, cb: (e: { matches: boolean }) => void) => listeners.push(cb)),
      removeEventListener: vi.fn((_e: string, cb: (e: { matches: boolean }) => void) => {
        const idx = listeners.indexOf(cb)
        if (idx >= 0) listeners.splice(idx, 1)
      }),
      dispatchEvent: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }
    return { mql, listeners, fire: (v: boolean) => listeners.forEach((l) => l({ matches: v })) }
  }

  beforeEach(() => {
    // Re-install a real (spyable) matchMedia for tests that need it.
    // The "missing matchMedia" test overrides to undefined below.
    const noopMql = {
      matches: false,
      media: "",
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
      addListener: () => {},
      removeListener: () => {},
    } as unknown as MediaQueryList
    window.matchMedia = () => noopMql
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("stays [null, false] when matchMedia is missing: effect notices and bails", async () => {
    // The hook must return [null, false] initially, AND the effect must also
    // notice that window.matchMedia is undefined and bail without calling
    // setMatches/setIsResolved. We verify this by waiting for the effect to
    // run and asserting the tuple is still [null, false] afterwards.
    ;(window as unknown as { matchMedia?: unknown }).matchMedia = undefined
    const { result } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(result.current).toEqual([null, false])
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current).toEqual([null, false])
  })

  it("returns [matches, true] after the effect runs when matchMedia is defined", () => {
    const { mql } = mockMatchMedia(true)
    vi.spyOn(window, "matchMedia").mockImplementation(() => mql as unknown as MediaQueryList)
    const { result } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(result.current).toEqual([true, true])
  })

  it("re-renders with the new value when the query changes", () => {
    const { mql, fire } = mockMatchMedia(false)
    vi.spyOn(window, "matchMedia").mockImplementation(() => mql as unknown as MediaQueryList)
    const { result } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(result.current).toEqual([false, true])
    act(() => fire(true))
    expect(result.current).toEqual([true, true])
  })

  it("re-subscribes when the query changes: removes old listener and calls matchMedia with the new query", () => {
    // Each call to the mockImplementation factory should yield a fresh mql
    // so we can verify cleanup of the previous effect's listener.
    const mqlA = {
      matches: false,
      media: "",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }
    const mqlB = {
      matches: true,
      media: "",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }
    const matchMediaSpy = vi
      .spyOn(window, "matchMedia")
      .mockImplementation((q: string) => (q === "(min-width: 768px)" ? (mqlA as unknown as MediaQueryList) : (mqlB as unknown as MediaQueryList)))

    const { result, rerender } = renderHook(({ q }: { q: string }) => useMediaQuery(q), {
      initialProps: { q: "(min-width: 768px)" },
    })

    expect(matchMediaSpy).toHaveBeenLastCalledWith("(min-width: 768px)")
    expect(mqlA.addEventListener).toHaveBeenCalledWith("change", expect.any(Function))
    expect(result.current).toEqual([false, true])

    rerender({ q: "(min-width: 1024px)" })

    // New matchMedia call with the new query.
    expect(matchMediaSpy).toHaveBeenLastCalledWith("(min-width: 1024px)")
    // Old listener was removed by the previous effect's cleanup.
    expect(mqlA.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function))
    // New listener was attached to the new mql.
    expect(mqlB.addEventListener).toHaveBeenCalledWith("change", expect.any(Function))
    // State reflects the new mql's initial matches.
    expect(result.current).toEqual([true, true])
  })

  it("removes its listener on unmount", () => {
    const { mql } = mockMatchMedia(false)
    vi.spyOn(window, "matchMedia").mockImplementation(() => mql as unknown as MediaQueryList)
    const { unmount } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(mql.addEventListener).toHaveBeenCalledWith("change", expect.any(Function))
    unmount()
    expect(mql.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function))
  })
})
