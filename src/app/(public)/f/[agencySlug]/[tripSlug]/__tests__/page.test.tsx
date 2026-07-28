// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { PublicTripGroup } from "@/domains/trips"

const mocks = vi.hoisted(() => ({
  getPublicFormBundle: vi.fn(),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/trips/services/public-form", () => ({
  getPublicFormBundle: (...args: unknown[]) => mocks.getPublicFormBundle(...args),
}))

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND")
  },
}))

import PublicFormPage from "../page"

const TRIP_ID = "00000000-0000-4000-8000-000000000001"
const AGENCY_SLUG = "agencia-trips"
const TRIP_SLUG = "paris-spring-2026"

function mkBundle(overrides: Partial<PublicTripGroup> = {}): {
  trip: PublicTripGroup
  fields: never[]
} {
  return {
    trip: {
      id: TRIP_ID,
      slug: TRIP_SLUG,
      name: "Paris Spring",
      destination: "Paris, FR",
      departure_date: "2026-04-01",
      return_date: "2026-04-10",
      status: "capturing",
      cover_image_url: null,
      public_description: null,
      interest_deadline: null,
      agencies: { slug: AGENCY_SLUG, name: "Agence", public_branding: null },
      ...overrides,
    },
    fields: [],
  }
}

beforeEach(() => {
  mocks.getPublicFormBundle.mockReset()
})

describe("PublicFormPage — cover_image_url safety", () => {
  it("renders the cover when the URL is https", async () => {
    mocks.getPublicFormBundle.mockResolvedValue(
      mkBundle({ cover_image_url: "https://cdn.example.com/cover.jpg" })
    )

    const html = await renderToStaticMarkup(
      await PublicFormPage({
        params: Promise.resolve({ agencySlug: AGENCY_SLUG, tripSlug: TRIP_SLUG }),
      })
    )

    expect(html).toContain("https://cdn.example.com/cover.jpg")
    expect(html).toMatch(/background-image/i)
  })

  it("renders the cover when the URL is http (legacy storage buckets)", async () => {
    mocks.getPublicFormBundle.mockResolvedValue(
      mkBundle({ cover_image_url: "http://legacy.example.com/cover.jpg" })
    )

    const html = await renderToStaticMarkup(
      await PublicFormPage({
        params: Promise.resolve({ agencySlug: AGENCY_SLUG, tripSlug: TRIP_SLUG }),
      })
    )

    expect(html).toContain("http://legacy.example.com/cover.jpg")
  })

  it("drops javascript: URLs (CSS injection guard)", async () => {
    mocks.getPublicFormBundle.mockResolvedValue(
      mkBundle({
        cover_image_url:
          "javascript:alert(document.cookie)",
      })
    )

    const html = await renderToStaticMarkup(
      await PublicFormPage({
        params: Promise.resolve({ agencySlug: AGENCY_SLUG, tripSlug: TRIP_SLUG }),
      })
    )

    expect(html).not.toContain("javascript:")
    expect(html).not.toMatch(/background-image/i)
  })

  it("drops data: URLs (defense in depth)", async () => {
    mocks.getPublicFormBundle.mockResolvedValue(
      mkBundle({
        cover_image_url:
          "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==",
      })
    )

    const html = await renderToStaticMarkup(
      await PublicFormPage({
        params: Promise.resolve({ agencySlug: AGENCY_SLUG, tripSlug: TRIP_SLUG }),
      })
    )

    expect(html).not.toMatch(/background-image/i)
  })

  it("drops relative paths", async () => {
    mocks.getPublicFormBundle.mockResolvedValue(
      mkBundle({ cover_image_url: "/images/cover.jpg" })
    )

    const html = await renderToStaticMarkup(
      await PublicFormPage({
        params: Promise.resolve({ agencySlug: AGENCY_SLUG, tripSlug: TRIP_SLUG }),
      })
    )

    expect(html).not.toMatch(/background-image/i)
  })

  it("falls back to the placeholder when cover_image_url is null", async () => {
    mocks.getPublicFormBundle.mockResolvedValue(mkBundle({ cover_image_url: null }))

    const html = await renderToStaticMarkup(
      await PublicFormPage({
        params: Promise.resolve({ agencySlug: AGENCY_SLUG, tripSlug: TRIP_SLUG }),
      })
    )

    expect(html).not.toMatch(/background-image/i)
  })
})