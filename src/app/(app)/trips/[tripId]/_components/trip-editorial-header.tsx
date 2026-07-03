"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  closeTripGroupAction, publishTripGroupAction,
  reopenTripGroupAction, unpublishTripGroupAction,
} from "@/domains/trips/actions"
import { publicTripHref, type TripWithAgency } from "@/domains/trips"
import { TripStatusBadge } from "@/components/trips/trip-status-badge"
import { CopyLinkButton } from "@/components/trips/copy-link-button"
import { formatDateRange, formatRelativeTime } from "@/lib/format"

type StatusAction = {
  label: string
  variant?: React.ComponentProps<typeof Button>["variant"]
  destructive?: boolean
  run: (tripId: string) => Promise<unknown>
}

const PRIMARY_ACTION: Partial<Record<TripWithAgency["status"], StatusAction>> = {
  draft: { label: "Publicar", run: publishTripGroupAction },
  closed: { label: "Reabrir captação", run: reopenTripGroupAction },
}

const DROPDOWN_ACTIONS: Partial<Record<TripWithAgency["status"], StatusAction[]>> = {
  capturing: [
    { label: "Fechar captação", run: closeTripGroupAction },
    {
      label: "Despublicar (voltar para rascunho)",
      run: unpublishTripGroupAction,
      destructive: true,
    },
  ],
}

export function TripEditorialHeader({ trip }: { trip: TripWithAgency }) {
  const router = useRouter()
  const publicHref = publicTripHref(trip)
  const isDraft = trip.status === "draft"
  const primary = PRIMARY_ACTION[trip.status]
  const dropdown = DROPDOWN_ACTIONS[trip.status] ?? []

  async function runAndRefresh(action: StatusAction) {
    await action.run(trip.id)
    router.refresh()
  }

  return (
    <header className="space-y-3">
      <Link
        href="/trips"
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Viagens
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl font-normal tracking-tight md:text-5xl">
              {trip.name}
            </h1>
            <TripStatusBadge status={trip.status} />
          </div>
          {trip.destination && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              {trip.destination}
              {trip.departure_date && trip.return_date && (
                <>
                  {" · "}
                  <span className="font-mono">
                    {formatDateRange(trip.departure_date, trip.return_date)}
                  </span>
                </>
              )}
              {" · "}
              <span className="font-mono">{trip.total_spots}</span> vagas
              {trip.created_at && (
                <> · criada {formatRelativeTime(trip.created_at)}</>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isDraft && (
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              render={
                <a
                  href={publicHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="view-as-traveller"
                />
              }
            >
              Ver formulário
            </Button>
          )}

          {!isDraft && <CopyLinkButton href={publicHref} className="min-h-11 md:min-h-9" />}

          {primary && (
            <Button
              size="sm"
              className="min-h-11 md:min-h-9"
              variant={primary.variant ?? "default"}
              onClick={() => runAndRefresh(primary)}
            >
              {primary.label}
            </Button>
          )}

          {dropdown.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Ações da viagem"
                render={
                  <Button variant="outline" size="icon-lg" className="min-h-11 md:min-h-9">
                    <MoreHorizontal className="size-4" />
                  </Button>
                }
              >
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {dropdown.map((action) => (
                  <DropdownMenuItem
                    key={action.label}
                    onClick={() => runAndRefresh(action)}
                    className={action.destructive ? "text-destructive" : undefined}
                  >
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  )
}
