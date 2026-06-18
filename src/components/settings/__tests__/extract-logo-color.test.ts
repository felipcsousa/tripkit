import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { extractDominantColor } from "../extract-logo-color"

describe("extractDominantColor", () => {
  const originalImage = global.Image

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    // Restore the real Image constructor so we don't leak the mock into
    // subsequent test files in the same Vitest worker.
    global.Image = originalImage
  })

  it("returns null when image fails to load (CORS, 404, etc.)", () => {
    global.Image = class {
      _src = ""
      set src(v: string) {
        this._src = v
        setTimeout(() => this.onerror?.(new Event("error")))
      }
      onload: (() => void) | null = null
      onerror: ((e: Event) => void) | null = null
      crossOrigin = ""
      width = 0
      height = 0
    } as unknown as typeof Image

    const promise = extractDominantColor("https://example.com/blocked.png")
    vi.runAllTimers()
    return expect(promise).resolves.toBeNull()
  })
})
