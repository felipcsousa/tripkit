// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import NewTripLoading from "../loading"

describe("NewTripLoading — mirrors NewTripPage + CreateTripForm", () => {
  afterEach(cleanup)

  function getSkeletons(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll("[data-slot='skeleton']"))
  }

  it("renders every Skeleton with data-skeleton='block'", () => {
    const { container } = render(<NewTripLoading />)
    const skeletons = getSkeletons(container)
    expect(skeletons.length).toBeGreaterThan(0)
    for (const skeleton of skeletons) {
      expect(skeleton.getAttribute("data-skeleton")).toBe("block")
    }
  })

  it("renders the back link (Voltar para Viagens)", () => {
    const { container } = render(<NewTripLoading />)
    const backLink = container.querySelector('a[href="/trips"]')
    expect(backLink).not.toBeNull()
    expect(backLink!.textContent).toMatch(/voltar/i)
  })

  it("renders a header block (H1 + description)", () => {
    const { container } = render(<NewTripLoading />)
    const skeletons = getSkeletons(container)
    // H1 skeleton (h-7 wider) + description (h-4 wider)
    const headerSkeletons = skeletons.filter((s) => /\bh-(4|7)\b/.test(s.className))
    expect(headerSkeletons.length).toBeGreaterThanOrEqual(2)
  })

  it("renders 6 field rows in the form container", () => {
    const { container } = render(<NewTripLoading />)
    // The CreateTripForm has 6 fields: name, destination, departureDate,
    // returnDate, totalSpots, pricePerPerson. Each row renders a label
    // skeleton (h-4) + control skeleton (h-10). Count the rows via the
    // h-10 skeletons (one per form control).
    const skeletons = getSkeletons(container)
    const controlSkeletons = skeletons.filter((s) => /\bh-10\b/.test(s.className))
    expect(controlSkeletons).toHaveLength(6)
  })

  it("renders 2 footer buttons (Cancelar + Criar viagem)", () => {
    const { container } = render(<NewTripLoading />)
    // The form footer renders two equal-width action skeletons with
    // `flex-1` class to mirror the row layout.
    const skeletons = getSkeletons(container)
    const footerButtons = skeletons.filter(
      (s) => /\bh-11\b/.test(s.className) && /\bflex-1\b/.test(s.className)
    )
    expect(footerButtons).toHaveLength(2)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<NewTripLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })
})
