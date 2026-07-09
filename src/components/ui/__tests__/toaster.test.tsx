// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render } from "@testing-library/react"

const sonnerMock = vi.hoisted(() => {
  const Toaster = vi.fn((_props: Record<string, unknown>) => null)
  const toast = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  }
  return { Toaster, toast }
})

vi.mock("sonner", () => sonnerMock)

import { Toaster } from "../toaster"

type ToasterProps = Record<string, unknown>
const calls = (): ToasterProps =>
  (sonnerMock.Toaster.mock.calls[0]?.[0] ?? {}) as ToasterProps

describe("Toaster design-token wiring", () => {
  it("renders sonner's Toaster exactly once", () => {
    render(<Toaster />)
    expect(sonnerMock.Toaster).toHaveBeenCalledTimes(1)
  })

  it("does NOT pass richColors (we map colors to TripKit tokens ourselves)", () => {
    render(<Toaster />)
    const props = calls()
    expect(props.richColors).toBeFalsy()
  })

  it("disables closeButton (Success is a moment, not a state)", () => {
    render(<Toaster />)
    expect(calls().closeButton).toBe(false)
  })

  it("disables expand (no layout-property animations on the stack)", () => {
    render(<Toaster />)
    expect(calls().expand).toBe(false)
  })

  it("keeps the current top-right position", () => {
    render(<Toaster />)
    expect(calls().position).toBe("top-right")
  })

  it("maps success, error, warning, and info classNames to TripKit tokens", () => {
    render(<Toaster />)
    const props = calls() as {
      toastOptions?: {
        classNames?: Record<string, string>
      }
    }
    const classNames = props.toastOptions?.classNames
    expect(classNames).toBeDefined()
    expect(classNames).toHaveProperty("success")
    expect(classNames).toHaveProperty("error")
    expect(classNames).toHaveProperty("warning")
    expect(classNames).toHaveProperty("info")
  })

  it("success classNames reference --success-container / --success tokens", () => {
    render(<Toaster />)
    const props = calls() as {
      toastOptions?: { classNames?: Record<string, string> }
    }
    const success = props.toastOptions?.classNames?.success ?? ""
    expect(success).toContain("var(--success-container)")
    expect(success).toContain("var(--success)")
  })

  it("error classNames use --destructive / --destructive-foreground tokens", () => {
    render(<Toaster />)
    const props = calls() as {
      toastOptions?: { classNames?: Record<string, string> }
    }
    const error = props.toastOptions?.classNames?.error ?? ""
    expect(error).toContain("var(--destructive)")
    expect(error).toContain("var(--destructive-foreground)")
  })

  it("warning classNames reference --warning-container / --warning tokens", () => {
    render(<Toaster />)
    const props = calls() as {
      toastOptions?: { classNames?: Record<string, string> }
    }
    const warning = props.toastOptions?.classNames?.warning ?? ""
    expect(warning).toContain("var(--warning-container)")
    expect(warning).toContain("var(--warning)")
  })

  it("info classNames reference --info-container / --info tokens", () => {
    render(<Toaster />)
    const props = calls() as {
      toastOptions?: { classNames?: Record<string, string> }
    }
    const info = props.toastOptions?.classNames?.info ?? ""
    expect(info).toContain("var(--info-container)")
    expect(info).toContain("var(--info)")
  })

  it("forces the body font to Manrope via toastOptions.style.fontFamily", () => {
    render(<Toaster />)
    const props = calls() as {
      toastOptions?: { style?: { fontFamily?: string } }
    }
    const fontFamily = props.toastOptions?.style?.fontFamily ?? ""
    expect(fontFamily).toContain("var(--font-manrope)")
    expect(fontFamily).toMatch(/Manrope/)
  })
})
