// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useDebouncedCallback } from "@/hooks/use-debounced-callback"

describe("useDebouncedCallback", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("calls the callback after the delay", () => {
    const cb = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(cb, 400))
    act(() => result.current("a"))
    act(() => result.current("b"))
    act(() => result.current("c"))
    expect(cb).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(399))
    expect(cb).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(cb).toHaveBeenCalledTimes(1)
    expect(cb).toHaveBeenCalledWith("c")
  })

  it("flush invokes the callback immediately with the latest args", () => {
    const cb = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(cb, 400))
    act(() => result.current("x"))
    act(() => result.current.flush())
    expect(cb).toHaveBeenCalledWith("x")
  })

  it("cancel prevents the pending callback", () => {
    const cb = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(cb, 400))
    act(() => result.current("y"))
    act(() => result.current.cancel())
    act(() => vi.advanceTimersByTime(1000))
    expect(cb).not.toHaveBeenCalled()
  })
})
