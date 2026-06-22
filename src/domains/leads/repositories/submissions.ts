import "server-only"
import { createClient } from "@/integrations/supabase/server"

interface SubmissionRow {
  id: string
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  status: string
  custom_field_values: Record<string, unknown>
  submitted_at: string
  created_at: string
  updated_at: string
  source: "public_form" | "manual"
  created_by_user_id: string | null
}

export interface SubmissionWithTraveler extends SubmissionRow {
  travelers: { id: string; full_name: string; email: string; phone: string }
}

export async function selectSubmissionsByTrip(tripGroupId: string): Promise<SubmissionWithTraveler[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("*, travelers(id, full_name, email, phone)")
    .eq("trip_group_id", tripGroupId)
    .order("submitted_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as SubmissionWithTraveler[]
}

export async function selectSubmissionsByTraveler(
  travelerId: string,
  excludeTripId?: string
): Promise<
  Array<{
    id: string
    trip_group_id: string
    status: string
    submitted_at: string
    trip_groups: { name: string; slug: string; agency_id: string }
  }>
> {
  const supabase = await createClient()
  let query = supabase
    .from("trip_submissions")
    .select("id, trip_group_id, status, submitted_at, trip_groups!inner(name, slug, agency_id)")
    .eq("traveler_id", travelerId)
    .order("submitted_at", { ascending: false })
  if (excludeTripId) query = query.neq("trip_group_id", excludeTripId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as Array<{
    id: string
    trip_group_id: string
    status: string
    submitted_at: string
    trip_groups: { name: string; slug: string; agency_id: string }
  }>
}

export async function selectSubmissionById(id: string): Promise<SubmissionWithTraveler> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("*, travelers(*)")
    .eq("id", id)
    .single()
  if (error) throw error
  return data as SubmissionWithTraveler
}

export async function getSubmissionStats(
  tripGroupId: string
): Promise<{ total: number; won: number; conversionRate: number; partySizeSum: number }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("status, party_size")
    .eq("trip_group_id", tripGroupId)
  if (error) throw error
  const rows = data ?? []
  const total = rows.length
  const won = rows.filter((r) => r.status === "won").length
  const partySizeSum = rows.reduce((acc, r) => acc + r.party_size, 0)
  return {
    total,
    won,
    conversionRate: total > 0 ? won / total : 0,
    partySizeSum,
  }
}

export interface InsertManualSubmissionInput {
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  custom_field_values: Record<string, unknown>
  created_by_user_id: string
}

export async function insertManualSubmission(
  input: InsertManualSubmissionInput
): Promise<SubmissionWithTraveler> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .insert({
      trip_group_id: input.trip_group_id,
      traveler_id: input.traveler_id,
      party_size: input.party_size,
      notes: input.notes,
      custom_field_values: input.custom_field_values,
      source: "manual",
      created_by_user_id: input.created_by_user_id,
    })
    .select("*, travelers(id, full_name, email, phone)")
    .single()
  if (error) throw error
  return data as SubmissionWithTraveler
}
