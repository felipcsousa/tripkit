import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { Database } from "@/integrations/supabase/types"
import type { ReceivableView } from "@/domains/payments/types"
import { PaymentNotFoundError } from "@/domains/payments/errors"

export type PaymentInstallmentRow =
  Database["public"]["Tables"]["payment_installments"]["Row"]
export type PaymentInstallmentWithStatus =
  Database["public"]["Views"]["payment_installments_with_status"]["Row"]

export async function selectInstallmentsForAgency(
  agencyId: string,
  filters: {
    status?: "pending" | "paid" | "canceled" | "overdue"
    tripGroupId?: string
    dateFrom?: string
    dateTo?: string
  } = {}
): Promise<ReceivableView[]> {
  const supabase = await createClient()
  let query = supabase
    .from("payment_installments_with_status")
    .select(
      "*, payment_plans!inner(id, submission_id, total_cents, currency, payment_method, agency_id, trip_groups(id, name), travelers(id, full_name))"
    )
    .eq("payment_plans.agency_id", agencyId)
    .is("payment_plans.archived_at", null)
    .order("due_date", { ascending: true })

  if (filters.status) {
    query = query.eq("effective_status", filters.status)
  }
  if (filters.tripGroupId) {
    query = query.eq("payment_plans.trip_group_id", filters.tripGroupId)
  }
  if (filters.dateFrom) {
    query = query.gte("due_date", filters.dateFrom)
  }
  if (filters.dateTo) {
    query = query.lte("due_date", filters.dateTo)
  }

  const { data, error } = await query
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
      "*, payment_plans!inner(id, traveler_id, submission_id, total_cents, currency, payment_method, agency_id, trip_groups!inner(id, name, agency_id), travelers(id, full_name))"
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
  // Read the installment with the parent plan's agency_id, scoping the lookup
  // to the caller's agency as defense-in-depth on top of RLS. Cross-agency
  // installment ids return no rows and surface as PaymentNotFoundError so
  // the client cannot probe the existence of installments outside its
  // tenant.
  //
  // Note: payment_installments does NOT have a traveler_id column —
  // traveler_id lives on payment_plans. The previous code shipped
  // `.select("amount_cents, traveler_id, ...")` which would fail at
  // runtime with 42703 ("column payment_installments.traveler_id does
  // not exist"). Drop the bad column and the unused return value (no
  // caller reads it after the YAGNI removal of the traveler cache-tag
  // invalidator).
  const { data: existing, error: readErr } = await supabase
    .from("payment_installments")
    .select("amount_cents, payment_plans!inner(agency_id)")
    .eq("id", input.installmentId)
    .eq("payment_plans.agency_id", input.agencyId)
    .single()
  if (readErr) throw readErr
  const row = existing as { amount_cents: number } | null
  const amount = row?.amount_cents
  if (!amount) throw new PaymentNotFoundError("Installment not found.")

  // The read above is the authoritative agency gate: it scoped the
  // lookup with `.eq("payment_plans!inner(agency_id)", agencyId)` via a
  // SELECT (PostgREST reliably applies embedded filters on reads), and a
  // cross-agency id returns no row → PaymentNotFoundError. Applying the
  // same embedded filter on an UPDATE is unreliable for mutations, so the
  // update trusts the installment id that was already read + verified.
  // RLS on payment_installments is the backstop for any direct write.
  const { error } = await supabase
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
  if (error) throw error
}
