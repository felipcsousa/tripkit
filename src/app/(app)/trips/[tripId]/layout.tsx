import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { TripHeader } from "@/components/trips/trip-header"
import { TripTabs } from "./_components/trip-tabs"

export default async function TripLayout({ children, params }: {
  children: React.ReactNode
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()

  return (
    <div className="space-y-6">
      <TripHeader trip={trip} />
      <TripTabs tripId={tripId} />
      {children}
    </div>
  )
}
