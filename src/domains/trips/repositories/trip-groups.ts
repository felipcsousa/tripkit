import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { TripGroupStatus } from "../schemas/trip-group"

export interface TripGroupRow {
  id: string
  agency_id: string
  name: string
  destination: string
  departure_date: string
  return_date: string
  total_spots: number
  price_per_person_cents: number
  currency: string
  status: TripGroupStatus
  slug: string
  cover_image_url: string | null
  public_description: string | null
  interest_deadline: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export async function insertTripGroup(
  row: Partial<TripGroupRow> &
    Pick<
      TripGroupRow,
      | "agency_id"
      | "name"
      | "destination"
      | "departure_date"
      | "return_date"
      | "total_spots"
      | "price_per_person_cents"
      | "slug"
    >
) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .insert(row)
    .select()
    .single()
  if (error) throw error
  return data as TripGroupRow
}

export async function selectTripGroupById(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single()
  if (error) throw error
  return data as TripGroupRow
}

export async function selectTripGroupPublic(
  agencySlug: string,
  tripSlug: string
) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .select("*, agencies!inner(slug, name)")
    .eq("agencies.slug", agencySlug)
    .eq("slug", tripSlug)
    .is("deleted_at", null)
    .single()
  if (error) return null
  return data as TripGroupRow & { agencies: { slug: string; name: string } }
}

export async function selectTripGroupsByAgency(
  agencyId: string,
  limit = 20,
  cursor?: string
) {
  const supabase = await createClient()
  let query = supabase
    .from("trip_groups")
    .select("*")
    .eq("agency_id", agencyId)
    .is("deleted_at", null)
    .order("departure_date", { ascending: true })
    .limit(limit)
  if (cursor) query = query.lt("departure_date", cursor)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as TripGroupRow[]
}

export async function updateTripGroup(id: string, patch: Partial<TripGroupRow>) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .update(patch)
    .eq("id", id)
    .select()
    .single()
  if (error) throw error
  return data as TripGroupRow
}

export async function softDeleteTripGroup(id: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("trip_groups")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
  if (error) throw error
}

export async function checkSlugUnique(
  agencyId: string,
  slug: string,
  excludeId?: string
) {
  const supabase = await createClient()
  let query = supabase
    .from("trip_groups")
    .select("id")
    .eq("agency_id", agencyId)
    .eq("slug", slug)
    .is("deleted_at", null)
  if (excludeId) query = query.neq("id", excludeId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []).length === 0
}
