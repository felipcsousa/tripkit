import { describe, it, expect } from "vitest"
import { mergeActivity, findStatusSince } from "../activity-feed"
import type { LeadNoteRow } from "@/domains/leads/repositories/lead-notes"
import type { StatusHistoryRow } from "@/domains/leads/repositories/status-history"

const note = (over: Partial<LeadNoteRow> = {}): LeadNoteRow => ({
  id: "n-1",
  submission_id: "s-1",
  author_user_id: "u-1",
  body: "hello",
  created_at: "2026-07-07T10:00:00Z",
  updated_at: "2026-07-07T10:00:00Z",
  ...over,
})

const transition = (over: Partial<StatusHistoryRow> = {}): StatusHistoryRow => ({
  id: "h-1",
  submission_id: "s-1",
  from_status: "new",
  to_status: "contacted",
  changed_by_user_id: "u-1",
  changed_at: "2026-07-07T11:00:00Z",
  metadata: null,
  ...over,
})

describe("mergeActivity", () => {
  it("returns empty when both inputs are empty", () => {
    const { entries } = mergeActivity([], [], () => null)
    expect(entries).toEqual([])
  })

  it("returns only notes when history is empty", () => {
    const { entries } = mergeActivity([note()], [], () => "Felipe")
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ kind: "note", body: "hello", authorName: "Felipe" })
  })

  it("returns only transitions when notes is empty", () => {
    const { entries } = mergeActivity([], [transition()], () => null)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ kind: "transition", toStatus: "contacted" })
  })

  it("merges and sorts DESC by date", () => {
    const { entries } = mergeActivity(
      [note({ created_at: "2026-07-07T09:00:00Z" })],
      [transition({ changed_at: "2026-07-07T11:00:00Z" })],
      () => null,
    )
    expect(entries[0]).toMatchObject({ kind: "transition" })
    expect(entries[1]).toMatchObject({ kind: "note" })
  })

  it("resolves note author name via lookup", () => {
    const { entries } = mergeActivity([note({ author_user_id: "u-9" })], [], (id) =>
      id === "u-9" ? "Maria" : null,
    )
    expect(entries[0]).toMatchObject({ authorName: "Maria" })
  })

  it("returns null authorName when author is null", () => {
    const { entries } = mergeActivity([note({ author_user_id: null })], [], () => "x")
    expect(entries[0]).toMatchObject({ authorName: null })
  })

  it("returns null authorName when lookup returns null for a present author id", () => {
    const { entries } = mergeActivity([note({ author_user_id: "u-9" })], [], () => null)
    expect(entries[0]).toMatchObject({ authorName: null })
  })

  it("resolves transition actor name via lookup", () => {
    const { entries } = mergeActivity(
      [],
      [transition({ changed_by_user_id: "u-9" })],
      (id) => (id === "u-9" ? "Maria" : null),
    )
    expect(entries[0]).toMatchObject({ kind: "transition", changedByName: "Maria" })
  })

  it("returns null changedByName when lookup misses or actor is null", () => {
    const { entries } = mergeActivity(
      [],
      [transition({ changed_by_user_id: "u-9" })],
      () => null,
    )
    expect(entries[0]).toMatchObject({ kind: "transition", changedByName: null })
  })

  it("places note before transition on a date tie (stable ordering)", () => {
    const ts = "2026-07-07T10:00:00Z"
    const { entries } = mergeActivity(
      [note({ created_at: ts })],
      [transition({ changed_at: ts })],
      () => null,
    )
    expect(entries[0]).toMatchObject({ kind: "note" })
    expect(entries[1]).toMatchObject({ kind: "transition" })
  })

  it("falls back gracefully when the DB carries an unknown to_status (defensive narrowing)", () => {
    const { entries, warnings } = mergeActivity(
      [],
      [transition({ to_status: "weird_legacy_value" })],
      () => null,
    )
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ kind: "transition", toStatus: "new" })
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain("weird_legacy_value")
  })

  it("maps an unknown from_status to null without crashing", () => {
    const { entries } = mergeActivity(
      [],
      [transition({ from_status: "archived_unknown" })],
      () => null,
    )
    expect(entries[0]).toMatchObject({ kind: "transition", fromStatus: null })
  })
})

describe("findStatusSince", () => {
  it("returns the changed_at of the most recent transition to the given status", () => {
    const history: StatusHistoryRow[] = [
      { id: "h1", submission_id: "s1", from_status: "new", to_status: "contacted", changed_at: "2026-07-01T10:00:00Z", changed_by_user_id: null, metadata: null },
      { id: "h2", submission_id: "s1", from_status: "contacted", to_status: "negotiating", changed_at: "2026-07-02T10:00:00Z", changed_by_user_id: null, metadata: null },
      { id: "h3", submission_id: "s1", from_status: "negotiating", to_status: "won", changed_at: "2026-07-03T10:00:00Z", changed_by_user_id: null, metadata: null },
    ]
    expect(findStatusSince(history, "won", null)).toBe("2026-07-03T10:00:00Z")
    expect(findStatusSince(history, "contacted", null)).toBe("2026-07-01T10:00:00Z")
  })

  it("returns fallback when status not found in history", () => {
    expect(findStatusSince([], "new", "2026-01-01T00:00:00Z")).toBe("2026-01-01T00:00:00Z")
  })

  it("returns null when status not found and no fallback", () => {
    expect(findStatusSince([], "new", null)).toBeNull()
  })
})
