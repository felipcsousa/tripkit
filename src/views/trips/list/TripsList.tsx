"use client"

import Link from "next/link"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TripCard } from "@/components/trips/trip-card"
import { TripStatusBadge } from "@/components/trips/trip-status-badge"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
}

function brl(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100)
}

export function TripsList({ initialTrips }: { initialTrips: TripGroupRow[] }) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {initialTrips.map((trip) => <TripCard key={trip.id} trip={trip} />)}
      </div>
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead>Datas</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Vagas</TableHead>
              <TableHead className="text-right">Valor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {initialTrips.map((trip) => (
              <TableRow key={trip.id}>
                <TableCell>
                  <Link href={`/trips/${trip.id}`} className="font-medium hover:underline">
                    {trip.name}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">{trip.destination}</TableCell>
                <TableCell className="text-muted-foreground">{fmt(trip.departure_date)} – {fmt(trip.return_date)}</TableCell>
                <TableCell><TripStatusBadge status={trip.status} /></TableCell>
                <TableCell className="text-right tabular-nums">{trip.total_spots}</TableCell>
                <TableCell className="text-right tabular-nums">{brl(trip.price_per_person_cents)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
