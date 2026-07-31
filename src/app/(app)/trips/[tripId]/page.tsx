import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { getStats } from "@/domains/leads/services/submissions"
import { getTripMetrics } from "@/domains/leads/services/metrics"
import {
  LEAD_STAGES,
  lossReasonLabel,
} from "@/domains/leads"
import { tripGroupStatusLabel, publicTripHref } from "@/domains/trips"
import { TripSummaryTab } from "./_components/trip-summary-tab"

export default async function TripOverviewPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()

  const [stats, metrics] = await Promise.all([
    getStats(tripId),
    getTripMetrics(tripId, trip.price_per_person_cents),
  ])

  const projectedRevenueCents = trip.total_spots * trip.price_per_person_cents
  const perdidosCount = metrics.funnel["lost"] ?? 0
  const perdidosMotivoLabel = metrics.topLossReason
    ? lossReasonLabel(metrics.topLossReason.reason)
    : null

  const distribution = LEAD_STAGES.map((stage) => ({
    label: stage.label,
    count: metrics.funnel[stage.key] ?? 0,
    revenueCents: stage.isWon ? metrics.closedRevenueCents : undefined,
    motivo:
      stage.isLost && perdidosMotivoLabel ? perdidosMotivoLabel : undefined,
  }))

  const publicHref = publicTripHref(trip)

  return (
    <TripSummaryTab
      tripName={trip.name}
      destination={trip.destination}
      statusLabel={tripGroupStatusLabel(trip.status)}
      status={trip.status}
      totalSpots={trip.total_spots}
      slotsFilled={stats.partySizeSum}
      pricePerPersonCents={trip.price_per_person_cents}
      projectedRevenueCents={projectedRevenueCents}
      closedRevenueCents={metrics.closedRevenueCents}
      perdidosCount={perdidosCount}
      perdidosMotivoLabel={perdidosMotivoLabel}
      distribution={distribution}
      publicHref={publicHref}
      submissionsHref={`/trips/${tripId}/submissions?status=lost`}
    />
  )
}
