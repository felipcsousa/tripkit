import { describe, it, expect } from "vitest"
import { findClosedValueFromHistory } from "../activity-feed"
import type { StatusHistoryRow } from "@/domains/leads/repositories/status-history"

const transition = (over: Partial<StatusHistoryRow> = {}): StatusHistoryRow => ({
  id: "h-1",
  submission_id: "s-1",
  from_status: "new",
  to_status: "contacted",
  changed_by_user_id: null,
  changed_at: "2026-07-07T11:00:00Z",
  metadata: null,
  ...over,
})

describe("findClosedValueFromHistory", () => {
  it("returns the closed_value_cents from the most recent transition to 'won' (DESC history, index 0 = newest)", () => {
    // Repository contract: `selectStatusHistory` orders by
    // `changed_at DESC`, so the newest transition is at index 0.
    const history: StatusHistoryRow[] = [
      transition({
        id: "h3",
        to_status: "won",
        changed_at: "2026-07-03T10:00:00Z",
        metadata: { closed_value_cents: 480_000 },
      }),
      transition({
        id: "h2",
        to_status: "negotiating",
        changed_at: "2026-07-02T10:00:00Z",
        metadata: null,
      }),
      transition({
        id: "h1",
        to_status: "contacted",
        changed_at: "2026-07-01T10:00:00Z",
        metadata: null,
      }),
    ]
    expect(findClosedValueFromHistory(history)).toBe(480_000)
  })

  it("prefers the LATEST transition to 'won' when more than one exists (DESC history)", () => {
    const history: StatusHistoryRow[] = [
      transition({
        id: "h3",
        to_status: "won",
        changed_at: "2026-07-05T10:00:00Z",
        metadata: { closed_value_cents: 250_000 },
      }),
      transition({
        id: "h2",
        from_status: "won",
        to_status: "negotiating",
        changed_at: "2026-07-04T10:00:00Z",
        metadata: null,
      }),
      transition({
        id: "h1",
        to_status: "won",
        changed_at: "2026-07-03T10:00:00Z",
        metadata: { closed_value_cents: 100_000 },
      }),
    ]
    expect(findClosedValueFromHistory(history)).toBe(250_000)
  })

  it("returns null when no 'won' transition exists", () => {
    const history: StatusHistoryRow[] = [
      transition({ to_status: "contacted", metadata: null }),
      transition({
        to_status: "negotiating",
        changed_at: "2026-07-02T10:00:00Z",
        metadata: { quoted_value_cents: 100_000 },
      }),
    ]
    expect(findClosedValueFromHistory(history)).toBeNull()
  })

  it("returns null when history is empty", () => {
    expect(findClosedValueFromHistory([])).toBeNull()
  })

  it("returns null when the most recent 'won' row has metadata without closed_value_cents", () => {
    const history: StatusHistoryRow[] = [
      transition({
        to_status: "won",
        metadata: { some_other_key: "x" },
      }),
    ]
    expect(findClosedValueFromHistory(history)).toBeNull()
  })

  it("returns null when closed_value_cents is not a positive finite number", () => {
    const cases = [
      { closed_value_cents: 0 },
      { closed_value_cents: -1 },
      { closed_value_cents: "not a number" },
      { closed_value_cents: null },
      { closed_value_cents: NaN },
    ]
    for (const metadata of cases) {
      const history: StatusHistoryRow[] = [
        transition({ to_status: "won", metadata }),
      ]
      expect(findClosedValueFromHistory(history)).toBeNull()
    }
  })

  it("ignores non-won transitions that happen to carry a closed_value_cents-shaped key", () => {
    // Defensive: a future schema migration might surface
    // `closed_value_cents` on other transitions. We only honor the key
    // when paired with `to_status === 'won'` so the helper stays
    // semantically tied to "the lead was actually won with this value".
    const history: StatusHistoryRow[] = [
      transition({
        to_status: "negotiating",
        metadata: { closed_value_cents: 999_999 },
      }),
    ]
    expect(findClosedValueFromHistory(history)).toBeNull()
  })
})