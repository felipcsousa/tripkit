"use client"

import { TripSummary } from "@/components/trips/trip-summary"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"

type TripsListProps = {
  initialTrips: TripSummaryView[]
}

export function TripsList({ initialTrips }: TripsListProps) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {initialTrips.map((trip) => (
          <TripSummary key={trip.id} trip={trip} variant="mobile-card" />
        ))}
      </div>
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        <div role="table" className="text-sm">
          <div
            role="row"
            className="grid grid-cols-[1.5fr_1fr_1fr_auto_auto_auto] items-center gap-3 border-b border-border-subtle px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            <div role="columnheader">Nome</div>
            <div role="columnheader">Destino</div>
            <div role="columnheader">Datas</div>
            <div role="columnheader">Status</div>
            <div role="columnheader" className="text-right">Vagas</div>
            <div role="columnheader" className="text-right">Valor</div>
          </div>
          {initialTrips.map((trip) => (
            <TripSummary key={trip.id} trip={trip} variant="list-row" />
          ))}
        </div>
      </div>
    </>
  )
}
