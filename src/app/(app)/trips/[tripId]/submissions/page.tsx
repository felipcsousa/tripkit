import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { listSubmissions } from "@/domains/leads/services/submissions"
import { SubmissionsTab } from "@/views/trips/manage/submissions/SubmissionsTab"

export default async function TripSubmissionsPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  const submissions = await listSubmissions(tripId)
  return <SubmissionsTab tripId={tripId} initialSubmissions={submissions} />
}
