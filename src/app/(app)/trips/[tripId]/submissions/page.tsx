import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { listSubmissions } from "@/domains/leads/services/submissions"
import { getActiveFormFields } from "@/domains/trips/services/form-fields"
import { requireAgencyAdminRole, AgencyRoleError } from "@/domains/_shared/current-agency"
import { SubmissionsTab } from "@/views/trips/manage/submissions/SubmissionsTab"

export default async function TripSubmissionsPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  const [submissions, formFields] = await Promise.all([
    listSubmissions(tripId),
    getActiveFormFields(tripId),
  ])
  let canCreateManual = false
  try {
    await requireAgencyAdminRole()
    canCreateManual = true
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      canCreateManual = false
    } else {
      throw err
    }
  }
  return (
    <SubmissionsTab
      tripId={tripId}
      initialSubmissions={submissions}
      tripStatus={trip.status}
      canCreateManual={canCreateManual}
      formFields={formFields}
    />
  )
}
