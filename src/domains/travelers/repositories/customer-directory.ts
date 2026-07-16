import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type {
  CustomerAggregate,
  CustomerPageOptions,
  CustomerRow,
} from "../schemas/customer"

const POSTGREST_SPECIAL = new Set([",", "\\", "*", "%", "_"])
export const CUSTOMER_SEARCH_MAX_LEN = 64

export function normalizeCustomerSearch(raw: string | undefined | null): string {
  if (!raw) return ""
  return raw.trim().slice(0, CUSTOMER_SEARCH_MAX_LEN)
}

function escapeSearchValue(value: string): string {
  let out = ""
  for (const ch of value) {
    if (POSTGREST_SPECIAL.has(ch)) out += `\\${ch}`
    else out += ch
  }
  return out
}

function buildSearchClause(search: string): string {
  const escaped = escapeSearchValue(search)
  return `full_name.ilike.*${escaped}*,email.ilike.*${escaped}*,phone.ilike.*${escaped}*`
}

export async function selectCustomersPageByAgency(
  agencyId: string,
  opts: Partial<CustomerPageOptions> = {},
): Promise<CustomerRow[]> {
  const supabase = await createClient()
  const pageSize = opts.pageSize ?? 25
  const offset = opts.offset ?? 0
  const search = normalizeCustomerSearch(opts.search)

  let q = supabase
    .from("travelers")
    .select("id, agency_id, full_name, email, phone, created_at, updated_at")
    .eq("agency_id", agencyId)

  if (search.length > 0) {
    q = q.or(buildSearchClause(search))
  }

  const { data, error } = await q
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + pageSize - 1)

  if (error) throw error

  return (data ?? []) as CustomerRow[]
}

type SubmissionRow = {
  traveler_id: string
  status: string | null
  updated_at: string | null
}

type PaymentInstallmentRow = {
  paid_amount_cents: number | null
  payment_plans: { traveler_id: string }[] | null
}

function emptyAggregate(travelerId: string): CustomerAggregate {
  return {
    traveler_id: travelerId,
    submissions_count: 0,
    won_count: 0,
    paid_revenue_cents: 0,
    last_activity_at: null,
  }
}

export async function selectTravelerAggregatesByAgency(
  agencyId: string,
  travelerIds: string[],
): Promise<Record<string, CustomerAggregate>> {
  if (travelerIds.length === 0) return {}
  const supabase = await createClient()

  const [submissionsResult, revenueResult] = await Promise.all([
    supabase
      .from("trip_submissions")
      .select("traveler_id, status, updated_at, trip_groups!inner(agency_id)")
      .eq("trip_groups.agency_id", agencyId)
      .in("traveler_id", travelerIds),
    supabase
      .from("payment_installments")
      .select("paid_amount_cents, payment_plans!inner(agency_id, traveler_id)")
      .eq("payment_plans.agency_id", agencyId)
      .in("payment_plans.traveler_id", travelerIds)
      .not("paid_at", "is", null),
  ])

  if (submissionsResult.error) throw submissionsResult.error
  if (revenueResult.error) throw revenueResult.error

  const out: Record<string, CustomerAggregate> = {}

  for (const r of (submissionsResult.data ?? []) as SubmissionRow[]) {
    const existing = out[r.traveler_id] ?? emptyAggregate(r.traveler_id)
    existing.submissions_count += 1
    if (r.status === "won") existing.won_count += 1
    if (r.updated_at) {
      if (!existing.last_activity_at || r.updated_at > existing.last_activity_at) {
        existing.last_activity_at = r.updated_at
      }
    }
    out[r.traveler_id] = existing
  }

  for (const r of (revenueResult.data ?? []) as PaymentInstallmentRow[]) {
    const tid = r.payment_plans?.[0]?.traveler_id
    if (!tid) continue
    const existing = out[tid] ?? emptyAggregate(tid)
    existing.paid_revenue_cents += r.paid_amount_cents ?? 0
    out[tid] = existing
  }

  return out
}

export async function getCustomerCountByAgency(
  agencyId: string,
  search?: string,
): Promise<number> {
  const supabase = await createClient()
  let q = supabase
    .from("travelers")
    .select("id", { count: "exact", head: true })
    .eq("agency_id", agencyId)
  const normalized = normalizeCustomerSearch(search)
  if (normalized.length > 0) {
    q = q.or(buildSearchClause(normalized))
  }
  const { count, error } = await q
  if (error) throw error
  return count ?? 0
}

export async function selectTravelerDisplayNameById(
  id: string,
  agencyId: string,
): Promise<string | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("travelers")
    .select("full_name")
    .eq("id", id)
    .eq("agency_id", agencyId)
    .maybeSingle()
  if (error) throw error
  const row = data as Pick<CustomerRow, "full_name"> | null
  return row?.full_name ?? null
}

export async function selectCustomerDetailById(
  id: string,
  agencyId: string,
): Promise<CustomerRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("travelers")
    .select("id, agency_id, full_name, email, phone, created_at, updated_at")
    .eq("id", id)
    .eq("agency_id", agencyId)
    .maybeSingle()
  if (error) throw error
  return (data as CustomerRow | null) ?? null
}
