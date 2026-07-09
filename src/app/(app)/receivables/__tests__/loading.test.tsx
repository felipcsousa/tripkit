// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import ReceivablesLoading from "../loading"

describe("ReceivablesLoading — mirrors ReceivablesPage + ReceivablesSkeleton", () => {
  afterEach(cleanup)

  function getSkeletons(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll("[data-slot='skeleton']"))
  }

  it("renders every Skeleton with data-skeleton='block'", () => {
    const { container } = render(<ReceivablesLoading />)
    const skeletons = getSkeletons(container)
    expect(skeletons.length).toBeGreaterThan(0)
    for (const skeleton of skeletons) {
      expect(skeleton.getAttribute("data-skeleton")).toBe("block")
    }
  })

  it("renders an editorial-tall PageHeader title skeleton (h-12+)", () => {
    const { container } = render(<ReceivablesLoading />)
    const skeletons = getSkeletons(container)
    // The receivables PageHeader uses `editorial` (font-display
    // text-5xl ≈ 48px). The title is the leading Skeleton of the
    // first block — distinguishing it from hero value skeletons
    // (`h-7 w-40`) inside `ReceivablesSkeleton` further down.
    expect(skeletons.length).toBeGreaterThanOrEqual(1)
    const title = skeletons[0]
    // Editorial title height: h-12 or h-14 (≈ text-5xl font-display).
    expect(title.className).toMatch(/\bh-(12|14|16|20)\b/)
    expect(title.className).toMatch(/\bw-40\b/)
    // Description skeleton remains a thin label (h-4, wider).
    const descriptionSkeleton = skeletons.filter(
      (s) => /\bh-4\b/.test(s.className) && /\bw-72\b/.test(s.className)
    )
    expect(descriptionSkeleton.length).toBeGreaterThanOrEqual(1)
  })

  it("renders 3 hero tiles in the ReceivablesHero block", () => {
    const { container } = render(<ReceivablesLoading />)
    const skeletons = getSkeletons(container)
    // Each hero tile has: label (h-3 w-32) + value (h-7 w-40) +
    // helper (h-3 w-24). Count the value skeletons.
    const heroValues = skeletons.filter(
      (s) => /\bh-7\b/.test(s.className) && /\bw-40\b/.test(s.className)
    )
    expect(heroValues.length).toBeGreaterThanOrEqual(3)
  })

  it("renders 4 mobile card placeholders (mirrors ReceivablesCards)", () => {
    const { container } = render(<ReceivablesLoading />)
    // Mobile card placeholders are split across the 4 cards. Each card
    // has: title (h-4 w-32) + subtitle (h-3 w-48) + amount (h-4 w-24) =
    // 3 skeletons × 4 cards = 12 total. To make the assertion robust
    // against reordering, count the cards by their `md:hidden` parent.
    const mobileContainer = container.querySelector("div.md\\:hidden")
    expect(mobileContainer).not.toBeNull()
    // We accept at least 4 mobile card skeletons even if wrapped
    // differently from a strict `<div>` per card.
    const mobileSkeletons = Array.from(
      mobileContainer!.querySelectorAll("[data-slot='skeleton']")
    )
    expect(mobileSkeletons.length).toBeGreaterThanOrEqual(8)
  })

  it("renders 5 desktop row skeletons (mirrors ReceivablesTable)", () => {
    const { container } = render(<ReceivablesLoading />)
    // Desktop rows are h-9 w-full inside a `md:block` container.
    const desktopContainer = container.querySelector("div.hidden.md\\:block")
    expect(desktopContainer).not.toBeNull()
    const desktopRows = Array.from(
      desktopContainer!.querySelectorAll("[data-slot='skeleton']")
    )
    expect(desktopRows).toHaveLength(5)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<ReceivablesLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })
})
