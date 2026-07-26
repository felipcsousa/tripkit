import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layouts/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { toTripSummaryViewsFromTripGroupRows } from "@/components/trips/trip-summary-adapters"
import { TripsList } from "@/views/trips/list/TripsList"
import { logoutWithReason } from "@/domains/_shared/actions"

export default async function TripsPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    // The action calls `signOut()` then `redirect()` internally. The
    // redirect throws NEXT_REDIRECT, so the `return null` below is
    // unreachable — but TypeScript needs a return path on the function.
    await logoutWithReason("no_agency")
    return null
  }
  const trips = await listTripGroups(agencyId)
  const tripViews = toTripSummaryViewsFromTripGroupRows(trips)

  const createTripCta = (
    <Button render={<Link href="/trips/new" />}>
      <Plus aria-hidden="true" />
      Criar viagem
    </Button>
  )

  if (trips.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Viagens"
          description="Crie sua primeira viagem para começar a captar interessados."
          hidePrimaryAction
        />
        <EmptyState
          icon={<Plus className="size-4" aria-hidden="true" />}
          title="Nenhuma viagem ainda"
          description="Crie sua primeira viagem para começar a captar interessados."
          action={createTripCta}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Viagens"
        description={
          <>
            <span className="font-mono tabular-nums">
              {trips.length} {trips.length === 1 ? "viagem" : "viagens"}
            </span>{" "}
            em captação. Acompanhe o interesse e a confirmação dos viajantes.
          </>
        }
        primaryAction={createTripCta}
      />
      <TripsList initialTrips={tripViews} />
    </div>
  )
}
