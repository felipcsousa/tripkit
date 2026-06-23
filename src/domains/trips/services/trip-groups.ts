import "server-only"
import { cache } from "react"
import { revalidatePath } from "next/cache"
import { generateSlug } from "@/lib/slug"
import {
  insertTripGroup,
  selectTripGroupById,
  selectTripGroupsByAgency,
  selectTripGroupWithAgencyById,
  softDeleteTripGroup,
  updateTripGroup,
  type TripGroupRow,
} from "../repositories/trip-groups"
import {
  createTripGroupSchema,
  updateTripGroupSchema,
  type TripGroupStatus,
} from "../schemas/trip-group"
import {
  TRIP_STATUSES_ALLOWING_MANUAL_LEAD,
  isManualLeadAllowed,
  type AllowedManualLeadStatus,
  type TripGroupAccessResult,
} from "../policy"

// Re-export pure policy constants/types from this module so existing
// consumers can keep importing from the service. The policy.ts module
// exists so the client-safe barrel does not pull server-only modules
// into the client bundle.
export {
  TRIP_STATUSES_ALLOWING_MANUAL_LEAD,
  isManualLeadAllowed,
  type AllowedManualLeadStatus,
  type TripGroupAccessResult,
}

export async function createTripGroupDraft(input: {
  agencyId: string
  name: string
  destination: string
  departureDate: Date
  returnDate: Date
  totalSpots: number
  pricePerPersonCents: number
}): Promise<TripGroupRow> {
  const parsed = createTripGroupSchema.parse(input)
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = generateSlug(parsed.name)
    try {
      const row = await insertTripGroup({
        agency_id: input.agencyId,
        name: parsed.name,
        destination: parsed.destination,
        departure_date: parsed.departureDate.toISOString().slice(0, 10),
        return_date: parsed.returnDate.toISOString().slice(0, 10),
        total_spots: parsed.totalSpots,
        price_per_person_cents: parsed.pricePerPersonCents,
        currency: "BRL",
        status: "draft",
        slug,
      })
      revalidatePath("/trips")
      return row
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code !== "23505" || attempt === 4) throw new Error("slug_collision")
    }
  }
  throw new Error("slug_collision")
}

/**
 * Per-request memoized trip lookup. The trip detail layout + every
 * child page (`/trips/[id]`, `/trips/[id]/form`, etc.) all need the
 * same row; without `cache()` we'd fire N identical queries per render.
 */
export const getTripGroup = cache(
  async (tripId: string): Promise<TripGroupRow & { agencies: { slug: string } }> => {
    return await selectTripGroupById(tripId)
  }
)

export async function getTripGroupForAgency(
  tripId: string,
  agencyId: string
): Promise<TripGroupAccessResult> {
  const trip = await selectTripGroupById(tripId).catch(() => null)
  if (!trip) return { ok: false, reason: "not_found" }
  if (trip.agency_id !== agencyId) return { ok: false, reason: "cross_agency" }
  if (!isManualLeadAllowed(trip.status)) return { ok: false, reason: "closed" }
  return { ok: true, trip, allowsManualLead: true }
}

export async function listTripGroups(
  agencyId: string,
  cursor?: { departureDate: string; id: string }
): Promise<TripGroupRow[]> {
  return await selectTripGroupsByAgency(agencyId, 20, cursor)
}

export async function updateTripGroupSettings(
  tripId: string,
  patch: Parameters<typeof updateTripGroupSchema.parse>[0]
): Promise<TripGroupRow> {
  const parsed = updateTripGroupSchema.parse(patch)
  const update: Partial<TripGroupRow> = {}
  if (parsed.name !== undefined) update.name = parsed.name
  if (parsed.destination !== undefined) update.destination = parsed.destination
  if (parsed.departureDate !== undefined) update.departure_date = parsed.departureDate.toISOString().slice(0, 10)
  if (parsed.returnDate !== undefined) update.return_date = parsed.returnDate.toISOString().slice(0, 10)
  if (parsed.totalSpots !== undefined) update.total_spots = parsed.totalSpots
  if (parsed.pricePerPersonCents !== undefined) update.price_per_person_cents = parsed.pricePerPersonCents
  if (parsed.coverImageUrl !== undefined) update.cover_image_url = parsed.coverImageUrl
  if (parsed.publicDescription !== undefined) update.public_description = parsed.publicDescription
  if (parsed.interestDeadline !== undefined) {
    update.interest_deadline = parsed.interestDeadline ? parsed.interestDeadline.toISOString().slice(0, 10) : null
  }
  const result = await updateTripGroup(tripId, update)
  revalidatePath(`/trips/${tripId}`, "layout")
  return result
}

async function transitionStatus(
  tripId: string,
  from: TripGroupStatus[],
  to: TripGroupStatus
): Promise<TripGroupRow> {
  const before = await selectTripGroupWithAgencyById(tripId)
  if (!before) throw new Error("trip_not_found")
  if (!from.includes(before.status)) {
    throw new Error(`invalid_transition:${before.status}->${to}`)
  }
  const result = await updateTripGroup(tripId, { status: to })
  revalidatePath(`/trips/${tripId}`, "layout")
  revalidatePath(`/f/${before.agency_slug}/${before.slug}`)
  return result
}

export async function publishTripGroup(tripId: string): Promise<TripGroupRow> {
  return await transitionStatus(tripId, ["draft"], "capturing")
}

export async function closeTripGroup(tripId: string): Promise<TripGroupRow> {
  return await transitionStatus(
    tripId,
    ["capturing", "negotiating", "attention", "confirmed"],
    "closed"
  )
}

export async function reopenTripGroup(tripId: string): Promise<TripGroupRow> {
  return await transitionStatus(tripId, ["closed"], "capturing")
}

export async function unpublishTripGroup(tripId: string): Promise<TripGroupRow> {
  return await transitionStatus(
    tripId,
    ["capturing", "negotiating", "attention", "confirmed"],
    "draft"
  )
}

export async function softDeleteTrip(tripId: string): Promise<void> {
  await softDeleteTripGroup(tripId)
  revalidatePath("/trips")
}
