import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { listSubmissions } from "@/domains/leads/services/submissions"
import { getActiveFormFields } from "@/domains/trips/services/form-fields"
import { requireAgencyContext, AgencyRoleError } from "@/domains/_shared/current-agency"
import { getStage } from "@/domains/leads"
import { SubmissionsTab } from "@/views/trips/manage/submissions/SubmissionsTab"

export default async function TripSubmissionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>
  searchParams: Promise<{ submission?: string | string[]; status?: string | string[] }>
}) {
  const { tripId } = await params
  // Deep-link wiring (slice C): `?submission=<id>` opens the drawer
  // for the matching lead on mount. The query value can be a single
  // string or a repeated array — we honor only the first segment so
  // a tampered `?submission=a&submission=b` payload can't dictate two
  // open drawers at once. Empty array / missing key → null → no
  // drawer on mount. The id flows through to SubmissionsTab via the
  // `initialSubmissionId` prop and is rendered into the URL via
  // `router.replace` (no history entry) on every subsequent
  // open/close (slice C.2).
  const { submission, status } = await searchParams
  const initialSubmissionId = Array.isArray(submission)
    ? submission[0] ?? null
    : submission ?? null
  const initialStatusFilter = typeof status === "string" ? getStage(status)?.key ?? null : null
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  const [submissions, formFields] = await Promise.all([
    listSubmissions(tripId),
    getActiveFormFields(tripId),
  ])
  let canCreateManual = false
  try {
    await requireAgencyContext()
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
      initialSubmissionId={initialSubmissionId}
      initialStatusFilter={initialStatusFilter}
    />
  )
}
