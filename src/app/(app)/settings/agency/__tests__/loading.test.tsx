// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import SettingsAgencyLoading from "../loading"

describe("SettingsAgencyLoading — mirrors SettingsAgencyPage without double padding", () => {
  afterEach(cleanup)

  function getSkeletons(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll("[data-slot='skeleton']"))
  }

  it("renders every Skeleton with data-skeleton='block'", () => {
    const { container } = render(<SettingsAgencyLoading />)
    const skeletons = getSkeletons(container)
    expect(skeletons.length).toBeGreaterThan(0)
    for (const skeleton of skeletons) {
      expect(skeleton.getAttribute("data-skeleton")).toBe("block")
    }
  })

  it("does not add double page padding to the route root wrapper", () => {
    const { container } = render(<SettingsAgencyLoading />)
    // The authenticated `app/(app)/layout.tsx` already wraps every
    // route child in `mx-auto max-w-[1280px] px-4 pb-6 pt-14
    // md:px-8 md:py-8`. The route-level `loading.tsx` MUST NOT add a
    // second `px-4` / `py-8` / `md:py-12` / `pb-24` wrapper around
    // its content or the page would render with ~2× the intended
    // horizontal padding and extra vertical whitespace.
    const root = container.firstElementChild as HTMLElement | null
    expect(root).not.toBeNull()
    expect(root!.className).not.toMatch(/\bpx-4\b/)
    expect(root!.className).not.toMatch(/\bpy-8\b/)
    expect(root!.className).not.toMatch(/\bmd:py-12\b/)
    expect(root!.className).not.toMatch(/\bpb-24\b/)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<SettingsAgencyLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })

  it("mirrors hairline form structure without Panel cards", () => {
    const { container } = render(<SettingsAgencyLoading />)
    const root = container.firstElementChild as HTMLElement
    // No max-w-5xl wrapper that would disagree with the live page
    expect(root.className).not.toMatch(/\bmax-w-5xl\b/)
    // Hairline section present between form blocks
    expect(container.querySelector(".border-border-hairline")).not.toBeNull()
  })
})
