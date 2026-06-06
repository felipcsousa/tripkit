import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { OverviewTab } from "@/views/trips/manage/overview/OverviewTab"

export default async function TripOverviewPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  return <OverviewTab trip={trip} />
}
