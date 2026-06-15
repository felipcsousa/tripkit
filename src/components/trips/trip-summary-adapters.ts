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
  status: TripGroupStatus
  totalSpots: number
  filledSpots: number
  interestedCount: number
  revenueCents: number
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
    filledSpots: 0,
    interestedCount: 0,
    revenueCents: 0,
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
