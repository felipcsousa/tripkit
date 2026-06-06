import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { TripGroupStatus } from "../schemas/trip-group"
import { tripGroupCursorSchema } from "../schemas/trip-group"
import type { TripGroupRow } from "../types"

export type { TripGroupRow }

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
): Promise<TripGroupRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .insert(row)
    .select()
    .single()
  if (error) throw error
  return data as TripGroupRow
}

export async function selectTripGroupById(
  id: string
): Promise<TripGroupRow & { agencies: { slug: string } }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .select("*, agencies!inner(slug)")
    .eq("id", id)
    .is("deleted_at", null)
    .single()
  if (error) throw error
  return data as TripGroupRow & { agencies: { slug: string } }
}

export async function selectTripGroupPublic(
  agencySlug: string,
  tripSlug: string
): Promise<(TripGroupRow & { agencies: { slug: string; name: string } }) | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .select("*, agencies!inner(slug, name)")
    .eq("agencies.slug", agencySlug)
    .eq("slug", tripSlug)
    .is("deleted_at", null)
    .maybeSingle()
  if (error && error.code !== "PGRST116") throw error
  return (data as (TripGroupRow & { agencies: { slug: string; name: string } }) | null)
}

export async function selectTripGroupsByAgency(
  agencyId: string,
  limit = 20,
  cursor?: { departureDate: string; id: string }
): Promise<TripGroupRow[]> {
  // Validate the cursor BEFORE interpolating it into a PostgREST
  // filter - see tripGroupCursorSchema for the allowed shapes.
  const parsedCursor = cursor ? tripGroupCursorSchema.parse(cursor) : undefined
  const supabase = await createClient()
  let query = supabase
    .from("trip_groups")
    .select("*")
    .eq("agency_id", agencyId)
    .is("deleted_at", null)
    .order("departure_date", { ascending: true })
    .order("id", { ascending: true })
    .limit(limit)
  if (parsedCursor) {
    // Ordering is ASC, so the "next page" starts AFTER the cursor:
    // either a later departure_date, or the same date with a later id.
    query = query.or(
      `departure_date.gt.${parsedCursor.departureDate},and(departure_date.eq.${parsedCursor.departureDate},id.gt.${parsedCursor.id})`
    )
  }
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as TripGroupRow[]
}

export async function updateTripGroup(
  id: string,
  patch: Omit<
    Partial<TripGroupRow>,
    "id" | "agency_id" | "created_at" | "deleted_at"
  >
): Promise<TripGroupRow> {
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

export async function softDeleteTripGroup(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("trip_groups")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
  if (error) throw error
}

export async function restoreTripGroup(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("trip_groups")
    .update({ deleted_at: null })
    .eq("id", id)
  if (error) throw error
}

export async function checkSlugUnique(
  agencyId: string,
  slug: string,
  excludeId?: string
): Promise<boolean> {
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

export interface TripGroupWithAgencyRow extends TripGroupRow {
  agency_slug: string
}

export async function selectTripGroupWithAgencyById(
  id: string
): Promise<TripGroupWithAgencyRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_groups")
    .select("*, agencies!inner(slug)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()
  if (error && error.code !== "PGRST116") throw error
  if (!data) return null
  const row = data as TripGroupRow & { agencies: { slug: string } }
  return { ...row, agency_slug: row.agencies.slug }
}
