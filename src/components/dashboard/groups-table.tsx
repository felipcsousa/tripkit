import { useMemo } from "react"
import { TripSummary } from "@/components/trips/trip-summary"
import { toTripSummaryViewsFromDashboardTrips } from "@/components/trips/trip-summary-adapters"
import type { DashboardTrip } from "@/domains/dashboard"

interface GroupsTableProps {
  trips: DashboardTrip[]
}

/**
 * Renders the agency's active trip groups via `TripSummary`. The page-level
 * `isFirstRunDashboard` check guarantees `trips` is non-empty when this
 * component is mounted.
 */
export function GroupsTable({ trips }: GroupsTableProps) {
  const views = useMemo(
    () => toTripSummaryViewsFromDashboardTrips(trips),
    [trips],
  )
  return (
    <ul>
      {views.map((trip) => (
        <li key={trip.id} className="border-b border-border-subtle last:border-b-0">
          <TripSummary trip={trip} variant="dashboard-row" />
        </li>
      ))}
    </ul>
  )
}
