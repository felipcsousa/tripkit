"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, ExternalLink, Copy, Check, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  closeTripGroupAction, publishTripGroupAction,
  reopenTripGroupAction, unpublishTripGroupAction,
} from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { TripStatusBadge } from "./trip-status-badge"

type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }

export function TripHeader({ trip }: { trip: TripWithAgency }) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)
  const publicHref = `/f/${trip.agencies?.slug ?? trip.agency_id}/${trip.slug}`

  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}${publicHref}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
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
        <ArrowLeft className="size-4" />
      </Button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-base font-semibold">{trip.name}</h1>
          <TripStatusBadge status={trip.status} />
        </div>
        <p className="truncate text-xs text-muted-foreground">{trip.destination}</p>
      </div>

      {/* Workstream F, issue #21: the "Ver formulário" link is only
          useful once the trip is published. For drafts the URL would
          hit the not-found branch anyway, so we hide the affordance
          and rely on the "Publicar" / "Reabrir" buttons in the
          actions menu. */}
      {trip.status !== "draft" && (
        <Button
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex"
          render={
            <a
              href={publicHref}
              target="_blank"
              rel="noreferrer"
              data-testid="view-as-traveller"
            />
          }
        >
          <ExternalLink className="size-3.5" />
          Ver formulário
        </Button>
      )}

      {trip.status !== "draft" && (
        <Button variant="outline" size="sm" className="min-h-11 md:min-h-9" onClick={copy}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copiado" : "Copiar link"}
        </Button>
      )}

      {trip.status === "draft" && (
        <Button size="sm" className="min-h-11 md:min-h-9" onClick={async () => { await publishTripGroupAction(trip.id); router.refresh() }}>
          Publicar
        </Button>
      )}

      {trip.status === "capturing" && (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm">Fechar captação <ChevronDown className="size-3.5" /></Button>}>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={async () => { await closeTripGroupAction(trip.id); router.refresh() }}>
              Fechar captação
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={async () => { await unpublishTripGroupAction(trip.id); router.refresh() }}
              className="text-destructive"
            >
              Despublicar (voltar para rascunho)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {trip.status === "closed" && (
        <Button size="sm" className="min-h-11 md:min-h-9" onClick={async () => { await reopenTripGroupAction(trip.id); router.refresh() }}>
          Reabrir captação
        </Button>
      )}
    </div>
  )
}
