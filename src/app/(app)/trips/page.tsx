import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layouts/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { toTripSummaryViewsFromTripGroupRows } from "@/components/trips/trip-summary-adapters"
import { TripsList } from "@/views/trips/list/TripsList"
import { logoutWithReason } from "@/app/(app)/actions"

export default async function TripsPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    await logoutWithReason("no_agency")
    return null
  }
  const trips = await listTripGroups(agencyId)
  const tripViews = toTripSummaryViewsFromTripGroupRows(trips)

  const createTripCta = (
    <Button render={<Link href="/trips/new" />}>
      <Plus />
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
          icon={<Plus className="size-4" />}
          title="Nenhuma viagem ainda"
          description="Crie sua primeira viagem para começar a captar interessados."
          action={createTripCta}
        />
      </div>
    )
  }

  const countLabel = trips.length === 1 ? "1 viagem" : `${trips.length} viagens`

  return (
    <div className="space-y-6">
      <PageHeader
        title="Viagens"
        description={`${countLabel} em captação. Acompanhe o interesse e a confirmação dos viajantes.`}
        primaryAction={createTripCta}
      />
      <TripsList initialTrips={tripViews} />
    </div>
  )
}
