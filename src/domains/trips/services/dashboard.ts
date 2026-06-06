import "server-only"
import { createClient } from "@/integrations/supabase/server"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"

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
}

export interface DashboardData {
  trips: DashboardTrip[]
  metrics: DashboardMetrics
  hasData: boolean
}

/**
 * Fetches the data the dashboard needs. Returns sensible zeros (not
 * mocks) for fresh accounts. The dogfood session surfaced bug #3
 * because the previous implementation used hardcoded mock data —
 * every account, including a brand-new one, saw the same fake
 * numbers ("Novos interessados: 48", "R$ 28.400" etc).
 */
export async function loadDashboardData(): Promise<DashboardData> {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return emptyDashboard()
  }

  const supabase = await createClient()

  // Trip groups: use the domain service for consistent behavior.
  const tripRows = await listTripGroups(agencyId, undefined).catch(() => [])

  // Interested count per trip (sum of submissions for now).
  // Kept cheap: a single aggregation query. RLS limits to the agency.
  //
  // trip_submissions schema: trip_group_id (NOT trip_id), party_size, status,
  // submitted_at — there is no amount_cents column. Revenue is derived from
  // the trip's price_per_person_cents × closed submission party_size.
  const { data: submissionAgg } = await supabase
    .from("trip_submissions")
    .select("trip_group_id, status, party_size, submitted_at")
    .in(
      "trip_group_id",
      tripRows.length > 0 ? tripRows.map((t) => t.id) : ["00000000-0000-0000-0000-000000000000"]
    )

  const interestedByTrip = new Map<string, number>()
  const closedByTrip = new Map<string, number>()
  let newLeads = 0
  let closedClients = 0
  let pendingFollowUps = 0
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  interface SubmissionRow {
    trip_group_id: string
    status: string
    party_size: number | null
    submitted_at?: string
  }

  for (const raw of submissionAgg ?? []) {
    const sub = raw as SubmissionRow
    const tripId = sub.trip_group_id
    const status = sub.status
    const partySize = sub.party_size ?? 1
    interestedByTrip.set(tripId, (interestedByTrip.get(tripId) ?? 0) + 1)
    if (status === "closed" || status === "won") {
      closedByTrip.set(tripId, (closedByTrip.get(tripId) ?? 0) + partySize)
      closedClients += 1
    } else if (status === "pending_followup") {
      pendingFollowUps += 1
    } else {
      newLeads += 1
    }
  }

  const trips: DashboardTrip[] = tripRows.map((t) => {
    const interested = interestedByTrip.get(t.id) ?? 0
    const closed = closedByTrip.get(t.id) ?? 0
    // Revenue = price × pax, only counting submissions submitted this month.
    const monthlyClosed = (submissionAgg ?? []).reduce((acc, raw) => {
      const sub = raw as SubmissionRow
      if (
        (sub.status === "closed" || sub.status === "won") &&
        sub.trip_group_id === t.id &&
        sub.submitted_at &&
        sub.submitted_at >= monthStart
      ) {
        return acc + (sub.party_size ?? 1) * (t.price_per_person_cents ?? 0)
      }
      return acc
    }, 0)
    return {
      id: t.id,
      name: t.name,
      departureDate: t.departure_date,
      returnDate: t.return_date,
      totalSpots: t.total_spots,
      filledSpots: Math.min(closed, t.total_spots),
      interestedCount: interested,
      status: t.status,
      revenue: monthlyClosed / 100,
    }
  })

  const pipelineCount = trips.filter((t) => t.status !== "closed" && t.status !== "draft").length
  const closedCount = trips.filter((t) => t.status === "confirmed" || t.status === "closed").length
  const conversionRate = trips.length > 0 ? Math.round((closedCount / trips.length) * 1000) / 10 : 0

  return {
    trips,
    metrics: {
      newLeads,
      pendingFollowUps,
      closedClients,
      monthlyRevenueCents: trips.reduce((acc, t) => {
        // Aggregate total monthly revenue across all trips
        return acc + Math.round(t.revenue * 100)
      }, 0),
      pipelineCount,
      conversionRatePercent: conversionRate,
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
    },
    hasData: false,
  }
}
