import "server-only"
import { cache } from "react"
import type { PublicBranding } from "@/domains/agencies"
import { selectFormFieldsByTrip, type FormFieldRow } from "../repositories/form-fields"
import { selectTripGroupPublic, type TripGroupRow } from "../repositories/trip-groups"

export type PublicTripGroup = TripGroupRow & {
  agencies: {
    slug: string
    name: string
    public_branding: PublicBranding | Record<string, never> | null
  }
}

/**
 * Wrapped in `react.cache()` so layout + page on the same request share
 * one round-trip. Without it the public form route fires the same query
 * twice (once in `layout.tsx`, once in `page.tsx`) per render.
 */
export const getPublicFormBundle = cache(
  async (agencySlug: string, tripSlug: string): Promise<{ trip: PublicTripGroup; fields: FormFieldRow[] } | null> => {
    const trip = await selectTripGroupPublic(agencySlug, tripSlug)
    if (!trip) return null
    const fields = await selectFormFieldsByTrip(trip.id)
    return { trip, fields }
  }
)
