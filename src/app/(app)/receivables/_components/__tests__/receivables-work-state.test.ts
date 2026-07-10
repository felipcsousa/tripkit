// @vitest-environment node
import { describe, it, expect } from "vitest"
import { hasReceivablesWork } from "../receivables-work-state"

describe("hasReceivablesWork", () => {
  it("false when empty collection and no panel (paid-only is not work for E1)", () => {
    // Callers omit paid counts entirely — paid-only must not become hasWork.
    expect(
      hasReceivablesWork({
        collectionCount: 0,
        pendingWonCount: 0,
      }),
    ).toBe(false)
  })

  it("true when won-without-plan panel has leads", () => {
    expect(
      hasReceivablesWork({
        collectionCount: 0,
        pendingWonCount: 2,
      }),
    ).toBe(true)
  })

  it("true when collection has rows", () => {
    expect(
      hasReceivablesWork({
        collectionCount: 3,
        pendingWonCount: 0,
      }),
    ).toBe(true)
  })

  it("true when both collection and panel exist", () => {
    expect(
      hasReceivablesWork({
        collectionCount: 1,
        pendingWonCount: 1,
      }),
    ).toBe(true)
  })
})
