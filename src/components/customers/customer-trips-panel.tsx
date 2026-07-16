import { Plane } from "lucide-react"
import { TripSummary } from "@/components/trips/trip-summary"
import { CustomerPanelHeader } from "./customer-panel-header"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

interface CustomerTripsPanelProps {
  model: CustomerDetail360ViewModel
}

function tripsCounter(count: number): string {
  return `${count} ${count === 1 ? "viagem" : "viagens"}`
}

export function CustomerTripsPanel({ model }: CustomerTripsPanelProps) {
  const trips = model.trips
  return (
    <section
      aria-label="Viagens de interesse"
      className="border-t border-border-hairline pt-6 md:pt-8"
    >
      <CustomerPanelHeader
        title="Viagens de interesse"
        counter={tripsCounter(trips.length)}
      />
      <div className="mt-5">
        {trips.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Plane className="size-4 shrink-0" aria-hidden="true" />
            Nenhuma viagem de interesse ainda. Quando o cliente demonstrar interesse em
            uma viagem, ela aparece aqui.
          </p>
        ) : (
          <div className="space-y-3">
            {trips.map((trip) => (
              <TripSummary key={trip.id} trip={trip} variant="mobile-card" />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
