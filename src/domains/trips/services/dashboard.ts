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
  const { data: submissionAgg } = await supabase
    .from("trip_submissions")
    .select("trip_id, status, amount_cents")
    .in(
      "trip_id",
      tripRows.length > 0 ? tripRows.map((t) => t.id) : ["00000000-0000-0000-0000-000000000000"]
    )

  const interestedByTrip = new Map<string, number>()
  const closedByTrip = new Map<string, number>()
  const revenueByTrip = new Map<string, number>()
  let newLeads = 0
  let closedClients = 0
  let pendingFollowUps = 0
  let monthlyRevenueCents = 0
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  interface SubmissionRow {
    trip_id: string
    status: string
    amount_cents: number | null
    created_at?: string
  }

  for (const raw of submissionAgg ?? []) {
    const sub = raw as SubmissionRow
    const tripId = sub.trip_id
    const status = sub.status
    const amount = sub.amount_cents ?? 0
    interestedByTrip.set(tripId, (interestedByTrip.get(tripId) ?? 0) + 1)
    if (status === "closed") {
      closedByTrip.set(tripId, (closedByTrip.get(tripId) ?? 0) + 1)
      closedClients += 1
    } else if (status === "pending_followup") {
      pendingFollowUps += 1
    } else {
      newLeads += 1
    }
    if (sub.created_at && sub.created_at >= monthStart) {
      monthlyRevenueCents += amount
    }
    revenueByTrip.set(tripId, (revenueByTrip.get(tripId) ?? 0) + amount)
  }

  const trips: DashboardTrip[] = tripRows.map((t) => {
    const interested = interestedByTrip.get(t.id) ?? 0
    const closed = closedByTrip.get(t.id) ?? 0
    return {
      id: t.id,
      name: t.name,
      departureDate: t.departure_date,
      returnDate: t.return_date,
      totalSpots: t.total_spots,
      filledSpots: Math.min(closed, t.total_spots),
      status: t.status,
      revenue: (revenueByTrip.get(t.id) ?? 0) / 100,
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
      monthlyRevenueCents,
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
