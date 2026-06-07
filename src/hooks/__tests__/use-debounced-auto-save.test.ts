// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useDebouncedAutoSave } from "@/hooks/use-debounced-auto-save"

describe("useDebouncedAutoSave", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("debounces the server call and reports status", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 400 }))
    act(() => result.current.patch({ a: 1 }))
    act(() => result.current.patch({ a: 2 }))
    await act(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({ a: 2 })
    expect(result.current.status).toBe("saved")
  })

  it("reports error status on failure and retries on next patch", async () => {
    const save = vi.fn()
      .mockResolvedValueOnce({ ok: false as const, error: "boom" })
      .mockResolvedValueOnce({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 100 }))
    act(() => result.current.patch({ x: 1 }))
    await act(async () => {
      vi.advanceTimersByTime(100)
    })
    expect(result.current.status).toBe("error")
    expect(result.current.error).toBe("boom")
    act(() => result.current.patch({ x: 2 }))
    await act(async () => {
      vi.advanceTimersByTime(100)
    })
    expect(result.current.status).toBe("saved")
  })

  it("flush invokes the save immediately", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 1000 }))
    act(() => result.current.patch({ y: 1 }))
    await act(async () => {
      result.current.flush()
    })
    expect(save).toHaveBeenCalledTimes(1)
  })
})
