import { describe, it, expect } from "vitest"
import { pickActiveTrip } from "../customer-active-trip"

const NOW = new Date("2026-06-25T12:00:00.000Z")

function makeSub(args: {
  id?: string
  status: string
  departure_date?: string | null
  return_date?: string | null
}): {
  status: string
  trip_group: { departure_date: string | null; return_date: string | null } | null
} {
  if (args.departure_date === undefined && args.return_date === undefined) {
    return { status: args.status, trip_group: null }
  }
  return {
    status: args.status,
    trip_group: {
      departure_date: args.departure_date ?? null,
      return_date: args.return_date ?? null,
    },
  }
}

describe("pickActiveTrip", () => {
  it("returns null when no submissions exist", () => {
    expect(pickActiveTrip([], NOW)).toBeNull()
  })

  it("returns null when every submission is non-terminal (new/contacted/negotiating)", () => {
    // Only won submissions earn an active-trip window. A customer
    // still in 'negotiating' is not on the trip yet.
    expect(
      pickActiveTrip(
        [
          makeSub({ status: "new", departure_date: "2026-06-20", return_date: "2026-06-30" }),
          makeSub({ status: "contacted", departure_date: "2026-06-20", return_date: "2026-06-30" }),
          makeSub({ status: "negotiating", departure_date: "2026-06-20", return_date: "2026-06-30" }),
        ],
        NOW,
      ),
    ).toBeNull()
  })

  it("returns null when a won submission's trip window does not cover today", () => {
    expect(
      pickActiveTrip(
        [
          makeSub({ status: "won", departure_date: "2026-05-01", return_date: "2026-05-10" }),
          makeSub({ status: "won", departure_date: "2026-08-01", return_date: "2026-08-15" }),
        ],
        NOW,
      ),
    ).toBeNull()
  })

  it("returns the active window when a won submission covers today", () => {
    expect(
      pickActiveTrip(
        [
          makeSub({ status: "won", departure_date: "2026-06-20", return_date: "2026-06-30" }),
        ],
        NOW,
      ),
    ).toEqual({ departureDate: "2026-06-20", returnDate: "2026-06-30" })
  })

  it("honors both inclusive boundaries (departure day and return day both qualify)", () => {
    // The trip-window boundary math is inclusive on both ends:
    // - First day at 00:00 UTC counts (today === departure_date).
    // - Last day at 23:59:59 UTC counts (today === return_date).
    const day0 = new Date("2026-06-20T00:00:00.000Z")
    const dayLast = new Date("2026-06-30T23:59:59.999Z")
    expect(
      pickActiveTrip(
        [makeSub({ status: "won", departure_date: "2026-06-20", return_date: "2026-06-30" })],
        day0,
      ),
    ).toEqual({ departureDate: "2026-06-20", returnDate: "2026-06-30" })
    expect(
      pickActiveTrip(
        [makeSub({ status: "won", departure_date: "2026-06-20", return_date: "2026-06-30" })],
        dayLast,
      ),
    ).toEqual({ departureDate: "2026-06-20", returnDate: "2026-06-30" })
  })

  it("returns null at exactly one second past the return window (off-by-one boundary)", () => {
    // 23:59:59 included; 24:00:00 excluded. The next millisecond after
    // the inclusive end must not match.
    const after = new Date("2026-06-30T23:59:59.999Z")
    after.setTime(after.getTime() + 1)
    expect(
      pickActiveTrip(
        [makeSub({ status: "won", departure_date: "2026-06-20", return_date: "2026-06-30" })],
        after,
      ),
    ).toBeNull()
  })

  it("picks the most-recently-departed won submission when two trips cover today", () => {
    // Both windows cover today; pick the one with the latest
    // departure_date so the prompt reflects the trip they're
    // most likely paying attention to.
    expect(
      pickActiveTrip(
        [
          makeSub({ status: "won", departure_date: "2026-06-01", return_date: "2026-06-30" }),
          makeSub({ status: "won", departure_date: "2026-06-20", return_date: "2026-06-25" }),
        ],
        NOW,
      ),
    ).toEqual({ departureDate: "2026-06-20", returnDate: "2026-06-25" })
  })

  it("ignores won submissions whose trip_group carries no dates (defensive parse)", () => {
    // Older schema / degraded rows may surface a won submission whose
    // joined trip_group lacks the date columns. The picker must skip
    // them silently rather than fabricate a window.
    expect(
      pickActiveTrip(
        [
          makeSub({ status: "won" }), // trip_group: null
          makeSub({ status: "won", departure_date: "", return_date: "" }),
        ],
        NOW,
      ),
    ).toBeNull()
  })

  it("mixed status set: only won matters", () => {
    // Won submission with covering trip wins; other statuses ignored.
    expect(
      pickActiveTrip(
        [
          makeSub({ status: "new", departure_date: "2026-06-20", return_date: "2026-06-30" }),
          makeSub({ status: "lost", departure_date: "2026-06-20", return_date: "2026-06-30" }),
          makeSub({ status: "won", departure_date: "2026-06-22", return_date: "2026-06-28" }),
        ],
        NOW,
      ),
    ).toEqual({ departureDate: "2026-06-22", returnDate: "2026-06-28" })
  })
})
