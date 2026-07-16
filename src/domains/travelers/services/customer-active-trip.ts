/**
 * Customer 360 active-trip derivation — pure client-safe service.
 *
 * Owns the rule that promotes a customer to the `'em-viagem'`
 * status: among the customer's won submissions, pick the trip whose
 * `departure_date <= now <= return_date` covers today. Returns the
 * dates that `deriveCustomerStatus` consumes as `activeTrip`.
 *
 * The domain directory (Clientes) currently does not project trip
 * dates on aggregate rows, so the directory list keeps
 * `activeTrip: null`. Only the 360 fiche (which loads the
 * submission window) can resolve an active trip — and it does so
 * server-side in `loadCustomerFullDetail`.
 *
 * Pure: no `server-only`, no Supabase, no clock injection beyond the
 * explicit `now` argument. Tests drive `now` deterministically.
 */

export type ActiveTripWindow = {
  departureDate: string
  returnDate: string
}

type TripWindow = ActiveTripWindow

type SubmissionLike = {
  /** Submission status string (e.g. `'won'`, `'lost'`, `'new'`). */
  status: string
  /** Joined trip_group dates, when available. */
  trip_group: {
    departure_date: string | null | undefined
    return_date: string | null | undefined
  } | null
}

const COMPLETED_STATUSES = new Set(["won"])

function toIsoDayStart(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getTime()
}

function toIsoDayEnd(date: string): number {
  return new Date(`${date}T23:59:59.999Z`).getTime()
}

function isWithinRange(
  departure: string,
  returnDate: string,
  nowMs: number,
): boolean {
  if (!departure || !returnDate) return false
  const start = toIsoDayStart(departure)
  const end = toIsoDayEnd(returnDate)
  if (Number.isNaN(start) || Number.isNaN(end)) return false
  return start <= nowMs && nowMs <= end
}

/**
 * Pick the active trip for an `em-viagem` status, or `null` when no
 * won submission covers today.
 *
 * Policy:
 * - Only `status === 'won'` submissions count. A lead in `contacted`
 *   or `negotiating` has not yet earned an active trip.
 * - Among won submissions whose trip window covers `now`, pick the
 *   one that started most recently (`departure_date` DESC). If a
 *   customer is somehow on two trips the same day, the most recent
 *   trip wins — that's the trip they're most likely paying attention
 *   to. Future (not-yet-departed) and past (already-returned) trips
 *   are not eligible.
 * - Submissions whose joined `trip_group` row lacks
 *   `departure_date` / `return_date` (older schema, degraded row) are
 *   skipped silently — surfaces stay honest instead of fabricating a
 *   window.
 */
export function pickActiveTrip(
  submissions: ReadonlyArray<SubmissionLike>,
  now: Date,
): TripWindow | null {
  const nowMs = now.getTime()
  let best: TripWindow | null = null
  let bestStart = Number.NEGATIVE_INFINITY
  for (const s of submissions) {
    if (!COMPLETED_STATUSES.has(s.status)) continue
    const tg = s.trip_group
    if (!tg) continue
    if (!isWithinRange(tg.departure_date ?? "", tg.return_date ?? "", nowMs)) {
      continue
    }
    const start = toIsoDayStart(tg.departure_date ?? "")
    if (Number.isNaN(start)) continue
    if (start > bestStart) {
      bestStart = start
      best = {
        departureDate: tg.departure_date ?? "",
        returnDate: tg.return_date ?? "",
      }
    }
  }
  return best
}
