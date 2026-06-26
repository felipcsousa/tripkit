import { Plane } from "lucide-react"
import { Panel } from "@/components/ui/panel"
import { EmptyState } from "@/components/ui/empty-state"
import { TripSummary } from "@/components/trips/trip-summary"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

interface CustomerTripsPanelProps {
  model: CustomerDetail360ViewModel
}

function tripCounter(count: number): string {
  return `${count} ${count === 1 ? "viagem" : "viagens"}`
}

export function CustomerTripsPanel({ model }: CustomerTripsPanelProps) {
  const trips = model.trips
  return (
    <Panel title="Viagens" counter={tripCounter(trips.length)}>
      {trips.length === 0 ? (        <EmptyState
          icon={<Plane className="size-4" aria-hidden="true" />}
          title="Nenhuma viagem ainda."
          description="Quando o cliente se inscrever em uma viagem, aparece aqui."
        />
      ) : (
        <div className="space-y-3">
          {trips.map((trip) => (
            <TripSummary key={trip.id} trip={trip} variant="mobile-card" />
          ))}
        </div>
      )}
    </Panel>
  )
}
