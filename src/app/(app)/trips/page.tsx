import Link from "next/link"
import { Plus } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { TripsList } from "@/views/trips/list/TripsList"
import { TripsEmptyState } from "@/components/trips/empty-state"
import { logoutWithReason } from "@/app/(app)/actions"

export default async function TripsPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    await logoutWithReason("no_agency")
    return null
  }
  const trips = await listTripGroups(agencyId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Viagens</h1>
        <Link href="/trips/new" className={cn(buttonVariants({ size: "default" }))}>
          <Plus />
          Criar viagem
        </Link>
      </div>
      {trips.length === 0 ? <TripsEmptyState /> : <TripsList initialTrips={trips} />}
    </div>
  )
}
