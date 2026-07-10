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

  it("renders the back link (Voltar para Viagens) with mobile min-h-11", () => {
    const { container } = render(<NewTripLoading />)
    const backLink = container.querySelector('a[href="/trips"]')
    expect(backLink).not.toBeNull()
    expect(backLink!.textContent).toMatch(/voltar/i)
    expect(backLink!.className).toMatch(/\bmin-h-11\b/)
  })

  it("renders a PageHeader-shaped header block (R3 — PageHeader mirror)", () => {
    const { container } = render(<NewTripLoading />)
    const skeletons = getSkeletons(container)
    // PageHeader mirror: H1 chrome (h-7) + description (h-4 wider).
    // Widths match the live `Criar viagem` H1 (h-7 w-36) and
    // description (h-4 w-80).
    const titleSkeletons = skeletons.filter(
      (s) => /\bh-7\b/.test(s.className) && /\bw-36\b/.test(s.className)
    )
    expect(titleSkeletons.length).toBeGreaterThanOrEqual(1)
    const descriptionSkeletons = skeletons.filter(
      (s) => /\bh-4\b/.test(s.className) && /\bw-80\b/.test(s.className)
    )
    expect(descriptionSkeletons.length).toBeGreaterThanOrEqual(1)
  })

  it("renders 6 full-width h-11 form controls", () => {
    const { container } = render(<NewTripLoading />)
    // CreateTripForm has 6 fields (name, destination, departureDate,
    // returnDate, totalSpots, pricePerPerson). Each control is h-11 w-full.
    const skeletons = getSkeletons(container)
    const controlSkeletons = skeletons.filter(
      (s) =>
        /\bh-11\b/.test(s.className) &&
        /\bw-full\b/.test(s.className) &&
        /\brounded-lg\b/.test(s.className)
    )
    expect(controlSkeletons).toHaveLength(6)
  })

  it("renders two sm:grid-cols-2 field groups (Datas + Comercial)", () => {
    const { container } = render(<NewTripLoading />)
    const formSkeleton = container.querySelector('[data-testid="form-skeleton"]')
    expect(formSkeleton).not.toBeNull()
    // querySelectorAll with escaped Tailwind classes is unreliable in jsdom;
    // match via className token instead.
    const grids = Array.from(formSkeleton!.querySelectorAll("div")).filter((el) =>
      /\bsm:grid-cols-2\b/.test(el.className)
    )
    expect(grids).toHaveLength(2)
  })

  it("renders a single footer action skeleton (w-36 h-11), no flex-1 footers", () => {
    const { container } = render(<NewTripLoading />)
    const skeletons = getSkeletons(container)
    const footerButtons = skeletons.filter(
      (s) =>
        /\bh-11\b/.test(s.className) &&
        /\bw-36\b/.test(s.className) &&
        /\brounded-lg\b/.test(s.className)
    )
    expect(footerButtons).toHaveLength(1)

    const flex1Footers = skeletons.filter(
      (s) => /\bh-11\b/.test(s.className) && /\bflex-1\b/.test(s.className)
    )
    expect(flex1Footers).toHaveLength(0)
  })

  it("does not render any shadow-* utility (Flat-By-Default)", () => {
    const { container } = render(<NewTripLoading />)
    const withShadow = container.querySelectorAll("[class*='shadow-']")
    expect(withShadow).toHaveLength(0)
  })

  it("does not wrap the form in a rounded bordered card shell (R3 — flat product surface)", () => {
    const { container } = render(<NewTripLoading />)
    // The legacy loading wrapped the form fields in a single
    // `rounded-2xl border border-border bg-card p-5 md:p-6` shell.
    // design.md: hairline-not-cardwall — the loading skeleton must
    // mirror the live flat-form layout, not the rounded card.
    const cardShell = container.querySelector(".rounded-2xl.border.border-border.bg-card")
    expect(cardShell).toBeNull()
    // Tighter form container check: the form rows must NOT be wrapped
    // in any class chain that combines `rounded-*` + `border` + `bg-card`.
    const roundedCardwalls = container.querySelectorAll("[class*='rounded-'][class*='border'][class*='bg-card']")
    expect(roundedCardwalls).toHaveLength(0)
  })
})
