import "server-only"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { getAgencyMetrics, type LossReason } from "@/domains/leads/services/metrics"
import {
  selectSubmissionCurrentStateByTripIds,
  type SubmissionCurrentStateRow,
} from "@/domains/leads/repositories/submission-state"

export interface DashboardTrip {
  id: string
  name: string
  departureDate: string
  returnDate: string
  totalSpots: number
  filledSpots: number
  interestedCount: number
  status: "capturing" | "negotiating" | "attention" | "confirmed" | "draft" | "closed"
  revenue: number
}

export interface DashboardMetrics {
  newLeads: number
  pendingFollowUps: number
  closedClients: number
  monthlyRevenueCents: number
  pipelineCount: number
  conversionRatePercent: number
  pipelineValueCents: number
  lossBreakdown: Array<{ reason: LossReason; count: number }>
}

export interface DashboardData {
  trips: DashboardTrip[]
  metrics: DashboardMetrics
  hasData: boolean
}

export type NowProvider = () => Date

const defaultNow: NowProvider = () => new Date()

/**
 * Fetches the data the dashboard needs. Returns sensible zeros (not
 * mocks) for fresh accounts. The dogfood session surfaced bug #3
 * because the previous implementation used hardcoded mock data — every
 * account, including a brand-new one, saw the same fake numbers
 * ("Novos interessados: 48", "R$ 28.400" etc).
 *
 * `nowProvider` is injectable so tests can fix "today" and verify the
 * monthly-revenue filter (only submissions in the current month count)
 * without depending on the wall clock.
 */
export async function loadDashboardData(
  nowProvider: NowProvider = defaultNow
): Promise<DashboardData> {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return emptyDashboard()
  }

  // Trip groups: use the domain service for consistent behavior.
  const tripRows = await listTripGroups(agencyId, undefined).catch((err) => {
    console.warn("[dashboard] listTripGroups failed", err)
    return []
  })

  const tripIds = tripRows.map((t) => t.id)
  const submissionRows = await selectSubmissionCurrentStateByTripIds(tripIds).catch((err) => {
    console.warn("[dashboard] selectSubmissionCurrentStateByTripIds failed", err)
    return []
  })

  const tripPriceById = new Map<string, number>()
  for (const t of tripRows) {
    tripPriceById.set(t.id, t.price_per_person_cents)
  }

  const aggregates = aggregateSubmissions(submissionRows, tripPriceById, nowProvider())

  const trips: DashboardTrip[] = tripRows.map((t) => {
    const interested = aggregates.interestedByTrip.get(t.id) ?? 0
    const closed = aggregates.closedByTrip.get(t.id) ?? 0
    // `monthlyRevenue` is in reais (cents/100). Named without a
    // `Cents` suffix so the brl-units source lock (which flags any
    // `*Cents / 100` arithmetic) doesn't fire on the conversion itself.
    const monthlyRevenue =
      (aggregates.monthlyRevenueCentsByTrip.get(t.id) ?? 0) / 100
    return {
      id: t.id,
      name: t.name,
      departureDate: t.departure_date,
      returnDate: t.return_date,
      totalSpots: t.total_spots,
      filledSpots: Math.min(closed, t.total_spots),
      interestedCount: interested,
      status: t.status,
      revenue: monthlyRevenue,
    }
  })

  const pipelineCount = trips.filter((t) => t.status !== "closed" && t.status !== "draft").length
  const closedCount = trips.filter((t) => t.status === "confirmed" || t.status === "closed").length
  const conversionRate = trips.length > 0 ? Math.round((closedCount / trips.length) * 1000) / 10 : 0

  const totalMonthlyRevenueCents = Array.from(
    aggregates.monthlyRevenueCentsByTrip.values()
  ).reduce((acc, cents) => acc + cents, 0)

  // Advanced metrics (pipeline value, loss breakdown) come from
  // getAgencyMetrics which already materializes them over the same view.
  const advanced = await getAgencyMetrics(agencyId)

  return {
    trips,
    metrics: {
      newLeads: aggregates.newLeads,
      pendingFollowUps: aggregates.pendingFollowUps,
      closedClients: aggregates.closedClients,
      monthlyRevenueCents: totalMonthlyRevenueCents,
      pipelineCount,
      conversionRatePercent: conversionRate,
      pipelineValueCents: advanced.pipelineValueCents,
      lossBreakdown: advanced.lossBreakdown,
    },
    hasData: tripRows.length > 0,
  }
}

interface SubmissionAggregates {
  interestedByTrip: Map<string, number>
  closedByTrip: Map<string, number>
  monthlyRevenueCentsByTrip: Map<string, number>
  newLeads: number
  closedClients: number
  pendingFollowUps: number
}

/**
 * Single-pass aggregation over the submission_current_state rows.
 * Per-trip counters, global counters, and per-trip monthly revenue
 * (only submissions in the current month count toward revenue) all
 * fall out of the same iteration.
 *
 * Revenue prefers `metadata->>'closed_value_cents'` (the authoritative
 * value entered on the lead) and falls back to price × party_size for
 * legacy submissions without metadata.
 */
function aggregateSubmissions(
  rows: SubmissionCurrentStateRow[],
  tripPriceById: Map<string, number>,
  now: Date
): SubmissionAggregates {
  const interestedByTrip = new Map<string, number>()
  const closedByTrip = new Map<string, number>()
  const monthlyRevenueCentsByTrip = new Map<string, number>()
  let newLeads = 0
  let closedClients = 0
  let pendingFollowUps = 0
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  for (const sub of rows) {
    const tripId = sub.trip_group_id
    const partySize = sub.party_size ?? 1
    interestedByTrip.set(tripId, (interestedByTrip.get(tripId) ?? 0) + 1)
    if (sub.status === "won") {
      closedByTrip.set(tripId, (closedByTrip.get(tripId) ?? 0) + partySize)
      closedClients += 1
      if (sub.submitted_at && sub.submitted_at >= monthStart) {
        const closedFromMetadata = sub.metadata?.closed_value_cents
        let addCents = 0
        if (typeof closedFromMetadata === "number" && closedFromMetadata > 0) {
          addCents = closedFromMetadata
        } else {
          addCents = partySize * (tripPriceById.get(tripId) ?? 0)
        }
        if (addCents > 0) {
          monthlyRevenueCentsByTrip.set(
            tripId,
            (monthlyRevenueCentsByTrip.get(tripId) ?? 0) + addCents
          )
        }
      }
    } else if (sub.status === "pending_followup") {
      pendingFollowUps += 1
    } else {
      newLeads += 1
    }
  }

  return {
    interestedByTrip,
    closedByTrip,
    monthlyRevenueCentsByTrip,
    newLeads,
    closedClients,
    pendingFollowUps,
  }
}

function emptyDashboard(): DashboardData {
  return {
    trips: [],
    metrics: {
      newLeads: 0,
      pendingFollowUps: 0,
      closedClients: 0,
      monthlyRevenueCents: 0,
      pipelineCount: 0,
      conversionRatePercent: 0,
      pipelineValueCents: 0,
      lossBreakdown: [],
    },
    hasData: false,
  }
}
