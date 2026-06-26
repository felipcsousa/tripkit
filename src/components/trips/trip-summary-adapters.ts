import type { TripGroupStatus } from "@/domains/trips"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import type { DashboardTrip } from "@/domains/trips/services/dashboard"

export type TripSummaryView = {
  id: string
  href: string
  name: string
  destination: string
  departureDate: string
  returnDate: string
  // Nullable: callers without a joined trip_group row (e.g. CustomerDetail
  // adapter, which only has a partial projection from trip_submissions)
  // surface null and the badge renders "—" instead of a hardcoded value.
  status: TripGroupStatus | null
  totalSpots: number
  // Nullable: callers without the per-trip rollup pass null and the
  // component hides the capacity/revenue indicator instead of showing
  // fabricated "0/X vagas" or "R$ 0".
  filledSpots: number | null
  interestedCount: number | null
  revenueCents: number | null
  pricePerPersonCents?: number
}

export function toTripSummaryViewFromTripGroupRow(row: TripGroupRow): TripSummaryView {
  return {
    id: row.id,
    href: `/trips/${row.id}`,
    name: row.name,
    destination: row.destination,
    departureDate: row.departure_date,
    returnDate: row.return_date,
    status: row.status,
    totalSpots: row.total_spots,
    filledSpots: null,
    interestedCount: null,
    revenueCents: null,
    pricePerPersonCents: row.price_per_person_cents,
  }
}

export function toTripSummaryViewFromDashboardTrip(row: DashboardTrip): TripSummaryView {
  return {
    id: row.id,
    href: `/trips/${row.id}`,
    name: row.name,
    destination: "",
    departureDate: row.departureDate,
    returnDate: row.returnDate,
    status: row.status,
    totalSpots: row.totalSpots,
    filledSpots: row.filledSpots,
    interestedCount: row.interestedCount,
    revenueCents: Math.round(row.revenue * 100),
    pricePerPersonCents: undefined,
  }
}

export function toTripSummaryViewsFromTripGroupRows(rows: TripGroupRow[]): TripSummaryView[] {
  return rows.map(toTripSummaryViewFromTripGroupRow)
}

export function toTripSummaryViewsFromDashboardTrips(rows: DashboardTrip[]): TripSummaryView[] {
  return rows.map(toTripSummaryViewFromDashboardTrip)
}
