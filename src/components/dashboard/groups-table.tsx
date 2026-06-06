import Link from "next/link"
import { ChevronRight, MapPin } from "lucide-react"
import { formatDateRange, formatCurrency } from "@/lib/format"
import { cn } from "@/lib/utils"
import { type TripGroupStatus } from "@/domains/trips"
import type { DashboardTrip } from "@/domains/trips/services/dashboard"

const statusConfig: Record<TripGroupStatus, { label: string; dot: string; pill: string }> = {
  capturing: { label: "Captando interesse", dot: "bg-success", pill: "text-success" },
  negotiating: { label: "Em negociação", dot: "bg-warning", pill: "text-warning" },
  attention: { label: "Atenção necessária", dot: "bg-destructive", pill: "text-destructive" },
  confirmed: { label: "Confirmada", dot: "bg-success", pill: "text-success" },
  draft: { label: "Rascunho", dot: "bg-muted-foreground/50", pill: "text-muted-foreground" },
  closed: { label: "Encerrada", dot: "bg-muted-foreground/50", pill: "text-muted-foreground" },
}

interface GroupsTableProps {
  trips: DashboardTrip[]
}

/**
 * Renders the agency's active trip groups from REAL data (regression
 * fix for dogfood bug #3/#4 — the previous implementation imported
 * hardcoded mock data and linked to /grupos/${id} which 404'd).
 *
 * The route the link points to is /trips/${id} (where the trip detail
 * page actually lives). If a trip has no interested count yet, the
 * row shows 0 instead of fabricating a number.
 */
export function GroupsTable({ trips }: GroupsTableProps) {
  if (trips.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Você ainda não tem viagens.{" "}
          <Link href="/trips/new" className="font-medium text-foreground underline-offset-2 hover:underline">
            Criar primeira viagem
          </Link>
        </p>
      </div>
    )
  }

  return (
    <ul>
      {trips.map((trip) => {
        const config = statusConfig[trip.status]
        const spotsPercent = trip.totalSpots > 0
          ? Math.round((trip.filledSpots / trip.totalSpots) * 100)
          : 0
        return (
          <li key={trip.id} className="border-b border-border-subtle last:border-b-0">
            <Link
              href={`/trips/${trip.id}`}
              className="group/row -mx-2 grid grid-cols-[1fr_auto] items-center gap-3 rounded-md px-2 py-3.5 transition-colors hover:bg-row-hover md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,.55fr)_minmax(0,.7fr)_minmax(0,.7fr)_auto] md:gap-6"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-[13px] font-semibold text-foreground">
                  {trip.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{trip.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <MapPin className="size-3 stroke-[2]" />
                    {formatDateRange(trip.departureDate, trip.returnDate)} &middot; {trip.totalSpots} vagas
                  </p>
                </div>
              </div>
              <div className="hidden md:flex md:items-center">
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", config.pill)}>
                  <span className={cn("size-1.5 rounded-full", config.dot)} />
                  {config.label}
                </span>
              </div>
              <div className="hidden text-right md:block">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {trip.interestedCount}
                </p>
                <p className="text-[11px] text-muted-foreground">interessados</p>
              </div>
              <div className="hidden md:block">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {trip.filledSpots}/{trip.totalSpots}
                </p>
                <p className="text-[11px] text-muted-foreground">{spotsPercent}% ocupado</p>
              </div>
              <div className="hidden text-right md:block">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(trip.revenue)}
                </p>
                <p className="text-[11px] text-muted-foreground">receita</p>
              </div>
              <ChevronRight className="hidden size-4 text-muted-foreground transition-transform group-hover/row:translate-x-0.5 md:block" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
