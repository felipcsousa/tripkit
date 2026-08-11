import * as React from "react"
import Link from "next/link"
import { ChevronRight, MapPin } from "lucide-react"
import { formatBRLFromCents, formatDate, formatDateRange } from "@/lib/format"
import {
  directoryMobileItemClassName,
  directoryTableRowClassName,
} from "@/components/ui/directory-table"
import { cn } from "@/lib/utils"
import { TRIPS_DIRECTORY_GRID } from "./trips-directory-columns"
import { TripStatusBadge } from "./trip-status-badge"
import type { TripSummaryView } from "./trip-summary-adapters"

type TripSummaryProps = {
  trip: TripSummaryView
  variant: "dashboard-row" | "list-row" | "mobile-card"
  /** Override the primary link target (defaults to `trip.href`). Mobile-card only. */
  href?: string
  /**
   * Replace the default trip-group status badge. Customer 360 uses this to
   * surface lead/submission status on the shared trip entity without forking
   * a parallel trip-summary component.
   */
  statusSlot?: React.ReactNode
  "data-testid"?: string
}

function Avatar({ name }: { name: string }) {
  return (
    <div
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-[13px] font-semibold text-foreground"
    >
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

function DashboardRow({ trip }: { trip: TripSummaryView }) {
  const spotsPercent =
    trip.filledSpots !== null && trip.totalSpots > 0
      ? Math.round((trip.filledSpots / trip.totalSpots) * 100)
      : null

  return (
    <Link
      href={trip.href}
      className="group/row -mx-2 grid grid-cols-[1fr_auto] items-center gap-3 rounded-md px-2 py-3.5 transition-colors hover:bg-row-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,.55fr)_minmax(0,.7fr)_minmax(0,.7fr)_auto] md:gap-6"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={trip.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{trip.name}</p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="size-3 stroke-[2]" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {formatDateRange(trip.departureDate, trip.returnDate)}
            </span>{" "}
            &middot;{" "}
            <span className="font-mono tabular-nums">{trip.totalSpots}</span> vagas
          </p>
        </div>
      </div>
      <div className="hidden md:flex md:items-center">
        <TripStatusBadge status={trip.status} />
      </div>
      <div className="hidden text-right md:block">
        <p
          data-testid="trip-summary-value"
          className="font-mono text-sm font-semibold tabular-nums text-foreground"
        >
          {trip.interestedCount ?? "—"}
        </p>
        <p className="text-[11px] text-muted-foreground">interessados</p>
      </div>
      <div className="hidden md:block">
        <p
          data-testid="trip-summary-value"
          className="font-mono text-sm font-semibold tabular-nums text-foreground"
        >
          {trip.filledSpots === null ? "—" : `${trip.filledSpots}/${trip.totalSpots}`}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {spotsPercent !== null ? (
            <>
              <span className="font-mono tabular-nums">{spotsPercent}%</span> ocupado
            </>
          ) : (
            "—"
          )}
        </p>
      </div>
      <div className="hidden text-right md:block">
        <p
          data-testid="trip-summary-value"
          className="font-mono text-sm font-semibold tabular-nums text-foreground"
        >
          {trip.revenueCents === null ? "—" : formatBRLFromCents(trip.revenueCents)}
        </p>
        <p className="text-[11px] text-muted-foreground">receita</p>
      </div>
      <ChevronRight className="hidden size-4 text-muted-foreground transition-transform group-hover/row:translate-x-0.5 md:block" aria-hidden="true" />
    </Link>
  )
}

function ListRow({ trip }: { trip: TripSummaryView }) {
  return (
    <div
      role="row"
      className={cn(directoryTableRowClassName, TRIPS_DIRECTORY_GRID)}
    >
      <div role="cell" className="flex items-center gap-3">
        <Avatar name={trip.name} />
        <Link
          href={trip.href}
          className="truncate text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {trip.name}
        </Link>
      </div>
      <div role="cell" className="truncate text-muted-foreground">
        {trip.destination}
      </div>
      <div role="cell" className="whitespace-nowrap text-muted-foreground">
        <span className="font-mono tabular-nums">
          {formatDate(trip.departureDate)}
        </span>{" "}
        →{" "}
        <span className="font-mono tabular-nums">
          {formatDate(trip.returnDate)}
        </span>
      </div>
      <div role="cell">
        <TripStatusBadge status={trip.status} />
      </div>
      <div role="cell" className="text-right">
        <span
          data-testid="trip-summary-value"
          className="font-mono tabular-nums"
        >
          {trip.totalSpots}
        </span>
      </div>
      <div role="cell" className="text-right text-muted-foreground">
        <span
          data-testid="trip-summary-value"
          className="font-mono tabular-nums text-right"
        >
          {trip.pricePerPersonCents !== undefined
            ? formatBRLFromCents(trip.pricePerPersonCents)
            : "—"}
        </span>
      </div>
    </div>
  )
}

function MobileCard({
  trip,
  href,
  statusSlot,
  "data-testid": dataTestId,
}: {
  trip: TripSummaryView
  href?: string
  statusSlot?: React.ReactNode
  "data-testid"?: string
}) {
  return (
    <Link
      href={href ?? trip.href}
      className={directoryMobileItemClassName}
      data-testid={dataTestId}
    >
      <Avatar name={trip.name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{trip.name}</span>
          {statusSlot !== undefined ? statusSlot : <TripStatusBadge status={trip.status} />}
        </div>
        <div className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3" aria-hidden="true" />
            {trip.destination}
          </span>
          <span>
            <span className="font-mono tabular-nums">
              {formatDate(trip.departureDate)}
            </span>
            {" → "}
            <span className="font-mono tabular-nums">
              {formatDate(trip.returnDate)}
            </span>
          </span>
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}

export function TripSummary({
  trip,
  variant,
  href,
  statusSlot,
  "data-testid": dataTestId,
}: TripSummaryProps) {
  if (variant === "dashboard-row") return <DashboardRow trip={trip} />
  if (variant === "list-row") return <ListRow trip={trip} />
  return (
    <MobileCard
      trip={trip}
      href={href}
      statusSlot={statusSlot}
      data-testid={dataTestId}
    />
  )
}
