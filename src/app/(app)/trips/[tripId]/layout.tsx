import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { getStats } from "@/domains/leads/services/submissions"
import { TripEditorialHeader } from "./_components/trip-editorial-header"
import { TripTabs } from "./_components/trip-tabs"

export default async function TripLayout({ children, params }: {
  children: React.ReactNode
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()

  const stats = await getStats(tripId).catch(() => ({
    total: 0,
    won: 0,
    conversionRate: 0,
    partySizeSum: 0,
  }))

  return (
    <div className="space-y-6">
      <TripEditorialHeader trip={trip} />
      <TripTabs tripId={tripId} interessadosCount={stats.total} />
      {children}
    </div>
  )
}
