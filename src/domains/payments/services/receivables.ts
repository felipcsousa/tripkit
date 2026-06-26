import type { ReceivableView } from "@/domains/payments/types"

/**
 * Receivables summary, computed from the unpaid installments already
 * loaded for a customer. The DB view
 * `payment_installments_with_status` is the source of truth for
 * `effective_status`; this helper just sums what the view returned.
 *
 * Returned shape:
 * - `activeCount` — installments that still need attention (pending +
 *   overdue), excluding paid and canceled.
 * - `overdueCount` — installments flagged overdue by the view.
 * - `unpaidAmountCents` — sum of `amount_cents` over the active set
 *   (pending + overdue), excluding paid and canceled.
 * - `overdueAmountCents` — sum of `amount_cents` over the overdue set.
 */
export interface ReceivablesSummary {
  activeCount: number
  overdueCount: number
  unpaidAmountCents: number
  overdueAmountCents: number
}

export function summarizeReceivables(
  installments: ReceivableView[],
): ReceivablesSummary {
  let activeCount = 0
  let overdueCount = 0
  let unpaidAmountCents = 0
  let overdueAmountCents = 0

  for (const inst of installments) {
    const status = inst.effective_status
    if (status === "paid" || status === "canceled") continue

    activeCount += 1
    unpaidAmountCents += inst.amount_cents
    if (status === "overdue") {
      overdueCount += 1
      overdueAmountCents += inst.amount_cents
    }
  }

  return {
    activeCount,
    overdueCount,
    unpaidAmountCents,
    overdueAmountCents,
  }
}