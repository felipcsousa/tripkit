// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import DashboardLoading from "../loading"

describe("DashboardLoading — mirrors page.tsx + DashboardActiveContent", () => {
  afterEach(cleanup)

  function getSkeletons(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll("[data-slot='skeleton']"))
  }

  it("renders every Skeleton with data-skeleton='block'", () => {
    const { container } = render(<DashboardLoading />)
    const skeletons = getSkeletons(container)
    expect(skeletons.length).toBeGreaterThan(0)
    for (const skeleton of skeletons) {
      expect(skeleton.getAttribute("data-skeleton")).toBe("block")
    }
  })

  it("renders a PageHeader-shaped block (title + description + actions)", () => {
    const { container } = render(<DashboardLoading />)
    const skeletons = getSkeletons(container)
    // title h-7, description h-4, optional icon button h-9, primary action h-11
    const headerSkeletonWidths = skeletons
      .map((s) => s.className.match(/\bw-(\d+)\b/)?.[1])
      .filter((w): w is string => Boolean(w))
    // title (w-40-ish) + description (w-72-ish) + at least one action button (w-40-ish)
    expect(headerSkeletonWidths.length).toBeGreaterThanOrEqual(3)
  })

  it("renders the large hero value skeleton", () => {
    const { container } = render(<DashboardLoading />)
    const skeletons = getSkeletons(container)
    // hero value (h-16+) and italic context line (h-6+) — both in the hero block
    const heroes = skeletons.filter((s) => /\bh-(1[0-9]|9|2[0-9])\b/.test(s.className))
    expect(heroes.length).toBeGreaterThanOrEqual(2)
  })

  it("renders supporting stat tiles (the DashboardHeroMetric's right column)", () => {
    const { container } = render(<DashboardLoading />)
    const skeletons = getSkeletons(container)
    // Each supporting stat has a label (h-3), value (h-7-ish), and helper
    // (h-3). At least one eyebrow label skeleton (text-[10px] or h-3 wide
    // and short) and supporting value are present.
    const eyebrowLabels = skeletons.filter(
      (s) => /\bh-3\b/.test(s.className) && /\bw-(1[0-9]|2[0-9]|3[0-9])\b/.test(s.className)
    )
    expect(eyebrowLabels.length).toBeGreaterThanOrEqual(1)
  })

  it("renders a checklist-shaped block with N≥2 step rows", () => {
    const { container } = render(<DashboardLoading />)
    // Step rows render as label-shaped skeletons (h-4 narrow widths like
    // `w-8`, `w-20`) inside a `<section>` whose wrapper uses
    // `border-t border-border-hairline`. We count the skeletons inside
    // that section; expect ≥ 6 (= 4 rows × ~1.5 skeletons each).
    const checklistSection = container.querySelector(
      "section.border-border-hairline"
    )
    expect(checklistSection).not.toBeNull()
    const stepRowSkeletons = Array.from(
      checklistSection!.querySelectorAll("[data-slot='skeleton']")
    )
    expect(stepRowSkeletons.length).toBeGreaterThanOrEqual(6)
  })

  it("renders a pipeline-shaped block (3 progress bars)", () => {
    const { container } = render(<DashboardLoading />)
    const skeletons = getSkeletons(container)
    // Pipeline uses three colored bars per buildPipeline; the skeleton
    // emits bar-shaped Skeletons (h-1.5 with w-full).
    const bars = skeletons.filter(
      (s) => /\bh-1\.5\b/.test(s.className) && /\bw-full\b/.test(s.className)
    )
    expect(bars.length).toBe(3)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<DashboardLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })

  /**
   * Slice E.1 parity: the operational-onboarding panel was added between
   * the checklist and the trips pipeline in `dashboard-active-content.tsx`
   * (slice B). The loading skeleton must mirror that slot so the route
   * transition does not flash a missing section. The plan §E.1 calls for
   * a Panel-shaped skeleton and a next-action-shaped skeleton (rounded-full)
   * inside the same hairline section as the rest of the dashboard
   * skeletons. `rounded-full` is unique to the next-action affordance
   * across the loading tree — no other `Skeleton` uses it — so the
   * assertion can be exact.
   */
  it("renders the operational-onboarding panel skeleton block (slice E.1 parity)", () => {
    const { container } = render(<DashboardLoading />)

    // The next-action affordance skeleton uses `rounded-full`. There
    // must be exactly one in the loading tree.
    const nextActionSkeletons = container.querySelectorAll(
      "[data-slot='skeleton'].rounded-full"
    )
    expect(nextActionSkeletons.length).toBe(1)

    // The next-action skeleton must live inside a hairline section
    // (the same `border-t border-border-hairline py-6 md:py-8`
    // wrapper the panel itself uses).
    const nextAction = nextActionSkeletons[0]
    const panelSection = nextAction.closest("section.border-border-hairline")
    expect(panelSection).not.toBeNull()

    // The hairline section must also carry the panel's `py-6 md:py-8`
    // wrapper (style parity, not just structural parity).
    expect(panelSection!.className).toMatch(/\bpy-6\b/)
    expect(panelSection!.className).toMatch(/\bmd:py-8\b/)

    // The panel section must contain more than just the next-action
    // skeleton — it must also include Panel-shaped header + body
    // skeletons so the layout doesn't collapse to a single dot.
    const panelSectionSkeletons = panelSection!.querySelectorAll(
      "[data-slot='skeleton']"
    )
    expect(panelSectionSkeletons.length).toBeGreaterThanOrEqual(3)
  })
})
