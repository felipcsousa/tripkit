import { formatLocalDate } from "@/lib/format"
import type { ReceivableView, ReceivablesKpis } from "@/domains/payments/types"

export function computeKpis(
  receivables: ReceivableView[],
  today: Date = new Date()
): ReceivablesKpis {
  let toReceiveThisMonthCents = 0
  let overdueCents = 0
  let receivedThisMonthCents = 0
  let pendingCount = 0
  let overdueCount = 0

  const contractedPlanIds = new Set<string>()
  let totalContractedCents = 0

  const currentMonth = formatLocalDate(today).slice(0, 7)

  for (const r of receivables) {
    const amount = r.amount_cents
    const paidAmount = r.paid_amount_cents ?? 0

    if (r.effective_status === "paid") {
      if (r.paid_at) {
        const paidDate = new Date(r.paid_at)
        if (
          !Number.isNaN(paidDate.getTime()) &&
          formatLocalDate(paidDate).slice(0, 7) === currentMonth
        ) {
          receivedThisMonthCents += paidAmount
        }
      }
    } else if (r.effective_status === "overdue") {
      overdueCents += amount
      overdueCount++
    } else if (
      r.effective_status === "pending" &&
      r.due_date.slice(0, 7) === currentMonth
    ) {
      toReceiveThisMonthCents += amount
      pendingCount++
    }

    if (r.position === 1 && r.payment_plans) {
      const planId = r.payment_plans.id
      if (!contractedPlanIds.has(planId)) {
        contractedPlanIds.add(planId)
        totalContractedCents += r.payment_plans.total_cents
      }
    }
  }

  return {
    toReceiveThisMonthCents,
    overdueCents,
    receivedThisMonthCents,
    totalContractedCents,
    pendingCount,
    overdueCount,
  }
}
