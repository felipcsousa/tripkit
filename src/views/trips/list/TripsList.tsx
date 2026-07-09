"use client"

import { TripSummary } from "@/components/trips/trip-summary"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"
import {
  DirectoryMobileStack,
  DirectoryTable,
  DirectoryTableHeader,
} from "@/components/ui/directory-table"
import {
  TRIPS_DIRECTORY_COLUMNS,
  TRIPS_DIRECTORY_GRID,
} from "./trips-directory-columns"

type TripsListProps = {
  initialTrips: TripSummaryView[]
}

export function TripsList({ initialTrips }: TripsListProps) {
  return (
    <>
      <DirectoryMobileStack>
        {initialTrips.map((trip) => (
          <TripSummary key={trip.id} trip={trip} variant="mobile-card" />
        ))}
      </DirectoryMobileStack>
      <div className="hidden md:block">
        <DirectoryTable aria-label="Lista de viagens">
          <DirectoryTableHeader
            columns={TRIPS_DIRECTORY_COLUMNS}
            gridClassName={TRIPS_DIRECTORY_GRID}
          />
          {initialTrips.map((trip) => (
            <TripSummary key={trip.id} trip={trip} variant="list-row" />
          ))}
        </DirectoryTable>
      </div>
    </>
  )
}
