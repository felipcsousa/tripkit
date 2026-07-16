import "server-only"
import { cache } from "react"
import {
  selectCustomersPageByAgency,
  selectTravelerAggregatesByAgency,
  getCustomerCountByAgency,
  selectCustomerDetailById,
  selectTravelerDisplayNameById,
} from "../repositories/customer-directory"
import { deriveCustomerStatus } from "../customer-status"
import type {
  CustomerAggregate,
  CustomerDetailView,
  CustomerPageOptions,
  CustomerRow,
  CustomerView,
  CustomersPageResult,
} from "../schemas/customer"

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

export function mergeCustomerRowsToViews(
  rows: CustomerRow[],
  aggregates: Record<string, CustomerAggregate>,
): CustomerView[] {
  const now = new Date()
  return rows.map((row) => toCustomerView(row, aggregates[row.id], now))
}

export const loadCustomersDirectory = cache(
  async (input: { agencyId: string; options?: CustomerPageOptions }): Promise<CustomersPageResult> => {
    const offset = input.options?.offset ?? 0
    const [rows, totalCount] = await Promise.all([
      selectCustomersPageByAgency(input.agencyId, input.options ?? {}),
      getCustomerCountByAgency(input.agencyId, input.options?.search),
    ])
    const aggregates = await selectTravelerAggregatesByAgency(
      input.agencyId,
      rows.map((r) => r.id),
    )
    const nextOffset = offset + rows.length < totalCount ? offset + rows.length : null
    return {
      rows: mergeCustomerRowsToViews(rows, aggregates),
      totalCount,
      nextOffset,
    }
  },
)

export const loadCustomerDetail = cache(
  async (travelerId: string, agencyId: string): Promise<CustomerDetailView | null> => {
    const row = await selectCustomerDetailById(travelerId, agencyId)
    if (!row) return null
    const aggregates = await selectTravelerAggregatesByAgency(agencyId, [travelerId])
    return { customer: toCustomerView(row, aggregates[row.id], new Date()) }
  },
)

export async function getTravelerDisplayName(
  agencyId: string,
  travelerId: string,
): Promise<string | null> {
  return selectTravelerDisplayNameById(travelerId, agencyId)
}
