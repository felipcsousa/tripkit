import type { TripWithAgency } from "./types"

/**
 * Builds the path to the public trip form for any `TripWithAgency`. Pure
 * helper, safe for client and server use.
 *
 * Throws if `trip.agencies` is missing — the join to `agencies` is the
 * only source for a human-readable slug. Falling back silently to the raw
 * `agency_id` UUID would produce malformed URLs that no route handler
 * accepts, so we surface the missing join instead.
 */
export function publicTripHref(trip: TripWithAgency): string {
  const slug = trip.agencies?.slug
  if (!slug) {
    throw new Error(
      `publicTripHref: missing agencies.slug for trip ${trip.id} (${trip.name})`,
    )
  }
  return `/f/${slug}/${trip.slug}`
}