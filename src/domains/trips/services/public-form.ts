import "server-only"
import { selectFormFieldsByTrip, type FormFieldRow } from "../repositories/form-fields"
import { selectTripGroupPublic, type TripGroupRow } from "../repositories/trip-groups"

export type PublicTripGroup = TripGroupRow & { agencies: { slug: string; name: string } }

export async function getPublicFormBundle(
  agencySlug: string,
  tripSlug: string
): Promise<{ trip: PublicTripGroup; fields: FormFieldRow[] } | null> {
  const trip = await selectTripGroupPublic(agencySlug, tripSlug)
  if (!trip) return null
  const fields = await selectFormFieldsByTrip(trip.id)
  return { trip, fields }
}
