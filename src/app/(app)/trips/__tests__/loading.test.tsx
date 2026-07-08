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
    // wrapped 6 rows in a single `rounded-xl` cardwall — this
    // skeleton must NOT regress to that.
    expect(
      container.querySelector(
        'div.hidden.overflow-hidden.rounded-lg.border.border-border.bg-card.md\\:block'
      )
    ).toBeTruthy()
    expect(container.querySelector(".rounded-xl.border.bg-card")).toBeNull()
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
    // row avatars — never 6.
    const skeletons = getSkeletons(container)
    const avatars = skeletons.filter((s) => /\bsize-10\b/.test(s.className))
    expect(avatars.length).toBe(3)
  })
})
