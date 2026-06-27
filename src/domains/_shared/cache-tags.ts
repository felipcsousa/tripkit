import "server-only"
import { revalidatePath } from "next/cache"

/**
 * Invalidates every cached customer/dashboard surface affected by a
 * submission or payment write:
 *   - the /travelers layout (so the directory server-render rebuilds),
 *   - the /dashboard layout,
 *   - and the specific trip's layout when known.
 *
 * `tripId` is optional: call without it to invalidate the broad
 * customer/dashboard surfaces only (e.g. after a payment write that
 * has no direct trip link).
 *
 * Single source of truth for the action call sites in
 * `leads/actions.ts` and `payments/actions.ts`.
 */
export function invalidateCustomerAffectedPaths(input: {
  tripId?: string | null
}): void {
  revalidatePath("/travelers", "layout")
  revalidatePath("/dashboard", "layout")
  if (input.tripId) {
    revalidatePath(`/trips/${input.tripId}`, "layout")
  }
}