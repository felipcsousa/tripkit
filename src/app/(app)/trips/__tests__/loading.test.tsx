// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import TripsLoading from "../loading"

/**
 * The live `src/views/trips/list/TripsList.tsx` renders:
 *  - a mobile block (`md:hidden`) of mobile-card-shaped rows, and
 *  - a desktop block (`hidden ... md:block`) — an
 *    `overflow-hidden rounded-lg border border-border bg-card`
 *    container holding a column-header row + list-row-shaped rows.
 *
 * It does NOT render any search input or filter pills — the page
 * goes straight from `PageHeader` into the list. Earlier drafts of
 * this skeleton fabricated such a toolbar (a `ReceivablesToolbar`-
 * shaped row of 1 search input + 4 filter chips); that block was
 * removed during slice-2 spec review because it had no
 * corresponding live content.
 */
describe("TripsLoading — mirrors TripsList (list-row variant)", () => {
  afterEach(cleanup)

  function getSkeletons(scope: HTMLElement | ParentNode): HTMLElement[] {
    return Array.from(scope.querySelectorAll("[data-slot='skeleton']"))
  }

  function queryDesktopList(container: HTMLElement): HTMLElement {
    // The exact class chain the live `TripsList` mounts:
    //   `hidden overflow-hidden rounded-lg border border-border bg-card md:block`
    // Selector needs the `:block` escape because `:` is a CSS-token
    // boundary, not part of the class name.
    const found = container.querySelector(
      'div.hidden.overflow-hidden.rounded-lg.border.border-border.bg-card.md\\:block'
    )
    if (!found) throw new Error("desktop list container not found")
    return found as HTMLElement
  }

  it("renders every Skeleton with data-skeleton='block'", () => {
    const { container } = render(<TripsLoading />)
    const skeletons = getSkeletons(container)
    expect(skeletons.length).toBeGreaterThan(0)
    for (const skeleton of skeletons) {
      expect(skeleton.getAttribute("data-skeleton")).toBe("block")
    }
  })

  it("renders a PageHeader-shaped block (title + description + primary action)", () => {
    const { container } = render(<TripsLoading />)
    const skeletons = getSkeletons(container)
    // title (h-7 narrow) + description (h-4 wider) + primary action (h-11).
    const tallSkeletons = skeletons.filter((s) => /\bh-(7|11)\b/.test(s.className))
    expect(tallSkeletons.length).toBeGreaterThanOrEqual(2)
  })

  it("renders the real desktop list container shape (rounded-lg border border-border bg-card)", () => {
    const { container } = render(<TripsLoading />)
    // The container carries the live `TripsList` wrapper classes
    // (overflow-hidden rounded-lg border border-border bg-card) with
    // the responsive `hidden md:block` utilities. The legacy loading
    // wrapped 6 rows in a single `rounded-xl` cardwall — after R4,
    // exactly 3 `rounded-xl border bg-card` mobile cards appear
    // (one per mobile-card row), never 6.
    expect(
      container.querySelector(
        'div.hidden.overflow-hidden.rounded-lg.border.border-border.bg-card.md\\:block'
      )
    ).toBeTruthy()
    expect(container.querySelectorAll(".rounded-xl.border.bg-card")).toHaveLength(3)
  })

  it("renders a column-header skeleton row inside the desktop list container", () => {
    const { container } = render(<TripsLoading />)
    const desktop = queryDesktopList(container)
    // Column-header row: same grid + `border-b border-border-subtle
    // px-4 py-2` chrome as the live `TripsList` header row.
    const headerRow = desktop.querySelector(
      "div.grid.border-b.border-border-subtle.px-4.py-2"
    )
    expect(headerRow).toBeTruthy()
    // 6 column-header skeleton chips (Nome / Destino / Datas /
    // Status / Vagas / Valor) — same column count as the live header.
    const headerSkeletons = headerRow!.querySelectorAll("[data-slot='skeleton']")
    expect(headerSkeletons).toHaveLength(6)
  })

  it("renders a mobile-card-shaped stack inside an md:hidden container (3 mobile cards)", () => {
    const { container } = render(<TripsLoading />)
    // The live `TripsList` mounts a `<div className="space-y-3 md:hidden">`
    // containing 3 `TripSummary variant="mobile-card"` instances. The
    // loading skeleton must mirror that wrapper + a stack of 3
    // mobile-card-shaped placeholders so the mobile layout doesn't
    // collapse to nothing during streaming.
    const mobileContainer = container.querySelector("div.space-y-3.md\\:hidden")
    expect(mobileContainer).not.toBeNull()
    const mobileSkeletons = Array.from(
      mobileContainer!.querySelectorAll("[data-slot='skeleton']")
    )
    // Each mobile card carries at least 2 placeholder blocks
    // (avatar + title/subtitle). 3 cards × ≥2 placeholders = ≥6.
    expect(mobileSkeletons.length).toBeGreaterThanOrEqual(6)
    // The mobile stack must include avatar-shaped placeholders
    // matching the live `TripSummary mobile-card` avatar (size-10
    // rounded-lg). Exactly one avatar per mobile card → 3 total.
    const mobileAvatars = mobileSkeletons.filter(
      (s) => /\bsize-10\b/.test(s.className) && /\brounded-lg\b/.test(s.className)
    )
    expect(mobileAvatars).toHaveLength(3)
  })

  it("renders 3 desktop list-row avatars + 3 mobile-card avatars (totals = 6, distinguished by container)", () => {
    const { container } = render(<TripsLoading />)
    // After R4: mobile stack adds 3 mobile-card-shaped skeletons, each
    // carrying its own avatar (size-10 rounded-lg). The desktop list
    // still renders its own 3 row avatars. Total avatar count is now
    // 6 (3 desktop + 3 mobile). The previous "exactly 3 avatars
    // total" guard was a regression guard against a legacy 6-row
    // cardwall — that guard is now replaced by container-scoped
    // assertions (desktop query + md:hidden mobile query).
    const desktop = queryDesktopList(container)
    const desktopAvatars = getSkeletons(desktop).filter(
      (s) => /\bsize-10\b/.test(s.className) && /\brounded-lg\b/.test(s.className)
    )
    expect(desktopAvatars).toHaveLength(3)
    const mobileContainer = container.querySelector("div.space-y-3.md\\:hidden")
    expect(mobileContainer).not.toBeNull()
    const mobileAvatars = Array.from(
      mobileContainer!.querySelectorAll("[data-slot='skeleton']")
    ).filter(
      (s) => /\bsize-10\b/.test(s.className) && /\brounded-lg\b/.test(s.className)
    )
    expect(mobileAvatars).toHaveLength(3)
  })

  it("renders exactly 3 list-row-shaped trip skeletons inside the desktop container (the plan lock)", () => {
    const { container } = render(<TripsLoading />)
    const desktop = queryDesktopList(container)
    const skeletons = getSkeletons(desktop)
    // Each list row carries one avatar-shaped skeleton (size-10
    // rounded-lg). The column-header row has no avatar, so the
    // desktop-only count equals the row count.
    const avatars = skeletons.filter(
      (s) => /\bsize-10\b/.test(s.className) && /\brounded-lg\b/.test(s.className)
    )
    expect(avatars).toHaveLength(3)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<TripsLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })

  it("does not render a fabricated search/filter toolbar (regression guard)", () => {
    // Earlier drafts of this skeleton rendered a search-input + 4
    // filter-pill toolbar above the list. TripsList does not render
    // such a toolbar. The only `rounded-full` skeletons this
    // skeleton emits are the per-row status-badge placeholders —
    // exactly one per list row → 3 total. A 4-chip toolbar would
    // raise that count past 3 and fail this guard.
    const { container } = render(<TripsLoading />)
    const roundedFull = container.querySelectorAll(
      "[data-slot='skeleton'].rounded-full"
    )
    expect(roundedFull.length).toBe(3)
  })

  it("renders no legacy 6-row cardwall (regression guard against old loading)", () => {
    const { container } = render(<TripsLoading />)
    // The legacy skeleton wrapped 6 trip-row avatars in a single
    // outer cardwall. The current rendering must use exactly 3 trip-
    // row avatars inside the desktop list container — never 6.
    // (R4 added a 3-avatar mobile stack outside the desktop
    // container, so the guard is scoped to the desktop block.)
    const desktop = queryDesktopList(container)
    const skeletons = getSkeletons(desktop)
    const avatars = skeletons.filter((s) => /\bsize-10\b/.test(s.className))
    expect(avatars.length).toBe(3)
  })
})
