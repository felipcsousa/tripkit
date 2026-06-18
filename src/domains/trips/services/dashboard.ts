import "server-only"
import { createClient } from "@/integrations/supabase/server"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { getAgencyMetrics, type LossReason } from "@/domains/leads/services/metrics"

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

  const supabase = await createClient()

  // Trip groups: use the domain service for consistent behavior.
  const tripRows = await listTripGroups(agencyId, undefined).catch(() => [])

  // Precompute per-trip price for O(1) lookup in the aggregation loop.
  const tripPriceById = new Map<string, number>()
  for (const t of tripRows) {
    tripPriceById.set(t.id, t.price_per_person_cents)
  }

  // submission_current_state is a view over trip_submissions joined with
  // the latest submission_status_history row. The raw trip_submissions
  // table has no metadata column — the view is the only way to read the
  // authoritative closed_value_cents / quoted_value_cents / loss_reason
  // without a second round-trip. RLS is inherited via security_invoker.
  const { data: submissionAgg } = await supabase
    .from("submission_current_state")
    .select("trip_group_id, status, party_size, submitted_at, metadata")
    .in(
      "trip_group_id",
      tripRows.length > 0 ? tripRows.map((t) => t.id) : ["00000000-0000-0000-0000-000000000000"]
    )

  const interestedByTrip = new Map<string, number>()
  const closedByTrip = new Map<string, number>()
  const monthlyRevenueCentsByTrip = new Map<string, number>()
  let newLeads = 0
  let closedClients = 0
  let pendingFollowUps = 0

  const now = nowProvider()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  interface SubmissionRow {
    trip_group_id: string
    status: string
    party_size: number | null
    submitted_at?: string
    metadata: Record<string, unknown> | null
  }

  // Single pass: per-trip counters, global counters, and per-trip
  // monthly revenue (when the submission is won AND in the current
  // month) all fall out of the same iteration.
  //
  // Revenue prefers metadata->>'closed_value_cents' (the authoritative
  // value entered on the lead) and falls back to price × party_size for
  // legacy submissions without metadata. Submissions use status='won';
  // status='closed' is a trip_groups value, not a submission value.
  for (const raw of submissionAgg ?? []) {
    const sub = raw as SubmissionRow
    const tripId = sub.trip_group_id
    const status = sub.status
    const partySize = sub.party_size ?? 1
    interestedByTrip.set(tripId, (interestedByTrip.get(tripId) ?? 0) + 1)
    if (status === "won") {
      closedByTrip.set(tripId, (closedByTrip.get(tripId) ?? 0) + partySize)
      closedClients += 1
      if (sub.submitted_at && sub.submitted_at >= monthStart) {
        const closedFromMetadata = sub.metadata?.closed_value_cents
        let addCents = 0
        if (typeof closedFromMetadata === "number" && closedFromMetadata > 0) {
          addCents = closedFromMetadata
        } else {
          const priceCents = tripPriceById.get(tripId) ?? 0
          addCents = partySize * priceCents
        }
        if (addCents > 0) {
          monthlyRevenueCentsByTrip.set(
            tripId,
            (monthlyRevenueCentsByTrip.get(tripId) ?? 0) + addCents
          )
        }
      }
    } else if (status === "pending_followup") {
      pendingFollowUps += 1
    } else {
      newLeads += 1
    }
  }

  const trips: DashboardTrip[] = tripRows.map((t) => {
    const interested = interestedByTrip.get(t.id) ?? 0
    const closed = closedByTrip.get(t.id) ?? 0
    const monthlyCents = monthlyRevenueCentsByTrip.get(t.id) ?? 0
    return {
      id: t.id,
      name: t.name,
      departureDate: t.departure_date,
      returnDate: t.return_date,
      totalSpots: t.total_spots,
      filledSpots: Math.min(closed, t.total_spots),
      interestedCount: interested,
      status: t.status,
      revenue: monthlyCents / 100,
    }
  })

  const pipelineCount = trips.filter((t) => t.status !== "closed" && t.status !== "draft").length
  const closedCount = trips.filter((t) => t.status === "confirmed" || t.status === "closed").length
  const conversionRate = trips.length > 0 ? Math.round((closedCount / trips.length) * 1000) / 10 : 0

  const totalMonthlyRevenueCents = Array.from(
    monthlyRevenueCentsByTrip.values()
  ).reduce((acc, cents) => acc + cents, 0)

  // Advanced metrics (pipeline value, loss breakdown) come from
  // getAgencyMetrics which already materializes them over the same view.
  const advanced = await getAgencyMetrics(agencyId)

  return {
    trips,
    metrics: {
      newLeads,
      pendingFollowUps,
      closedClients,
      monthlyRevenueCents: totalMonthlyRevenueCents,
      pipelineCount,
      conversionRatePercent: conversionRate,
      pipelineValueCents: advanced.pipelineValueCents,
      lossBreakdown: advanced.lossBreakdown,
    },
    hasData: tripRows.length > 0,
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
