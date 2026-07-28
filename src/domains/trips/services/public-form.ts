import "server-only"
import { cache } from "react"
import { selectFormFieldsByTrip, type FormFieldRow } from "../repositories/form-fields"
import { selectTripGroupPublic } from "../repositories/trip-groups"
import type { PublicTripGroupRow } from "../types"

/**
 * H1: the public trip row the anonymous form route is allowed to see.
 * Source of truth is `PublicTripGroupRow` in `../types`; this alias
 * exists so client components only need to import from one place.
 */
export type PublicTripGroup = PublicTripGroupRow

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
