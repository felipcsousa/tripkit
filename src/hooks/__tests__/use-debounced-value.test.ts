// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useDebouncedValue } from "../use-debounced-value"

afterEach(() => vi.useRealTimers())

describe("useDebouncedValue", () => {
  it("returns the initial value synchronously", () => {
    const { result } = renderHook(() => useDebouncedValue("init", 100))
    expect(result.current).toBe("init")
  })

  it("emits the new value after delayMs", () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: "a" } },
    )
    rerender({ value: "b" })
    expect(result.current).toBe("a")
    act(() => {
      vi.advanceTimersByTime(250)
    })
    expect(result.current).toBe("b")
  })

  it("collapses rapid changes to the latest value", () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: "a" } },
    )
    rerender({ value: "ab" })
    act(() => vi.advanceTimersByTime(100))
    rerender({ value: "abc" })
    act(() => vi.advanceTimersByTime(100))
    rerender({ value: "abcd" })
    act(() => vi.advanceTimersByTime(250))
    expect(result.current).toBe("abcd")
  })

  it("cancels pending update when value changes again before fire", () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: "a" } },
    )
    rerender({ value: "b" })
    act(() => vi.advanceTimersByTime(100))
    rerender({ value: "c" })
    act(() => vi.advanceTimersByTime(100))
    expect(result.current).toBe("a")
    act(() => vi.advanceTimersByTime(250))
    expect(result.current).toBe("c")
  })

  it("cleans up the timer on unmount", () => {
    vi.useFakeTimers()
    const { result, rerender, unmount } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: "a" } },
    )
    rerender({ value: "b" })
    unmount()
    act(() => vi.advanceTimersByTime(500))
    expect(result.current).toBe("a")
  })
})
