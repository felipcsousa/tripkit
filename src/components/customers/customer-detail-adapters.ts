import { SubmissionListItemSchema, type SubmissionListItem } from "@/domains/leads/schemas/submission"
import { InstallmentListItemSchema, type InstallmentListItem } from "@/domains/payments/schemas/installment"
import { tripGroupStatusSchema } from "@/domains/trips"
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
import type { ReceivableView } from "@/domains/payments"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"
import type { TripGroupStatus } from "@/domains/trips"

const TOP_SUBMISSIONS = 5
const TOP_INSTALLMENTS = 5

export type CustomerDetailTripView = TripSummaryView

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

  // Trips panel is derived from the submissions already on `detail`: each
  // submission carries the joined trip_group columns the repo selected
  // (name, slug, departure_date, return_date, status, destination,
  // total_spots, price_per_person_cents). We forward them to TripSummary
  // instead of inventing hardcoded "draft"/""/0 values. status falls
  // back to null when missing or unrecognized so the badge renders "—"
  // rather than a wrong literal; destination / total_spots fall back to
  // "" / 0 if the joined row is missing them (older schema). price is
  // only forwarded when the joined row actually projects it.
  const tripsById = new Map<string, CustomerDetailTripView>()
  for (const s of detail.submissions) {
    const tg = s.trip_group
    if (!tg) continue
    if (tripsById.has(tg.id)) continue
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
