import "server-only"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import {
  selectAgencyCurrentState,
  type CurrentStateRow,
} from "@/domains/leads/repositories/current-state"
import { LOSS_REASON_VALUES } from "@/domains/leads/schemas/status-extras"
import type { LossReason } from "@/domains/leads/schemas/status-extras"
import { selectInstallmentsForAgency } from "@/domains/payments/repositories/payment-installments"
import { selectWonSubmissionsWithoutActivePlan } from "@/domains/payments/repositories/payment-plans"
import type { ReceivableView } from "@/domains/payments/types"
import { formatLocalDate } from "@/lib/format"

export interface DashboardTrip {
  id: string
  name: string
  destination: string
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
  closedPax: number
  monthlyRevenueCents: number
  revenueLast30dCents: number
  pipelineCount: number
  publishedCount: number
  leadConversionRate: number | null
  pipelineValueCents: number
  lossBreakdown: Array<{ reason: LossReason; count: number }>
  /**
   * Submissions whose status is `contacted`, `negotiating`, or `won`.
   * Drives `M4_firstQualifiedLead` in the operational-onboarding
   * module. `won` is included because a won submission is a qualified
   * submission that was then closed (the cascade in §4.2 of the spec).
   */
  qualifiedCount: number
}

export interface DashboardDeepLinkTarget {
  tripId: string
  submissionId: string
}

/**
 * Per-milestone deep-link targets. When a target is set for a lead-
 * related milestone, the operational-onboarding next-action (and the
 * milestone's own href) carries `?submission=<id>` so the operator
 * lands directly on the right submission with the drawer open. When
 * unset, the href falls back to the trip-level submissions list.
 *
 * Each field is independent — an agency may have a `firstCapturedLead`
 * but no `firstWonLead` yet (the milestones come in order).
 */
export interface DashboardDeepLinkTargets {
  firstCapturedLead?: DashboardDeepLinkTarget
  firstQualifiedLead?: DashboardDeepLinkTarget
  firstWonLead?: DashboardDeepLinkTarget
  firstPaymentPlan?: DashboardDeepLinkTarget
}

export interface DashboardData {
  trips: DashboardTrip[]
  metrics: DashboardMetrics
  upcomingInstallments: ReceivableView[]
  wonWithoutPlanCount: number
  isFirstRun: boolean
  /**
   * Shape (b) of the spec's `M6_firstPaymentPlan` signal: true once
   * the agency has closed at least one lead and has no
   * won-without-plan submissions outstanding. Per spec §4.3 we prefer
   * the simple boolean over writing a fresh `hasAnyActivePlan` query.
   */
  firstPlanCreated: boolean
  /**
   * Newest qualifying submission id + trip id for each lead-related
   * operational milestone. Drives the `?submission=` query param on
   * the dashboard's next-action deep link. `loadDashboardData` always
   * populates this; callers that compose `DashboardData` by hand
   * (e.g. test fixtures using `as unknown as DashboardData`) may
   * omit it — `buildOperationalOnboarding` falls back to the
   * trip-level submission list when no targets are available.
   */
  deepLinkTargets?: DashboardDeepLinkTargets
}

export type NowProvider = () => Date

const defaultNow: NowProvider = () => new Date()

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

const INTERESTED_STATUSES = new Set(["new", "contacted", "negotiating", "pending_followup"])
const ACTIVE_LEAD_STATUSES = new Set(["new", "contacted", "negotiating"])
const QUALIFIED_STATUSES = new Set(["contacted", "negotiating", "won"])

function isPublishedTrip(status: string): boolean {
  return status !== "draft"
}

/**
 * Pick the newest submission (by `submitted_at`) that matches a predicate.
 * Used to populate `deepLinkTargets` so the dashboard's next-action deep
 * link lands the operator on the most recently relevant lead.
 */
function pickNewestQualifyingSubmission(
  submissions: CurrentStateRow[],
  predicate: (status: string) => boolean
): CurrentStateRow | null {
  let newest: CurrentStateRow | null = null
  for (const sub of submissions) {
    if (!predicate(sub.status)) continue
    if (
      newest === null ||
      (sub.submitted_at ?? "") > (newest.submitted_at ?? "")
    ) {
      newest = sub
    }
  }
  return newest
}

/**
 * Build the per-milestone `deepLinkTargets` from submissions already
 * loaded. Each milestone's predicate mirrors the cascade in
 * `buildOperationalOnboarding` so a target only appears when the
 * milestone could actually be current.
 */
function buildDeepLinkTargets(
  submissions: CurrentStateRow[],
  wonWithoutPlan: { id: string; trip_group_id: string }[]
): DashboardDeepLinkTargets {
  const targets: DashboardDeepLinkTargets = {}

  // "Captured" covers both fresh (new/pending_followup) and won
  // leads (a won lead is a captured lead that was closed).
  const captured = pickNewestQualifyingSubmission(submissions, (s) =>
    ["new", "pending_followup", "contacted", "negotiating", "won"].includes(s)
  )
  if (captured) {
    targets.firstCapturedLead = {
      tripId: captured.trip_group_id,
      submissionId: captured.submission_id,
    }
  }

  // "Qualified" is contacted, negotiating, or won (per the existing
  // QUALIFIED_STATUSES constant in this module).
  const qualified = pickNewestQualifyingSubmission(submissions, (s) =>
    ["contacted", "negotiating", "won"].includes(s)
  )
  if (qualified) {
    targets.firstQualifiedLead = {
      tripId: qualified.trip_group_id,
      submissionId: qualified.submission_id,
    }
  }

  // "Won" submissions only.
  const won = pickNewestQualifyingSubmission(submissions, (s) => s === "won")
  if (won) {
    targets.firstWonLead = {
      tripId: won.trip_group_id,
      submissionId: won.submission_id,
    }
  }

  // First outstanding payment plan target — the newest won submission
  // that does NOT already have an active plan (same order as
  // `wonWithoutPlanCount`).
  const firstUnplanned = wonWithoutPlan[0]
  if (firstUnplanned) {
    targets.firstPaymentPlan = {
      tripId: firstUnplanned.trip_group_id,
      submissionId: firstUnplanned.id,
    }
  }

  return targets
}

function readNumber(metadata: Record<string, unknown> | null, key: string): number {
  if (!metadata) return 0
  const v = metadata[key]
  return typeof v === "number" && Number.isFinite(v) ? v : 0
}

function readLossReason(metadata: Record<string, unknown> | null): LossReason | null {
  if (!metadata) return null
  const v = metadata.loss_reason
  return typeof v === "string" && (LOSS_REASON_VALUES as readonly string[]).includes(v)
    ? (v as LossReason)
    : null
}

/**
 * Shared revenue computation for won submissions. Prefers
 * `metadata.closed_value_cents` (the authoritative value entered on the
 * lead) and falls back to `partySize × tripPrice` for legacy rows.
 * Used by BOTH the monthly and 30-day windows so they never disagree.
 */
function computeWonRevenueCents(
  metadata: Record<string, unknown> | null,
  partySize: number,
  tripPriceCents: number
): number {
  const closedFromMetadata = metadata?.closed_value_cents
  if (typeof closedFromMetadata === "number" && closedFromMetadata > 0) {
    return closedFromMetadata
  }
  return partySize * tripPriceCents
}

/**
 * Single-pass aggregation over ALL agency submissions. Computes per-trip
 * aggregates (for the displayed trips) and agency-wide metrics (pipeline
 * value, loss breakdown, 30-day conversion/revenue) in one iteration.
 *
 * The `displayedTripIds` set restricts per-trip map updates to only the
 * trips shown on the dashboard, while global counters cover every
 * submission in the agency.
 */
function aggregateAgencySubmissions(
  rows: CurrentStateRow[],
  tripPriceById: Map<string, number>,
  displayedTripIds: Set<string>,
  now: Date
) {
  const interestedByTrip = new Map<string, number>()
  const closedByTrip = new Map<string, number>()
  const revenueCentsByTrip = new Map<string, number>()

  let newLeads = 0
  let closedPax = 0
  let pendingFollowUps = 0
  let qualifiedCount = 0
  let monthlyRevenueCents = 0

  let pipelineValueCents = 0
  let revenueLast30dCents = 0
  let wonLast30d = 0
  let totalLast30d = 0
  const lossCounts = new Map<LossReason, number>()

  const thirtyDaysAgoISO = new Date(now.getTime() - THIRTY_DAYS_MS).toISOString()
  const currentMonth = formatLocalDate(now).slice(0, 7)

  for (const sub of rows) {
    const tripId = sub.trip_group_id
    const partySize = sub.party_size ?? 1
    const isDisplayed = displayedTripIds.has(tripId)

    if (isDisplayed && INTERESTED_STATUSES.has(sub.status)) {
      interestedByTrip.set(tripId, (interestedByTrip.get(tripId) ?? 0) + 1)
    }

    if (sub.status === "won") {
      if (isDisplayed) {
        closedByTrip.set(tripId, (closedByTrip.get(tripId) ?? 0) + partySize)
      }
      closedPax += partySize

      const addCents = computeWonRevenueCents(
        sub.metadata,
        partySize,
        tripPriceById.get(tripId) ?? 0
      )

      if (addCents > 0) {
        if (isDisplayed) {
          revenueCentsByTrip.set(
            tripId,
            (revenueCentsByTrip.get(tripId) ?? 0) + addCents
          )
        }
        const activityDate = sub.last_transition_at ?? sub.submitted_at
        if (activityDate) {
          const d = new Date(activityDate)
          if (
            !Number.isNaN(d.getTime()) &&
            formatLocalDate(d).slice(0, 7) === currentMonth
          ) {
            monthlyRevenueCents += addCents
          }
        }
      }
    } else if (sub.status === "pending_followup") {
      pendingFollowUps += 1
    } else if (ACTIVE_LEAD_STATUSES.has(sub.status)) {
      newLeads += 1
    }

    if (QUALIFIED_STATUSES.has(sub.status)) {
      qualifiedCount += 1
    }

    if (sub.status === "negotiating") {
      pipelineValueCents += readNumber(sub.metadata, "quoted_value_cents")
    }

    const activityDate = sub.last_transition_at ?? sub.submitted_at
    if (activityDate && activityDate >= thirtyDaysAgoISO) {
      totalLast30d += 1
      if (sub.status === "won") {
        wonLast30d += 1
        revenueLast30dCents += computeWonRevenueCents(
          sub.metadata,
          partySize,
          tripPriceById.get(tripId) ?? 0
        )
      }
      if (sub.status === "lost") {
        const reason = readLossReason(sub.metadata)
        if (reason) lossCounts.set(reason, (lossCounts.get(reason) ?? 0) + 1)
      }
    }
  }

  const lossBreakdown = Array.from(lossCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)

  return {
    interestedByTrip,
    closedByTrip,
    revenueCentsByTrip,
    newLeads,
    closedPax,
    pendingFollowUps,
    qualifiedCount,
    monthlyRevenueCents,
    pipelineValueCents,
    revenueLast30dCents,
    leadConversionRate: totalLast30d > 0 ? wonLast30d / totalLast30d : null,
    lossBreakdown,
  }
}

export async function loadDashboardData(
  nowProvider: NowProvider = defaultNow
): Promise<DashboardData> {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return emptyDashboard()
  }

  // `wonWithoutPlanLoaded` captures whether the won-without-plan query
  // actually returned. The `.catch` below would otherwise hand back `[]`,
  // which would make `firstPlanCreated` flip to `true` whenever the
  // query failed AND closedPax >= 1 (a false positive: we don't know
  // whether plans exist). Using `.then(ok)` to flip the flag before
  // any downstream consumer reads it closes the loop without
  // affecting parallelism (the four promises still resolve in
  // parallel; the `.then` is microtask-scoped).
  let wonWithoutPlanLoaded = false
  const [tripRows, allSubmissions, upcomingInstallments, wonWithoutPlan] = await Promise.all([
    listTripGroups(agencyId, undefined).catch((err) => {
      console.warn("[dashboard] listTripGroups failed", err)
      return []
    }),
    selectAgencyCurrentState(agencyId).catch((err) => {
      console.warn("[dashboard] selectAgencyCurrentState failed", err)
      return []
    }),
    selectInstallmentsForAgency(agencyId, { status: "pending" }).catch((err) => {
      console.warn("[dashboard] selectInstallmentsForAgency failed", err)
      return [] as ReceivableView[]
    }),
    selectWonSubmissionsWithoutActivePlan(agencyId, { limit: 50 })
      .then((rows) => {
        wonWithoutPlanLoaded = true
        return rows
      })
      .catch((err) => {
        console.warn("[dashboard] selectWonSubmissionsWithoutActivePlan failed", err)
        return []
      }),
  ])

  const displayedTripIds = new Set(tripRows.map((t) => t.id))
  const tripPriceById = new Map<string, number>()
  for (const t of tripRows) {
    tripPriceById.set(t.id, t.price_per_person_cents)
  }

  const now = nowProvider()
  const agg = aggregateAgencySubmissions(
    allSubmissions as CurrentStateRow[],
    tripPriceById,
    displayedTripIds,
    now
  )

  const trips: DashboardTrip[] = tripRows.map((t) => {
    const interested = agg.interestedByTrip.get(t.id) ?? 0
    const closed = agg.closedByTrip.get(t.id) ?? 0
    const lifetimeRevenue = agg.revenueCentsByTrip.get(t.id) ?? 0
    return {
      id: t.id,
      name: t.name,
      destination: t.destination,
      departureDate: t.departure_date,
      returnDate: t.return_date,
      totalSpots: t.total_spots,
      filledSpots: Math.min(closed, t.total_spots),
      interestedCount: interested,
      status: t.status,
      revenue: lifetimeRevenue / 100,
    }
  })

  const pipelineCount = trips.filter((t) => isPublishedTrip(t.status) && t.status !== "closed").length
  const publishedCount = trips.filter((t) => isPublishedTrip(t.status)).length

  return {
    trips,
    metrics: {
      newLeads: agg.newLeads,
      pendingFollowUps: agg.pendingFollowUps,
      closedPax: agg.closedPax,
      monthlyRevenueCents: agg.monthlyRevenueCents,
      revenueLast30dCents: agg.revenueLast30dCents,
      pipelineCount,
      publishedCount,
      leadConversionRate: agg.leadConversionRate,
      pipelineValueCents: agg.pipelineValueCents,
      lossBreakdown: agg.lossBreakdown,
      qualifiedCount: agg.qualifiedCount,
    },
    upcomingInstallments,
    wonWithoutPlanCount: wonWithoutPlan.length,
    isFirstRun: pipelineCount === 0 && agg.newLeads === 0 && agg.pendingFollowUps === 0 && agg.closedPax === 0,
    firstPlanCreated:
      wonWithoutPlanLoaded && agg.closedPax >= 1 && wonWithoutPlan.length === 0,
    deepLinkTargets: buildDeepLinkTargets(
      allSubmissions as CurrentStateRow[],
      wonWithoutPlan
    ),
  }
}

function emptyDashboard(): DashboardData {
  return {
    trips: [],
    metrics: {
      newLeads: 0,
      pendingFollowUps: 0,
      closedPax: 0,
      monthlyRevenueCents: 0,
      revenueLast30dCents: 0,
      pipelineCount: 0,
      publishedCount: 0,
      leadConversionRate: null,
      pipelineValueCents: 0,
      lossBreakdown: [],
      qualifiedCount: 0,
    },
    upcomingInstallments: [],
    wonWithoutPlanCount: 0,
    isFirstRun: true,
    firstPlanCreated: false,
    deepLinkTargets: {},
  }
}
