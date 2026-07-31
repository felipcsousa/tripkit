import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { SubmissionStatus } from "../schemas/submission"

interface SubmissionRow {
  id: string
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  status: SubmissionStatus
  custom_field_values: Record<string, unknown>
  submitted_at: string
  created_at: string
  updated_at: string
  source: "public_form" | "manual"
  created_by_user_id: string | null
}

export interface SubmissionWithTraveler extends SubmissionRow {
  travelers: { id: string; full_name: string; email: string; phone: string }
  trip_groups?: { name: string; agency_id: string }
}

export interface SubmissionForDrawerRow extends SubmissionRow {
  travelers: { id: string; full_name: string; email: string; phone: string }
  trip_groups: { name: string; agency_id: string }
}

/**
 * Projection used by Customer 360 detail. Wider than
 * `SubmissionWithTraveler` because it carries the joined `trip_group`
 * columns the detail adapter needs to render real trip name / dates /
 * status / destination / price instead of inventing hardcoded values.
 *
 * Note: `trip_group.status` is typed `string` (matches the Supabase Row)
 * rather than the stricter `TripGroupStatus` literal union. The adapter
 * does the narrowing: unrecognized strings surface as `null` and the
 * panel renders "—" rather than the wrong literal.
 */
export interface SubmissionForDetailRow extends SubmissionRow {
  travelers: { id: string; full_name: string; email: string; phone: string }
  trip_group: {
    id: string
    name: string
    slug: string
    agency_id: string
    departure_date: string
    return_date: string
    status: string
    destination: string
    total_spots: number
    price_per_person_cents: number
  }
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

export async function selectSubmissionsForTraveler(
  agencyId: string,
  travelerId: string,
  options: { limit?: number } = {}
): Promise<SubmissionForDetailRow[]> {
  const limit = options.limit ?? 50
  const supabase = await createClient()
  // Projects the trip_group columns the Customer 360 detail adapter
  // needs: name/slug/departure_date/return_date for dates and href,
  // status/destination/total_spots/price_per_person_cents so the
  // Viagens panel shows real values instead of inventing "draft" / "" / 0.
  // trip_groups!inner keeps the agency_id filter honest (rows from a
  // different agency would silently drop, which is the desired scoping).
  const { data, error } = await supabase
    .from("trip_submissions")
    .select(
      "*, travelers(*), trip_group:trip_groups!inner(id, name, slug, agency_id, departure_date, return_date, status, destination, total_spots, price_per_person_cents)"
    )
    .eq("traveler_id", travelerId)
    .eq("trip_group.agency_id", agencyId)
    .order("submitted_at", { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as SubmissionForDetailRow[]
}

/**
 * Minimal projection used by action callers that only need the
 * traveler + trip + agency context to fan out cache invalidation
 * (trip-scoped path revalidation + traveler-scoped tag revalidation),
 * and by the single-lead status transition safety net that needs
 * `status` + `agency_id` before leaving a revenue stage.
 */
export interface SubmissionContext {
  traveler_id: string
  trip_group_id: string
  status: string
  trip_groups: { agency_id: string }
}

export async function selectSubmissionContext(
  submissionId: string
): Promise<SubmissionContext | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("traveler_id, trip_group_id, status, trip_groups(agency_id)")
    .eq("id", submissionId)
    .single()
  if (error) throw error
  return (data ?? null) as unknown as SubmissionContext | null
}

/**
 * Drawer-shaped projection: same row as `selectSubmissionById` plus the
 * joined agency_id the API route needs to scope downstream queries.
 * One round-trip instead of the previous two — the original API made
 * `selectSubmissionById` + `selectSubmissionContext` for one logical
 * record and bridged the gap with `ctx?.trip_groups?.agency_id`.
 */
export interface SubmissionForDrawer {
  submission: SubmissionForDrawerRow
  agencyId: string
}

export async function selectSubmissionForDrawer(
  submissionId: string
): Promise<SubmissionForDrawer | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("*, travelers(*), trip_groups!inner(name, agency_id)")
    .eq("id", submissionId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as unknown as SubmissionForDrawerRow
  const agencyId = row.trip_groups.agency_id
  if (!agencyId) return null
  return { submission: row, agencyId }
}

/**
 * Bulk projection: every submission that needs invalidation after a
 * status change. Used by `bulkUpdateSubmissionStatusAction` so it can
 * invalidate exactly the travelers it touched.
 */
export interface BulkSubmissionRow {
  id: string
  status: string
  traveler_id: string
  trip_groups: { agency_id: string }
}

/**
 * Ownership projection used by lead-edit and lead-note actions.
 *
 * Resolves a submission's `traveler_id` and `trip_group_id`, then gates
 * on the parent `trip_groups.agency_id`. The select uses
 * `trip_groups!inner(agency_id)` to force an inner join; a submission
 * whose parent trip_group belongs to a different agency would still
 * return, so the explicit agency_id comparison below is the
 * authoritative gate. RLS remains the backstop for direct table writes.
 *
 * Returns a discriminated union so callers don't need to null-check or
 * repeat the cross-agency branch — `kind === "not_found"` and
 * `kind === "cross_agency"` are two distinct, user-visible failures
 * (the UI wants to differentiate "the lead vanished" from "you don't
 * own this lead").
 */
export type SubmissionOwnership =
  | { kind: "ok"; travelerId: string; tripGroupId: string }
  | { kind: "not_found" }
  | { kind: "cross_agency" }

export async function selectSubmissionOwnership(
  submissionId: string,
  agencyId: string,
): Promise<SubmissionOwnership> {
  const ctx = await selectSubmissionContext(submissionId)
  if (!ctx) return { kind: "not_found" }
  if (ctx.trip_groups.agency_id !== agencyId) return { kind: "cross_agency" }
  return { kind: "ok", travelerId: ctx.traveler_id, tripGroupId: ctx.trip_group_id }
}

export async function selectBulkSubmissionRows(
  submissionIds: string[]
): Promise<BulkSubmissionRow[]> {
  // Defense-in-depth size cap. The Zod schema
  // (bulkUpdateSubmissionStatusSchema) caps at 200 ids for the action
  // path; we mirror the SQL function's 1000-id ceiling here so any
  // future internal caller (e.g. a reconciliation job) can't blast an
  // unbounded array at PostgREST.
  if (submissionIds.length > 1000) {
    throw new Error("Too many submission ids (max 1000).")
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("id, status, traveler_id, trip_groups(agency_id)")
    .in("id", submissionIds)
  if (error) throw error
  return (data ?? []) as unknown as BulkSubmissionRow[]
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
  let won = 0
  let partySizeSum = 0
  for (const r of rows) {
    if (r.status === "won") {
      won++
      partySizeSum += r.party_size
    }
  }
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

export async function updateCustomFieldValues(
  submissionId: string,
  values: Record<string, unknown>,
  agencyId: string,
): Promise<void> {
  const supabase = await createClient()
  // Defense-in-depth: the action already gates on
  // `selectSubmissionOwnership`, but this filter keeps the write honest
  // even if a future caller forgets that pre-check. `trip_submissions`
  // has no direct `agency_id` column, so we scope via the `trip_groups`
  // foreign key. A submission owned by another agency matches 0 rows
  // here (no error, but no write) — the desired scoping.
  const { error } = await supabase
    .from("trip_submissions")
    .update({ custom_field_values: values })
    .eq("id", submissionId)
    .eq("trip_groups.agency_id", agencyId)
  if (error) throw error
}
