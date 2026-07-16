import type { Database } from "@/integrations/supabase/types"

export type PaymentInstallmentStatus =
  Database["public"]["Enums"]["payment_installment_status"]

export type ReceivableEffectiveStatus =
  | "pending"
  | "paid"
  | "overdue"
  | "canceled"

export interface ReceivableTripGroup {
  id: string
  name: string
}

export interface ReceivableTraveler {
  id: string
  full_name: string
  /**
   * E.164 or Brazilian-formatted phone from `travelers.phone`. Optional
   * because some older select projections may not include it; the
   * WhatsApp collection composer requires it.
   */
  phone?: string | null
}

export interface ReceivablePaymentPlan {
  id: string
  submission_id: string
  total_cents: number
  currency: string
  payment_method: Database["public"]["Enums"]["payment_method"]
  trip_groups: ReceivableTripGroup | null
  travelers: ReceivableTraveler | null
}

export interface ReceivableView {
  id: string
  payment_plan_id: string
  position: number
  amount_cents: number
  paid_amount_cents: number | null
  paid_at: string | null
  paid_method: Database["public"]["Enums"]["payment_method"] | null
  due_date: string
  effective_status: ReceivableEffectiveStatus
  status: PaymentInstallmentStatus
  notes: string | null
  receipt_url: string | null
  payment_plans: ReceivablePaymentPlan | null
}

export interface ReceivablesKpis {
  toReceiveThisMonthCents: number
  overdueCents: number
  receivedThisMonthCents: number
  totalContractedCents: number
  pendingCount: number
  overdueCount: number
}
