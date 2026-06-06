import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { SettingsTab } from "@/views/trips/manage/settings/SettingsTab"

export default async function TripSettingsPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  return <SettingsTab trip={trip} />
}
