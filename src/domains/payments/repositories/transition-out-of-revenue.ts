import "server-only"
import { z } from "zod"
import { createClient } from "@/integrations/supabase/server"

/**
 * Wire shape sent to the `transition_out_of_revenue_with_archive` RPC.
 * The p_to_status is the leads status enum value the user clicked;
 * the RPC's closed set is `{lost, new, negotiating}`. The
 * `archive_intent` key is what the JS side forwards into the metadata
 * jsonb so the audit's "explicit archive intent" gate (T16) can see it.
 */
const rpcReturnSchema = z.string().max(36).uuid()

export interface TransitionOutOfRevenueWithArchiveInput {
  submissionId: string
  agencyId: string
  userId: string
  toStatus: "lost" | "new" | "negotiating" | "contacted"
  /**
   * Free-form metadata persisted into `submission_status_history`. The
   * leads Server Action sets `archive_intent: true` when an active
   * plan existed and the operator confirmed the archive; the audit
   * gate inside the RPC validates that key (T16).
   */
  metadata: { archive_intent?: boolean; [key: string]: unknown }
}

/**
 * Atomic revenue-exit transition (T16). Calls the
 * `transition_out_of_revenue_with_archive` RPC which:
 *   - validates auth.uid() (42501 when null),
 *   - asserts agency_members membership in the submission's agency
 *     (42501 otherwise),
 *   - rejects p_to_status outside the closed {lost, new, negotiating}
 *     set (P0001 + stable message),
 *   - rejects when the source is not 'won' (P0001),
 *   - rejects when an active plan exists and archive_intent is not
 *     true (P0001),
 *   - locks trip_submissions + payment_plans for the active plan,
 *   - mutates status, writes the history row, archives the plan, and
 *     cancels the plan's pending installments in a single transaction.
 *
 * Returns the archived plan id (uuid) on success, or NULL when no
 * active plan existed.
 *
 * Throws on infrastructure failure. The caller (leads Server Action)
 * maps the error to a localized toast via toActionError.
 */
export async function transitionOutOfRevenueWithArchive(
  input: TransitionOutOfRevenueWithArchiveInput,
): Promise<{ archivedPlanId: string | null }> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc(
    "transition_out_of_revenue_with_archive",
    {
      p_submission_id: input.submissionId,
      p_agency_id: input.agencyId,
      p_user_id: input.userId,
      p_to_status: input.toStatus,
      p_metadata: input.metadata,
    },
  )
  if (error) throw error

  // The RPC returns uuid OR NULL (when no active plan existed).
  // Narrow the return through a union of uuid | null so callers
  // can pattern-match without `as` casts.
  if (data === null) {
    return { archivedPlanId: null }
  }
  const archivedPlanId = rpcReturnSchema.parse(data)
  return { archivedPlanId }
}
