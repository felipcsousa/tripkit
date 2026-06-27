import { TripSummary } from "@/components/trips/trip-summary"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"

interface GroupsTableProps {
  trips: TripSummaryView[]
}

/**
 * Renders the agency's active trip groups via `TripSummary`. The page-level
 * `isFirstRunDashboard` check guarantees `trips` is non-empty when this
 * component is mounted.
 */
export function GroupsTable({ trips }: GroupsTableProps) {
  return (
    <ul>
      {trips.map((trip) => (
        <li key={trip.id} className="border-b border-border-subtle last:border-b-0">
          <TripSummary trip={trip} variant="dashboard-row" />
        </li>
      ))}
    </ul>
  )
}
