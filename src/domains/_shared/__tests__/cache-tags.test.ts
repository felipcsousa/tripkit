import { describe, it, expect, vi, beforeEach } from "vitest"

const revalidatePathMock = vi.fn()
const revalidateTagMock = vi.fn()

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
}))
vi.mock("server-only", () => ({}))

import { invalidateCustomerAffectedPaths } from "../cache-tags"

beforeEach(() => vi.clearAllMocks())

describe("invalidateCustomerAffectedPaths", () => {
  it("revalidates the /travelers and /dashboard layouts", () => {
    invalidateCustomerAffectedPaths({})
    expect(revalidatePathMock).toHaveBeenCalledWith("/travelers", "layout")
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout")
  })

  it("revalidates the trip layout only when tripId is provided", () => {
    invalidateCustomerAffectedPaths({ tripId: "trip-1" })
    expect(revalidatePathMock).toHaveBeenCalledWith("/trips/trip-1", "layout")
  })

  it("skips the trip layout when tripId is null or undefined", () => {
    invalidateCustomerAffectedPaths({ tripId: null })
    expect(revalidatePathMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/trips\//),
      expect.anything(),
    )
    invalidateCustomerAffectedPaths({})
    expect(revalidatePathMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/trips\//),
      expect.anything(),
    )
  })
})