import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface CurrentStateRow {
  submission_id: string
  trip_group_id: string
  agency_id: string
  status: string
  submitted_at: string
  party_size: number
  metadata: Record<string, unknown> | null
  last_transition_at: string | null
}

export async function selectAgencyCurrentState(
  agencyId: string,
  since?: Date
): Promise<CurrentStateRow[]> {
  const supabase = await createClient()
  let q = supabase.from("submission_current_state").select("*").eq("agency_id", agencyId)
  if (since) q = q.gte("last_transition_at", since.toISOString())
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as CurrentStateRow[]
}

export async function selectTripCurrentState(tripGroupId: string): Promise<CurrentStateRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("submission_current_state")
    .select("*")
    .eq("trip_group_id", tripGroupId)
  if (error) throw error
  return (data ?? []) as CurrentStateRow[]
}
