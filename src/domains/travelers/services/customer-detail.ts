import "server-only"
import {
  selectCustomerDetailById,
  selectTravelerAggregatesByAgency,
} from "../repositories/customer-directory"
import { selectSubmissionsForTraveler, type SubmissionForDetailRow } from "@/domains/leads/repositories/submissions"
import { selectUnpaidInstallmentsForTraveler } from "@/domains/payments/repositories/payment-installments"
import { summarizeReceivables, type ReceivableView } from "@/domains/payments"
import { deriveCustomerStatus } from "../customer-status"
import type { CustomerAggregate, CustomerRow, CustomerView } from "../schemas/customer"

export interface CustomerDetail360Stats {
  submissionsCount: number
  wonCount: number
  lifetimeRevenueCents: number
  activeInstallmentsCount: number
  overdueInstallmentsCount: number
  overdueAmountCents: number
  unpaidAmountCents: number
  lastActivityAt: string | null
}

export interface CustomerDetail360 {
  customer: CustomerView
  submissions: SubmissionForDetailRow[]
  installments: ReceivableView[]
  stats: CustomerDetail360Stats
  hasMoreSubmissions: boolean
  hasMoreInstallments: boolean
}

function toCustomerView(
  row: CustomerRow,
  agg: CustomerAggregate | undefined,
  now: Date,
): CustomerView {
  const status = deriveCustomerStatus(
    {
      createdAt: row.created_at,
      wonCount: agg?.won_count ?? 0,
      lifetimeRevenueCents: agg?.paid_revenue_cents ?? 0,
      activeTrip: null,
    },
    now,
  )
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    agencyId: row.agency_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    submissionsCount: agg?.submissions_count ?? 0,
    wonCount: agg?.won_count ?? 0,
    lifetimeRevenueCents: agg?.paid_revenue_cents ?? 0,
    lastActivityAt: agg?.last_activity_at ?? null,
    status,
  }
}

export async function loadCustomerFullDetail(
  agencyId: string,
  travelerId: string,
  today: Date = new Date(),
): Promise<CustomerDetail360 | null> {
  const FETCH_LIMIT = 50

  const [row, aggregates, submissionsRaw, installmentsRaw] = await Promise.all([
    selectCustomerDetailById(travelerId, agencyId),
    selectTravelerAggregatesByAgency(agencyId, [travelerId]),
    selectSubmissionsForTraveler(agencyId, travelerId, { limit: FETCH_LIMIT + 1 }),
    selectUnpaidInstallmentsForTraveler(agencyId, travelerId, { limit: FETCH_LIMIT + 1 }),
  ])
  if (!row) return null

  const hasMoreSubmissions = submissionsRaw.length > FETCH_LIMIT
  const hasMoreInstallments = installmentsRaw.length > FETCH_LIMIT
  const submissions = hasMoreSubmissions ? submissionsRaw.slice(0, FETCH_LIMIT) : submissionsRaw
  const installments = hasMoreInstallments ? installmentsRaw.slice(0, FETCH_LIMIT) : installmentsRaw

  const agg = aggregates[travelerId]
  // Payments-domain aggregation lives in src/domains/payments now.
  // We still prefer the aggregate's paid_revenue_cents for
  // lifetimeRevenueCents (the aggregate is a server-side rollup; the
  // compute here only sees the rows we fetched). The other counters
  // (activeCount, overdueCount, unpaidAmountCents, overdueAmountCents)
  // come from summarizeReceivables.
  const receivables = summarizeReceivables(installments)

  return {
    customer: toCustomerView(row, agg, today),
    submissions,
    installments,
    hasMoreSubmissions,
    hasMoreInstallments,
    stats: {
      submissionsCount: agg?.submissions_count ?? 0,
      wonCount: agg?.won_count ?? 0,
      lifetimeRevenueCents: agg?.paid_revenue_cents ?? 0,
      activeInstallmentsCount: receivables.activeCount,
      overdueInstallmentsCount: receivables.overdueCount,
      overdueAmountCents: receivables.overdueAmountCents,
      unpaidAmountCents: receivables.unpaidAmountCents,
      lastActivityAt: agg?.last_activity_at ?? null,
    },
  }
}