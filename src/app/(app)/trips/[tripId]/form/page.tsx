import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { getFormFields } from "@/domains/trips/services/form-fields"
import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"

export default async function TripFormPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  const fields = await getFormFields(tripId)
  return <FormBuilderTab tripId={tripId} fields={fields} />
}
