import { SubmissionListItemSchema, submissionStatusEnum, type SubmissionListItem } from "@/domains/leads/schemas/submission"
import { InstallmentListItemSchema, type InstallmentListItem } from "@/domains/payments/schemas/installment"
import type {
  CustomerDetail360,
  CustomerDetail360Stats,
} from "@/domains/travelers/server"
import {
  deriveCustomerNextAction,
  type CustomerNextAction,
  type CustomerView,
} from "@/domains/travelers"
import type { SubmissionForDetailRow } from "@/domains/leads/repositories/submissions"
import type { LeadStageKey } from "@/domains/leads"
import type { ReceivableView } from "@/domains/payments"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"
import { tripGroupStatusSchema, type TripGroupStatus } from "@/domains/trips"

const TOP_SUBMISSIONS = 5
const TOP_INSTALLMENTS = 5

export type CustomerDetailTripView = TripSummaryView & {
  /**
   * Latest submission status for THIS trip from THIS customer (newest
   * by `submitted_at` desc). Drives the customer relationship badge
   * on the trips panel — distinct from `status` which is the trip
   * group's own lifecycle (capturing / departed / etc).
   *
   * `null` when the customer has no submission for the trip yet, or the
   * submission's status is unrecognized (defensive — keeps the badge
   * from rendering a wrong literal).
   */
  leadStatus: LeadStageKey | null
}

export interface CustomerDetail360ViewModel {
  customer: CustomerView
  stats: CustomerDetail360Stats
  recentSubmissions: SubmissionListItem[]
  upcomingInstallments: InstallmentListItem[]
  trips: CustomerDetailTripView[]
  /** Newest won submission without an active payment plan, or null. */
  wonWithoutPlan: CustomerDetail360["wonWithoutPlan"]
  /** Latest non-terminal (or latest any-status) submission, or null. */
  followUp: CustomerDetail360["followUp"]
  /** Resolved single operational next action, or null when none qualifies. */
  nextAction: CustomerNextAction | null
  hasMoreSubmissions: boolean
  hasMoreInstallments: boolean
}

export interface ToCustomerDetailViewModelArgs {
  detail: CustomerDetail360
  /**
   * Optional deterministic clock for the next-action derivation. Tests
   * inject a fixed date; production callers omit it and the adapter uses
   * `new Date()` inside the pure service.
   */
  now?: Date
}

function parseTripGroupStatus(value: string | null | undefined): TripGroupStatus | null {
  if (!value) return null
  return tripGroupStatusSchema.safeParse(value).data ?? null
}

/**
 * Defensive narrow from `string` to `LeadStageKey`. Same posture as
 * `parseTripGroupStatus`: a status that slips through the type system
 * (e.g. a future migration) renders as `null` upstream so the badge
 * shows nothing instead of a wrong literal.
 */
function isLeadStageKey(value: string): boolean {
  return submissionStatusEnum.safeParse(value).success
}
function toSubmissionListItem(row: SubmissionForDetailRow): SubmissionListItem | null {
  const tripGroup = row.trip_group
  const result = SubmissionListItemSchema.safeParse({
    id: row.id,
    tripGroupId: row.trip_group_id,
    tripName: tripGroup?.name ?? "",
    tripSlug: tripGroup?.slug ?? "",
    status: row.status,
    submittedAt: row.submitted_at,
    source: row.source,
  })
  return result.success ? result.data : null
}

function toInstallmentListItem(row: ReceivableView): InstallmentListItem | null {
  const trip = row.payment_plans?.trip_groups
  const result = InstallmentListItemSchema.safeParse({
    id: row.id,
    tripGroupId: trip?.id ?? "",
    tripName: trip?.name ?? "",
    paymentPlanId: row.payment_plan_id,
    position: row.position,
    dueDate: row.due_date,
    amountCents: row.amount_cents,
    effectiveStatus: row.effective_status,
    currency: row.payment_plans?.currency ?? "BRL",
    paidAmountCents: row.paid_amount_cents,
    paidAt: row.paid_at,
  })
  return result.success ? result.data : null
}

export function toCustomerDetailViewModel({
  detail,
  now,
}: ToCustomerDetailViewModelArgs): CustomerDetail360ViewModel {
  const recentSubmissions = detail.submissions
    .map(toSubmissionListItem)
    .filter((x): x is SubmissionListItem => x !== null)
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))
    .slice(0, TOP_SUBMISSIONS)

  const upcomingInstallments = detail.installments
    .map(toInstallmentListItem)
    .filter((x): x is InstallmentListItem => x !== null)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
    .slice(0, TOP_INSTALLMENTS)

  // Two-pass build for `tripsById`:
  //   1. pick the newest submission per trip_group (highest `submitted_at`)
  //      so `leadStatus` reflects the operator's *latest* interaction
  //      with this customer about this trip (used by the trips panel
  //      relationship badge — distinct from the trip's own `status`).
  //   2. assemble each trip view from the first available submission
  //      (joined trip_group columns are identical across submissions of
  //      the same trip_group). `status` falls back to null when missing
  //      or unrecognized so the trip badge renders "—" rather than a
  //      wrong literal; destination / total_spots fall back to "" / 0
  //      if the joined row is missing them (older schema). price is
  //      only forwarded when the joined row actually projects it.
  //      `leadStatus` is the same defensive null when the newest
  //      submission's status fails the lead-stage enum.
  const latestSubmissionByTripGroup = new Map<string, SubmissionForDetailRow>()
  for (const s of detail.submissions) {
    if (!s.trip_group) continue
    const current = latestSubmissionByTripGroup.get(s.trip_group.id)
    if (!current || current.submitted_at < s.submitted_at) {
      latestSubmissionByTripGroup.set(s.trip_group.id, s)
    }
  }

  const tripsById = new Map<string, CustomerDetailTripView>()
  for (const s of detail.submissions) {
    const tg = s.trip_group
    if (!tg) continue
    if (tripsById.has(tg.id)) continue
    const latest = latestSubmissionByTripGroup.get(tg.id)
    const leadStatus =
      latest && isLeadStageKey(latest.status) ? latest.status : null
    tripsById.set(tg.id, {
      id: tg.id,
      href: `/trips/${tg.id}`,
      name: tg.name,
      destination: tg.destination ?? "",
      departureDate: tg.departure_date ?? "",
      returnDate: tg.return_date ?? "",
      status: parseTripGroupStatus(tg.status),
      totalSpots: tg.total_spots ?? 0,
      // Capacity/revenue rollups aren't in the trip_group join; passing
      // null lets TripSummary hide the indicator instead of rendering
      // fabricated "0/X vagas" or "R$ 0".
      filledSpots: null,
      interestedCount: null,
      revenueCents: null,
      pricePerPersonCents: tg.price_per_person_cents ?? undefined,
      leadStatus,
    })
  }

  // Next-action derivation runs against the pure service. Stats already
  // expose overdue counters + amount; the customer view exposes status +
  // submission count + last activity. Targets come straight from the
  // loader (Task 2 / customer-detail) which ran the active-plan lookup
  // and follow-up pick. The adapter is the only place that turns the
  // raw detail shape into the locked single-CTA view-model contract.
  const nextAction = deriveCustomerNextAction({
    travelerId: detail.customer.id,
    overdueInstallmentsCount: detail.stats.overdueInstallmentsCount,
    overdueAmountCents: detail.stats.overdueAmountCents,
    customerStatus: detail.customer.status,
    submissionsCount: detail.stats.submissionsCount,
    lastActivityAt: detail.stats.lastActivityAt,
    wonWithoutPlan: detail.wonWithoutPlan,
    followUp: detail.followUp,
    ...(now !== undefined ? { now } : {}),
  })

  return {
    customer: detail.customer,
    stats: detail.stats,
    recentSubmissions,
    upcomingInstallments,
    trips: Array.from(tripsById.values()),
    wonWithoutPlan: detail.wonWithoutPlan,
    followUp: detail.followUp,
    nextAction,
    hasMoreSubmissions: detail.hasMoreSubmissions,
    hasMoreInstallments: detail.hasMoreInstallments,
  }
}
