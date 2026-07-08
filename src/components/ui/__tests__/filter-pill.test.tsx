// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { FilterPill } from "@/components/ui/filter-pill"

afterEach(cleanup)

describe("FilterPill — 44x44 mobile touch target (AGENTS.md Mobile UX)", () => {
  // AGENTS.md "Mobile UX" → "Touch targets": minimum 44x44px for any
  // interactive element. The filter pill is the canonical
  // grouped-filter affordance (Recebíveis status chips, Interessados
  // status/source chips). On mobile it must carry `min-h-11` (the 44px
  // Tailwind token); on desktop it resets to `md:min-h-9` (36px, the
  // desktop baseline that matches the rest of the toolbar chrome).
  //
  // Each test renders ONE pill with a distinct label and scopes the
  // query to `container.firstElementChild` (the pill button is the
  // only rendered element). The distinct label and scoped query make
  // the assertions robust against any RTL container leftovers across
  // the suite.

  it("renders an interactive button with the locked min-h-11 mobile touch target", () => {
    const { container } = render(
      <FilterPill active={false} onClick={() => {}}>
        mobile-target
      </FilterPill>,
    )
    const pill = container.querySelector("button")
    expect(pill).not.toBeNull()
    expect(pill!.className).toMatch(/\bmin-h-11\b/)
  })

  it("resets to md:min-h-9 on desktop (compact chrome that matches the toolbar baseline)", () => {
    const { container } = render(
      <FilterPill active={false} onClick={() => {}}>
        desktop-reset
      </FilterPill>,
    )
    const pill = container.querySelector("button")
    expect(pill).not.toBeNull()
    expect(pill!.className).toMatch(/\bmd:min-h-9\b/)
  })

  it("does NOT carry md:min-h-11 (regression guard — desktop uses min-h-9 only)", () => {
    // Negative assertion: the mobile-first utility must NOT leak into
    // the desktop breakpoint as `md:min-h-11` (which would inflate
    // the bar above the locked desktop chrome). The companion
    // positive checks on the same render keep the negative assertion
    // from being trivially true on an empty class string.
    const { container } = render(
      <FilterPill active onClick={() => {}}>
        active-state
      </FilterPill>,
    )
    const pill = container.querySelector("button")
    expect(pill).not.toBeNull()
    expect(pill!.className).not.toMatch(/\bmd:min-h-11\b/)
    expect(pill!.className).toMatch(/\bmin-h-11\b/)
    expect(pill!.className).toMatch(/\bmd:min-h-9\b/)
  })
})
