import Link from "next/link"
import { ChevronRight, MapPin, CalendarDays } from "lucide-react"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { TripStatusBadge } from "./trip-status-badge"

function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export function TripCard({ trip }: { trip: TripGroupRow }) {
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/50"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-sm font-semibold">{trip.name}</h3>
          <TripStatusBadge status={trip.status} />
        </div>
        <div className="mt-1 flex flex-col gap-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3" />
            {trip.destination}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-3" />
            {formatDate(trip.departure_date)} → {formatDate(trip.return_date)}
          </span>
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
