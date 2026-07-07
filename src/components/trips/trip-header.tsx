"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ExternalLink, MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  closeTripGroupAction, publishTripGroupAction,
  reopenTripGroupAction, unpublishTripGroupAction,
} from "@/domains/trips/actions"
import { publicTripHref, type TripWithAgency } from "@/domains/trips"
import { TripStatusBadge } from "./trip-status-badge"
import { CopyLinkButton } from "./copy-link-button"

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

export function TripHeader({ trip }: { trip: TripWithAgency }) {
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
    <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:px-0">
      <Button
        variant="ghost"
        size="icon-lg"
        className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
        render={<Link href="/trips" />}
        aria-label="Voltar"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
      </Button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-base font-semibold">{trip.name}</h1>
          <TripStatusBadge status={trip.status} />
        </div>
        <p className="truncate text-xs text-muted-foreground">{trip.destination}</p>
      </div>

      {/* Drafts hit the public form's not-found branch, so hide the affordance
          and rely on the publish button instead. */}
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
          <ExternalLink className="size-3.5" aria-hidden="true" />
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
                <MoreHorizontal className="size-4" aria-hidden="true" />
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
  )
}