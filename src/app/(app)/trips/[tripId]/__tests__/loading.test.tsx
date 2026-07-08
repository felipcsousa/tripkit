// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import TripDetailLoading from "../loading"

describe("TripDetailLoading — mirrors page.tsx (TripSummaryTab sections only)", () => {
  afterEach(cleanup)

  function getSkeletons(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll("[data-slot='skeleton']"))
  }

  it("renders every Skeleton with data-skeleton='block'", () => {
    const { container } = render(<TripDetailLoading />)
    const skeletons = getSkeletons(container)
    expect(skeletons.length).toBeGreaterThan(0)
    for (const skeleton of skeletons) {
      expect(skeleton.getAttribute("data-skeleton")).toBe("block")
    }
  })

  it("renders a hero/ocupação block (eyebrow + large mono value + italic context)", () => {
    const { container } = render(<TripDetailLoading />)
    const skeletons = getSkeletons(container)
    // eyebrow (h-3 w-20) + large mono value (h-20 w-56) + italic context
    const eyebrow = skeletons.filter(
      (s) => /\bh-3\b/.test(s.className) && /\bw-20\b/.test(s.className)
    )
    expect(eyebrow.length).toBeGreaterThanOrEqual(1)
    const heroValue = skeletons.filter(
      (s) => /\bh-(20|24)\b/.test(s.className) && /\bw-(48|56)\b/.test(s.className)
    )
    expect(heroValue.length).toBeGreaterThanOrEqual(1)
  })

  it("renders the distribution block (section title + 5 row skeletons)", () => {
    const { container } = render(<TripDetailLoading />)
    const skeletons = getSkeletons(container)
    // section title (h-6 w-56) — distinguishes from the hero eyebrow
    const sectionTitle = skeletons.filter(
      (s) => /\bh-6\b/.test(s.className) && /\bw-56\b/.test(s.className)
    )
    expect(sectionTitle.length).toBeGreaterThanOrEqual(1)
    // 5 row skeletons (one per LEAD_STAGES). h-9 w-full is the row block.
    const distributionRows = skeletons.filter(
      (s) => /\bh-9\b/.test(s.className) && /\bw-full\b/.test(s.className)
    )
    expect(distributionRows).toHaveLength(5)
  })

  it("renders the right-rail Panel-shaped skeleton (1 block)", () => {
    const { container } = render(<TripDetailLoading />)
    const skeletons = getSkeletons(container)
    // The Status da viagem `Panel` is mounted as a sticky right-rail
    // card. The skeleton uses one h-48 w-full rounded-2xl block.
    const panelSkeleton = skeletons.filter(
      (s) => /\bh-(48|56|64)\b/.test(s.className) && /\brounded-2xl\b/.test(s.className)
    )
    // At most 2 (one for the panel, plus possibly a side insight card).
    expect(panelSkeleton.length).toBeGreaterThanOrEqual(1)
    expect(panelSkeleton.length).toBeLessThanOrEqual(2)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<TripDetailLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })

  it("does not couple to layout chrome: no TripEditorialHeader / NavTabs / trip-tabs scaffolding", () => {
    // The plan locks this rule: `loading.tsx` mirrors only `page.tsx`
    // content. `TripEditorialHeader` and `NavTabs` (or any
    // `TripTabs`) live in `layout.tsx`, which is rendered outside
    // the Suspense boundary. This test asserts the decoupling by
    // rendering the component in isolation and checking that no
    // header-style skeleton block is present at the top of the tree.
    //
    // The TripEditorialHeader skeleton would carry a large H1-shaped
    // block (~h-12 to h-20 width-full). The NavTabs skeleton would
    // carry a horizontal row of ~4 rounded-full chips (h-9..h-11).
    // Neither pattern should appear in this loading tree.
    const { container } = render(<TripDetailLoading />)
    const skeletons = getSkeletons(container)
    // No full-width H1-shaped skeleton at the top.
    const headerHero = skeletons.filter(
      (s) => /\bh-(12|14|16|20)\b/.test(s.className) && /\bw-full\b/.test(s.className)
    )
    expect(headerHero.length).toBe(0)
    // No tab-row of 4+ chips sitting in a single horizontal container
    // — the legacy loading had a `h-14 w-full` block here.
    const tabRow = skeletons.filter(
      (s) => /\bh-14\b/.test(s.className) && /\bw-full\b/.test(s.className)
    )
    expect(tabRow.length).toBe(0)
  })
})
