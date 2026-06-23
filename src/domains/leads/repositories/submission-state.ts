import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface SubmissionCurrentStateRow {
  trip_group_id: string
  status: string
  party_size: number | null
  submitted_at: string | null
  metadata: Record<string, unknown> | null
}

/**
 * Reads the `submission_current_state` view, which materializes the latest
 * status for each submission alongside its metadata. Returns rows scoped
 * to the supplied trip ids; returns `[]` when no trips are passed so the
 * caller does not need to handle the empty-IN-clause edge case.
 *
 * RLS is inherited via `security_invoker`, so the view is automatically
 * scoped to the current user's agency memberships.
 */
export async function selectSubmissionCurrentStateByTripIds(
  tripGroupIds: string[]
): Promise<SubmissionCurrentStateRow[]> {
  if (tripGroupIds.length === 0) return []
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("submission_current_state")
    .select("trip_group_id, status, party_size, submitted_at, metadata")
    .in("trip_group_id", tripGroupIds)
  if (error) throw error
  return (data ?? []) as SubmissionCurrentStateRow[]
}
