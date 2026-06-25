import { describe, it, expect, vi, beforeEach } from "vitest"

const revalidatePathMock = vi.fn()

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}))
vi.mock("server-only", () => ({}))

import { invalidateSubmissionAffectedPaths } from "../cache-tags"

beforeEach(() => vi.clearAllMocks())

describe("invalidateSubmissionAffectedPaths", () => {
  it("revalidates the /clientes and /dashboard layouts", () => {
    invalidateSubmissionAffectedPaths({})
    expect(revalidatePathMock).toHaveBeenCalledWith("/clientes", "layout")
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard", "layout")
  })

  it("revalidates the trip layout only when tripId is provided", () => {
    invalidateSubmissionAffectedPaths({ tripId: "trip-1" })
    expect(revalidatePathMock).toHaveBeenCalledWith("/trips/trip-1", "layout")
  })

  it("skips the trip layout when tripId is null or undefined", () => {
    invalidateSubmissionAffectedPaths({ tripId: null })
    expect(revalidatePathMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/trips\//),
      expect.anything(),
    )
    invalidateSubmissionAffectedPaths({})
    expect(revalidatePathMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/trips\//),
      expect.anything(),
    )
  })
})
