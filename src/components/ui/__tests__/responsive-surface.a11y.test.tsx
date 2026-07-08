// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, cleanup, screen } from "@testing-library/react"
import { axe } from "vitest-axe"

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
} from "@/components/ui/responsive-surface"

beforeEach(() => {
  useIsMobileMock.mockReset()
})

afterEach(() => {
  cleanup()
})

describe("ResponsiveSurface — accessibility", () => {
  it("exposes the SheetTitle to assistive tech via aria-labelledby (axe-clean on desktop)", async () => {
    useIsMobileMock.mockReturnValue(false)
    const { baseElement } = render(
      <ResponsiveSurface
        open
        onOpenChange={() => {}}
        title="Editar campo"
      >
        <ResponsiveSurfaceHeader>Header extra</ResponsiveSurfaceHeader>
        <ResponsiveSurfaceBody>conteúdo</ResponsiveSurfaceBody>
      </ResponsiveSurface>
    )
    // base-ui's SheetTitle is rendered as a heading with the title text.
    // The SheetContent (and its title) live in a Portal that mounts under
    // document.body, so they are reachable via `baseElement` but not via
    // the per-test `container`. Scanning the smaller `container` would
    // miss the portaled surface — that's the surface axe needs to see
    // for the sheet's a11y contract.
    const title = baseElement.querySelector(`[data-slot="sheet-title"]`)
    expect(title).not.toBeNull()
    expect(title!.textContent).toBe("Editar campo")
    expect(screen.getAllByText("Editar campo").length).toBeGreaterThan(0)
    const results = await axe(baseElement)
    expect(results).toHaveNoViolations()
  })

  it("renders the title element with the title text on mobile (axe-clean)", async () => {
    useIsMobileMock.mockReturnValue(true)
    const { baseElement } = render(
      <ResponsiveSurface
        open
        onOpenChange={() => {}}
        title="Adicionar campo"
      >
        <ResponsiveSurfaceBody>conteúdo</ResponsiveSurfaceBody>
      </ResponsiveSurface>
    )
    const title = baseElement.querySelector(`[data-slot="sheet-title"]`)
    expect(title).not.toBeNull()
    expect(title!.textContent).toBe("Adicionar campo")
    // Same portal rationale as the desktop test — scan the body-level
    // baseElement so the portaled SheetContent is included.
    const results = await axe(baseElement)
    expect(results).toHaveNoViolations()
  })

  it("exposes the responsive-surface slot to the parent DOM so test selectors have a stable hook", () => {
    // ARIA / tests parallel: even when no title is supplied, the
    // responsive-surface wrapper must be addressable by its slot
    // attribute (the contract that downstream tests rely on).
    useIsMobileMock.mockReturnValue(false)
    const { container } = render(
      <ResponsiveSurface open onOpenChange={() => {}}>
        <ResponsiveSurfaceBody>conteúdo</ResponsiveSurfaceBody>
      </ResponsiveSurface>
    )
    const wrapper = container.querySelector("[data-slot='responsive-surface']")
    expect(wrapper).not.toBeNull()
  })
})