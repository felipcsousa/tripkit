import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { TripSummary } from "@/components/trips/trip-summary"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"

interface GroupsTableProps {
  trips: TripSummaryView[]
}

/**
 * Renders the agency's active trip groups via `TripSummary`. When the
 * agency has no trips yet, renders an `EmptyState` with an outline
 * `Criar primeira viagem` CTA. The page header keeps the primary action;
 * the empty state uses an outline variant to differentiate.
 */
export function GroupsTable({ trips }: GroupsTableProps) {
  if (trips.length === 0) {
    return (
      <EmptyState
        icon={<Plus className="size-4" />}
        title="Você ainda não tem viagens"
        description="Comece criando uma viagem para captar viajantes."
        action={
          <Button variant="outline" render={<Link href="/trips/new" />}>
            <Plus />
            Criar primeira viagem
          </Button>
        }
      />
    )
  }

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
