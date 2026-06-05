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
      <Link
        href="/trips"
        className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Voltar"
      >
        <ArrowLeft className="size-4" />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-base font-semibold">{trip.name}</h1>
          <TripStatusBadge status={trip.status} />
        </div>
        <p className="truncate text-xs text-muted-foreground">{trip.destination}</p>
      </div>

      <a
        href={publicHref}
        target="_blank"
        rel="noreferrer"
        className="hidden h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-muted sm:inline-flex"
      >
        <ExternalLink className="size-3.5" />
        Ver formulário
      </a>

      {trip.status !== "draft" && (
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copiado" : "Copiar link"}
        </Button>
      )}

      {trip.status === "draft" && (
        <Button size="sm" onClick={async () => { await publishTripGroupAction(trip.id); router.refresh() }}>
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
        <Button size="sm" onClick={async () => { await reopenTripGroupAction(trip.id); router.refresh() }}>
          Reabrir captação
        </Button>
      )}
    </div>
  )
}
