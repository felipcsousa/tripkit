import "server-only"
import { revalidatePath } from "next/cache"

/**
 * Invalidates every cached surface affected by a submission write:
 *   - the /clientes layout (so the directory server-render rebuilds),
 *   - the /dashboard layout,
 *   - and the specific trip's layout when known.
 *
 * Single source of truth for the submission/payment action call sites
 * in `leads/actions.ts` and `payments/actions.ts`.
 */
export function invalidateSubmissionAffectedPaths(input: {
  tripId?: string | null
}): void {
  revalidatePath("/clientes", "layout")
  revalidatePath("/dashboard", "layout")
  if (input.tripId) {
    revalidatePath(`/trips/${input.tripId}`, "layout")
  }
}
