// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, cleanup, screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"

// Hoisted so the vi.mock factory below can close over it without
// tripping Vitest's hoisting rules. vi.hoisted runs synchronously
// before vi.mock factories are evaluated.
const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

import {
  ResponsiveSurface,
  ResponsiveSurfaceHeader,
  ResponsiveSurfaceBody,
  ResponsiveSurfaceFooter,
} from "@/components/ui/responsive-surface"

beforeEach(() => {
  useIsMobileMock.mockReset()
})

afterEach(() => {
  cleanup()
})

describe("ResponsiveSurface — surface routing via useIsMobile", () => {
  it("renders a right sheet on desktop (useIsMobile === false)", () => {
    useIsMobileMock.mockReturnValue(false)
    const { container, baseElement } = render(
      <ResponsiveSurface open onOpenChange={() => {}}>
        <p>conteúdo</p>
      </ResponsiveSurface>
    )
    // The ResponsiveSurface wrapper exposes the inferred side as a
    // testable attribute that lives in the in-tree container (the
    // wrapper survives base-ui's Portal mount). The wrapper carries
    // data-side in-tree; the portaled SheetContent also carries it.
    const wrapper = container.querySelector("[data-slot='responsive-surface']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.getAttribute("data-side")).toBe("right")
    // The actual portaled SheetContent Popup also carries the same
    // data-side — assert it on the body-level baseElement so we cover
    // the visible popup, not just the wrapper.
    const sheetContent = baseElement.querySelector(
      "[data-slot='sheet-content']",
    )
    expect(sheetContent).not.toBeNull()
    expect(sheetContent!.getAttribute("data-side")).toBe("right")
  })

  it("renders a bottom sheet on mobile (useIsMobile === true)", () => {
    useIsMobileMock.mockReturnValue(true)
    const { container, baseElement } = render(
      <ResponsiveSurface open onOpenChange={() => {}}>
        <p>conteúdo</p>
      </ResponsiveSurface>
    )
    const wrapper = container.querySelector("[data-slot='responsive-surface']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.getAttribute("data-side")).toBe("bottom")
    const sheetContent = baseElement.querySelector(
      "[data-slot='sheet-content']",
    )
    expect(sheetContent).not.toBeNull()
    expect(sheetContent!.getAttribute("data-side")).toBe("bottom")
  })

  it("renders a bottom sheet while useIsMobile === undefined (SSR-safe default)", () => {
    // AGENTS.md "Mobile UX": "use a nullable mobile hook that returns
    // undefined during SSR (avoiding hidden DOM bloat from md:hidden),
    // then true/false after hydration". Before hydration the hook
    // returns undefined — ResponsiveSurface must default to the
    // mobile shape so the page never flashes the desktop variant
    // during hydration.
    useIsMobileMock.mockReturnValue(undefined)
    const { container, baseElement } = render(
      <ResponsiveSurface open onOpenChange={() => {}}>
        <p>conteúdo</p>
      </ResponsiveSurface>
    )
    const wrapper = container.querySelector("[data-slot='responsive-surface']")
    expect(wrapper!.getAttribute("data-side")).toBe("bottom")
    const sheetContent = baseElement.querySelector(
      "[data-slot='sheet-content']",
    )
    expect(sheetContent).not.toBeNull()
    expect(sheetContent!.getAttribute("data-side")).toBe("bottom")
  })

  it("owns the side decision — the breakpoint is the single source of truth", () => {
    // The primitive owns the mobile/desktop side choice; there is no
    // public `side` prop for callers to override. Any stray `side`
    // attribute passed by a caller must be ignored so the IA
    // (mobile = bottom, desktop = right) always holds. Here we render
    // on desktop and assert `right` regardless of a stray prop.
    useIsMobileMock.mockReturnValue(false)
    const strayProps = { side: "bottom" } as Record<string, unknown>
    const { container, baseElement } = render(
      <ResponsiveSurface open onOpenChange={() => {}} {...strayProps}>
        <p>conteúdo</p>
      </ResponsiveSurface>
    )
    const wrapper = container.querySelector("[data-slot='responsive-surface']")
    expect(wrapper!.getAttribute("data-side")).toBe("right")
    const sheetContent = baseElement.querySelector(
      "[data-slot='sheet-content']",
    )
    expect(sheetContent!.getAttribute("data-side")).toBe("right")
  })
})

describe("ResponsiveSurface — header / body / footer primitives", () => {
  it("ResponsiveSurfaceHeader renders a chrome border separator (border-border-subtle)", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveSurface open onOpenChange={() => {}}>
        <ResponsiveSurfaceHeader data-testid="responsive-header">
          Cabeçalho
        </ResponsiveSurfaceHeader>
        <ResponsiveSurfaceBody>conteúdo</ResponsiveSurfaceBody>
      </ResponsiveSurface>
    )
    const header = screen.getByTestId("responsive-header")
    expect(header).not.toBeNull()
    expect(header.className).toContain("border-b")
    // Sheet chrome uses the Panel-header border token, not the
    // editorial `-hairline` reserved for content sections (design.md §6).
    expect(header.className).toContain("border-border-subtle")
    expect(header.className).not.toContain("border-border-hairline")
  })

  it("ResponsiveSurfaceBody simply renders its children", () => {
    useIsMobileMock.mockReturnValue(false)
    const { container } = render(
      <div>
        <ResponsiveSurfaceBody data-testid="responsive-body">
          conteúdo do body
        </ResponsiveSurfaceBody>
      </div>
    )
    const body = screen.getByTestId("responsive-body")
    expect(body.textContent).toBe("conteúdo do body")
    // barebones container — no extra wrapper churn
    expect(body.tagName).toBe("DIV")
    expect(container.querySelector("[data-testid='responsive-body']")).not.toBeNull()
  })

  it("ResponsiveSurfaceFooter locks the footer to the bottom of the sheet (mt-auto)", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveSurface open onOpenChange={() => {}}>
        <ResponsiveSurfaceFooter data-testid="responsive-footer">
          ação
        </ResponsiveSurfaceFooter>
      </ResponsiveSurface>
    )
    const footer = screen.getByTestId("responsive-footer")
    expect(footer.className).toContain("mt-auto")
    expect(footer.className).toContain("border-t")
  })
})

describe("ResponsiveSurface — wiring (onOpenChange propagation)", () => {
  it("forwards onOpenChange through to the underlying Sheet (close path)", async () => {
    useIsMobileMock.mockReturnValue(false)
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    const { baseElement } = render(
      <ResponsiveSurface open={true} onOpenChange={onOpenChange}>
        <p>conteúdo</p>
      </ResponsiveSurface>
    )
    // SheetContent's close button is exposed via the locked
    // data-slot="sheet-close" hook. It's portaled to document.body,
    // so we query the body-level baseElement (not the per-test
    // container) to find it.
    const closeButton = baseElement.querySelector('[data-slot="sheet-close"]')
    expect(closeButton).not.toBeNull()
    await user.click(closeButton as HTMLElement)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
  })
})
