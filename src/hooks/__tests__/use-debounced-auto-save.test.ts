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

  // Regression: dogfood bug #17. The form editor emits several partial
  // patches in quick succession (label, then help_text, then type, then
  // options). The auto-save must persist the MERGED state, not just the
  // last call — otherwise the label and help_text are lost as soon as
  // the user changes the type or adds an option.
  it("merges sequential patches so the latest save carries every key", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 100 }))
    act(() => result.current.patch({ label: "Estilo de viagem" }))
    act(() => result.current.patch({ type: "short_text" }))
    act(() => result.current.patch({ is_required: true }))
    await act(async () => {
      vi.advanceTimersByTime(100)
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({
      label: "Estilo de viagem",
      type: "short_text",
      is_required: true,
    })
  })

  it("flush sends the merged patch, not the last call only", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 1000 }))
    act(() => result.current.patch({ label: "A" }))
    act(() => result.current.patch({ type: "short_text" }))
    await act(async () => {
      result.current.flush()
    })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({ label: "A", type: "short_text" })
  })

  it("flush with no prior patch does not call save", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 400 }))
    await act(async () => {
      result.current.flush()
    })
    expect(save).not.toHaveBeenCalled()
  })

  it("double flush after debounce fires calls save only once", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 400 }))
    act(() => result.current.patch({ foo: "bar" }))
    // Let the debounce fire naturally
    await act(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(save).toHaveBeenCalledTimes(1)
    // Flush again — pending ref should have been cleared so no extra save
    await act(async () => {
      result.current.flush()
    })
    expect(save).toHaveBeenCalledTimes(1)
  })

  it("clears pending after flush so subsequent patch does not re-merge stale data", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 400 }))
    // First patch + flush saves { a: 1 }
    act(() => result.current.patch({ a: 1 }))
    await act(async () => {
      result.current.flush()
    })
    expect(save).toHaveBeenCalledWith({ a: 1 })
    // Second patch after flush should carry only { b: 2 }, not { a: 1, b: 2 }
    act(() => result.current.patch({ b: 2 }))
    await act(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(save).toHaveBeenLastCalledWith({ b: 2 })
  })

  it("defaults the debounce delay to 400ms when options is omitted", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save))
    act(() => result.current.patch({ a: 1 }))
    // Advance only 399ms — under the default 400ms threshold, save must NOT fire.
    await act(async () => {
      vi.advanceTimersByTime(399)
    })
    expect(save).not.toHaveBeenCalled()
    // Advance the rest of the default window.
    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(save).toHaveBeenCalledTimes(1)
  })
})
