import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { Database } from "@/integrations/supabase/types"
import type { ReceivableView } from "@/domains/payments/types"
import { formatLocalDate } from "@/lib/format"
import {
  PaymentConflictError,
  PaymentForbiddenError,
  PaymentNotFoundError,
} from "@/domains/payments/errors"

export type PaymentInstallmentRow =
  Database["public"]["Tables"]["payment_installments"]["Row"]
export type PaymentInstallmentWithStatus =
  Database["public"]["Views"]["payment_installments_with_status"]["Row"]

export type UnmarkInstallmentAsPaidInput = {
  installmentId: string
  agencyId: string
  /** Profile id of the operator performing the reversal — must equal auth.uid(). */
  revertedBy: string
  reason: string
}

const AGENCY_INSTALLMENT_PROJECTION =
  "*, payment_plans!inner(id, traveler_id, submission_id, total_cents, currency, payment_method, agency_id, trip_groups(id, name), travelers(id, full_name, phone))"

function buildAgencyInstallmentsQuery(
  supabase: Awaited<ReturnType<typeof createClient>>,
  agencyId: string,
) {
  return supabase
    .from("payment_installments_with_status")
    .select(AGENCY_INSTALLMENT_PROJECTION)
    .eq("payment_plans.agency_id", agencyId)
    .is("payment_plans.archived_at", null)
}

export async function selectInstallmentsForAgency(
  agencyId: string,
  filters: {
    status?: "pending" | "paid" | "canceled" | "overdue"
    tripGroupId?: string
    /** Filter to one traveler via the embedded payment_plans join. */
    travelerId?: string
    dateFrom?: string
    dateTo?: string
    /** Optional row cap (e.g. overdue list UI). Oldest due first via order. */
    limit?: number
  } = {}
): Promise<ReceivableView[]> {
  const supabase = await createClient()
  let query = buildAgencyInstallmentsQuery(supabase, agencyId).order(
    "due_date",
    { ascending: true },
  )

  if (filters.status) {
    query = query.eq("effective_status", filters.status)
  }
  if (filters.tripGroupId) {
    query = query.eq("payment_plans.trip_group_id", filters.tripGroupId)
  }
  if (filters.travelerId) {
    query = query.eq("payment_plans.traveler_id", filters.travelerId)
  }
  if (filters.dateFrom) {
    query = query.gte("due_date", filters.dateFrom)
  }
  if (filters.dateTo) {
    query = query.lte("due_date", filters.dateTo)
  }
  if (filters.limit != null) {
    query = query.limit(filters.limit)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as ReceivableView[]
}

/**
 * Full overdue totals for hero/KPI chips via SQL SUM/COUNT (no row payload).
 * List path stays capped separately; this aggregate is O(1) payload size.
 */
export async function selectOverdueTotalsForAgency(
  agencyId: string
): Promise<{ count: number; amountCents: number }> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("overdue_installment_totals", {
    p_agency_id: agencyId,
  })
  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { count: 0, amountCents: 0 }
  return {
    count: Number(row.count ?? 0),
    amountCents: Number(row.amount_cents ?? 0),
  }
}

/**
 * Paid installments whose `paid_at` falls in the given civil month
 * (America/Sao_Paulo). Independent of `due_date` — an installment due in
 * May and paid in July belongs here when loading July.
 *
 * Brazil no longer observes DST, so month bounds use a fixed -03:00 offset:
 *   monthStart 00:00:00-03:00 … monthEnd 23:59:59.999-03:00
 */
export async function selectPaidInstallmentsForAgencyInMonth(
  agencyId: string,
  range: {
    monthStart: string
    monthEnd: string
    /** Optional. Filter to one traveler via the embedded payment_plans join. */
    travelerId?: string
  }
): Promise<ReceivableView[]> {
  const supabase = await createClient()
  let query = buildAgencyInstallmentsQuery(supabase, agencyId)
    .eq("effective_status", "paid")
    .gte("paid_at", `${range.monthStart}T00:00:00-03:00`)
    .lte("paid_at", `${range.monthEnd}T23:59:59.999-03:00`)

  if (range.travelerId) {
    query = query.eq("payment_plans.traveler_id", range.travelerId)
  }

  const { data, error } = await query.order("paid_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as ReceivableView[]
}

/**
 * Returns only pending + overdue installments for the traveler. Paid and
 * canceled rows are filtered out at the query layer (perf: cheaper than
 * dropping them in the adapter).
 */
export async function selectUnpaidInstallmentsForTraveler(
  agencyId: string,
  travelerId: string,
  options: { limit?: number } = {}
): Promise<ReceivableView[]> {
  const limit = options.limit ?? 50
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("payment_installments_with_status")
    .select(
      "*, payment_plans!inner(id, traveler_id, submission_id, total_cents, currency, payment_method, agency_id, trip_groups!inner(id, name, agency_id), travelers(id, full_name, phone))"
    )
    .eq("payment_plans.traveler_id", travelerId)
    .eq("payment_plans.agency_id", agencyId)
    .is("payment_plans.archived_at", null)
    .in("effective_status", ["pending", "overdue"])
    .order("due_date", { ascending: true })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as ReceivableView[]
}

export interface UpdateInstallmentPaidInput {
  installmentId: string
  agencyId: string
  paidAt: string
  paidMethod: Database["public"]["Enums"]["payment_method"]
  receiptUrl: string | null
  notes: string | null
}

export async function updateInstallmentAsPaid(
  input: UpdateInstallmentPaidInput
): Promise<void> {
  const supabase = await createClient()
  // Read the installment with the parent plan's agency_id + active-plan
  // gate (archived_at IS NULL). Cross-agency ids and archived plans
  // return no rows → PaymentNotFoundError so the client cannot probe
  // installments outside its tenant or pay against archived plans.
  //
  // Note: payment_installments does NOT have a traveler_id column —
  // traveler_id lives on payment_plans.
  // maybeSingle so archived / missing rows do not surface raw PostgREST
  // PGRST116 — map to PaymentNotFoundError like the rest of the domain.
  const { data: existing, error: readErr } = await supabase
    .from("payment_installments")
    .select("amount_cents, status, payment_plans!inner(agency_id, archived_at)")
    .eq("id", input.installmentId)
    .eq("payment_plans.agency_id", input.agencyId)
    .is("payment_plans.archived_at", null)
    .maybeSingle()
  if (readErr) throw readErr
  const row = existing as { amount_cents: number; status: string } | null
  const amount = row?.amount_cents
  if (!amount) throw new PaymentNotFoundError("Installment not found.")

  // The read above is the authoritative agency + active-plan gate
  // (PostgREST applies embedded filters reliably on reads). Applying
  // the same embedded filter on an UPDATE is unreliable for mutations,
  // so the update trusts the installment id already verified. RLS is
  // the backstop for any direct write.
  //
  // Status is gated to `pending` so concurrent pay/cancel cannot
  // clobber a non-pending row. Zero matching rows → re-read for
  // idempotent already-paid success vs conflict.
  const { data: updated, error } = await supabase
    .from("payment_installments")
    .update({
      status: "paid",
      paid_at: input.paidAt,
      paid_amount_cents: amount,
      paid_method: input.paidMethod,
      receipt_url: input.receiptUrl,
      notes: input.notes,
    })
    .eq("id", input.installmentId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle()
  if (error) throw error
  if (updated) return

  // Zero-row update: re-read without the archived filter so we can
  // distinguish already-paid (idempotent success) from canceled /
  // archived-plan (conflict). Agency scope still applies.
  const { data: current, error: rereadErr } = await supabase
    .from("payment_installments")
    .select("status, payment_plans!inner(agency_id, archived_at)")
    .eq("id", input.installmentId)
    .eq("payment_plans.agency_id", input.agencyId)
    .maybeSingle()
  if (rereadErr) throw rereadErr
  if (!current) {
    throw new PaymentNotFoundError("Installment not found.")
  }

  type RereadRow = {
    status: string
    payment_plans:
      | { agency_id: string; archived_at: string | null }
      | { agency_id: string; archived_at: string | null }[]
      | null
  }
  const currentRow = current as RereadRow
  const plan = Array.isArray(currentRow.payment_plans)
    ? currentRow.payment_plans[0]
    : currentRow.payment_plans

  if (plan?.archived_at) {
    throw new PaymentConflictError("Payment plan is archived")
  }
  if (currentRow.status === "paid") {
    // Idempotent: concurrent double-click / retry after success.
    return
  }
  if (currentRow.status === "canceled") {
    throw new PaymentConflictError("Installment canceled")
  }
  throw new PaymentConflictError("Installment not pending")
}

// =============================================================================
// Cycle 3 — T25: reversibility (unmarkInstallmentAsPaid)
// =============================================================================
/**
 * Reverse an installment's paid status (T25 cycle 3).
 *
 * Behavior:
 * - Reads the installment with embedded `payment_plans.agency_id` +
 *   `payment_plans.archived_at IS NULL` so cross-agency ids and
 *   archived plans return no rows (404 path mirrors `updateInstallmentAsPaid`).
 * - Gates on `status='paid'` (pending/canceled → PaymentConflictError).
 * - Updates the row: `status='pending'`, nulls `paid_at`, `paid_method`,
 *   `paid_amount_cents`, `receipt_url`. The symmetric
 *   `chk_paid_installment_complete` CHECK accepts the new row because
 *   the pending arm covers `paid_* IS NULL`.
 * - Prepends an audit row to `notes`:
 *     `[revertido YYYY-MM-DD por user X — motivo: REASON]\n`
 *   The date is the São Paulo civil date (timezone-stable; mirrors the
 *   existing payment-collection serialization). The leading bracket and
 *   newline let other surfaces grep / parse the audit log.
 *
 * Idempotency: a second unmark on a now-pending row hits the read gate
 * (status != 'paid') and throws PaymentConflictError; that's the
 * expected behavior — re-running the UI's Estornar button is a no-op
 * that surfaces a conflict message rather than silently succeeding.
 */
export async function unmarkInstallmentAsPaid(
  input: UnmarkInstallmentAsPaidInput
): Promise<void> {
  const supabase = await createClient()

  // Cycle 3 — T25: the authoritative gate is the SECURITY DEFINER RPC
  // `unmark_installment_as_paid` (migration 20260810100009). It bundles:
  //   - auth.uid() present (42501)
  //   - p_user_id vs auth.uid() parity (42501)
  //   - installment found in the supplied agency (P0002)
  //   - agency_members membership (42501)
  //   - parent plan not archived (P0001)
  //   - installment status = 'paid' (P0001)
  // The previous implementation called .from('payment_installments').update(...)
  // directly, which bypassed every gate above and let any RLS-permitted
  // caller rewrite a paid row's metadata without a server-side lock. The
  // RPC replaces that path entirely.
  const { error } = await supabase.rpc("unmark_installment_as_paid", {
    p_installment_id: input.installmentId,
    p_agency_id: input.agencyId,
    p_user_id: input.revertedBy,
    p_reason: input.reason,
  })
  if (error) {
    // Map the RPC's errcode to a domain error so the action layer
    // surfaces a localized message via STATIC_ERRORS instead of the
    // raw Postgres code/message. The PG-code normalizer takes care
    // of the surface; the RPC handles the lock + audit prepend.
    const code = (error as { code?: string }).code
    const message = (error as { message?: string }).message ?? ""
    if (code === "42501") {
      throw new PaymentForbiddenError(message)
    }
    if (code === "P0002") {
      throw new PaymentNotFoundError("Installment not found.")
    }
    if (code === "P0001") {
      throw new PaymentConflictError(message)
    }
    throw error
  }
}
