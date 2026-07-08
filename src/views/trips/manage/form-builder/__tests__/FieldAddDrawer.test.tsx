// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

// FieldAddDrawer routes through ResponsiveSurface, which calls
// `useIsMobile()`. In jsdom, `matchMedia` returns `matches: false` for
// every query, so without an explicit mock the hook resolves to
// `false` and ResponsiveSurface would pick the desktop (right-side)
// shape — but the FieldAddDrawer is a mobile-only-by-IA surface
// (desktop uses DesktopFieldRail). We pin the hook to `undefined`
// (SSR state) so ResponsiveSurface defaults to the mobile/bottom
// shape the locked form-builder IA requires.
const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

import { FieldAddDrawer } from "@/views/trips/manage/form-builder/FieldAddDrawer"

describe("FieldAddDrawer", () => {
  beforeEach(() => {
    useIsMobileMock.mockReset()
    useIsMobileMock.mockReturnValue(undefined)
  })

  afterEach(() => cleanup())

  it("renders through ResponsiveSurface as a bottom drawer with palette content", () => {
    render(<FieldAddDrawer open onOpenChange={vi.fn()} onAdd={vi.fn()} />)
    // The new ResponsiveSurface wrapper is the test hook — the
    // implementation detail of which slot (sheet-content vs. popup)
    // carries the `data-side` is now inside the deep module.
    const wrapper = document.querySelector("[data-slot='responsive-surface']")
    expect(wrapper).not.toBeNull()
    // The wrapper propagates the inferred side to its outer element
    // (test-friendly attribute) AND the popup carries its own
    // `data-side` from base-ui. Both should agree on `bottom` here.
    expect(wrapper!.getAttribute("data-side")).toBe("bottom")
    const content = document.querySelector("[data-side='bottom']")
    expect(content).not.toBeNull()
    expect(screen.getByText("Resposta curta")).toBeInTheDocument()
  })

  it("calls onAdd when a type is picked and onOpenChange(false) afterwards", () => {
    const onAdd = vi.fn()
    const onOpenChange = vi.fn()
    render(<FieldAddDrawer open onOpenChange={onOpenChange} onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith("short_text")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
