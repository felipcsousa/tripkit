import { Panel } from "@/components/ui/panel"
import { OccupancyBar } from "@/components/ui/occupancy-bar"
import { MetricCard } from "@/components/metrics/metric-card"
import { CopyLinkButton } from "@/components/trips/copy-link-button"
import { TripStatusBadge } from "@/components/trips/trip-status-badge"
import { contactMethodLabel, lossReasonLabel, type ContactMethod } from "@/domains/leads"
import { getStats } from "@/domains/leads/services/submissions"
import { getTripMetrics } from "@/domains/leads/services/metrics"
import { formatBRLFromCents, formatDate, formatRelativeTime } from "@/lib/format"
import type { TripWithAgency } from "@/domains/trips"
import { OverviewNextSteps, OverviewMetrics } from "./OverviewSections"

export async function OverviewTab({ trip }: { trip: TripWithAgency }) {
  const [stats, metrics] = await Promise.all([
    getStats(trip.id),
    getTripMetrics(trip.id),
  ])
  const projectedRevenueCents = trip.total_spots * trip.price_per_person_cents
  const publicHref = `/f/${trip.agencies?.slug ?? trip.agency_id}/${trip.slug}`

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <OverviewNextSteps trip={trip} />
        <OverviewMetrics trip={trip} data={{ stats, metrics }} />
        <Panel flush bodyClassName="px-5 py-4 md:px-0">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MetricCard
              label="Booking"
              value={
                metrics.bookingConfirmed
                  ? `${metrics.bookingConfirmed.confirmed}/${metrics.bookingConfirmed.total}`
                  : "—"
              }
              helper="Reservas confirmadas"
            />
            <MetricCard
              label="Canal top"
              value={
                metrics.topContactMethod
                  ? contactMethodLabel(metrics.topContactMethod.method as ContactMethod)
                  : "—"
              }
              helper="Preferência de contato"
            />
            <MetricCard
              label="Perda nº 1"
              value={
                metrics.topLossReason ? lossReasonLabel(metrics.topLossReason.reason) : "—"
              }
              helper="Motivo mais frequente"
            />
          </div>
        </Panel>
      </div>

      {/* Status / progresso rail — replaces the old read-only "Detalhes" card that
          duplicated editable fields. Shows operational state, not editable data. */}
      <Panel title="Status da viagem" className="lg:sticky lg:top-20 lg:self-start">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <TripStatusBadge status={trip.status} />
            {trip.updated_at && (
              <span className="text-xs text-muted-foreground">
                {formatRelativeTime(trip.updated_at)}
              </span>
            )}
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Ocupação</p>
            <div className="mt-1.5">
              <OccupancyBar filled={stats.partySizeSum} total={trip.total_spots} />
            </div>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Receita prevista</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatBRLFromCents(projectedRevenueCents)}
            </p>
            <p className="text-xs text-muted-foreground">
              {trip.total_spots} vagas × {formatBRLFromCents(trip.price_per_person_cents)}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Link público</p>
            {trip.status === "draft" ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Disponível após publicar.
              </p>
            ) : (
              <div className="mt-1.5">
                <CopyLinkButton href={publicHref} className="w-full" />
              </div>
            )}
          </div>

          <dl className="space-y-1 border-t border-border-subtle pt-4 text-xs text-muted-foreground">
            <div className="flex justify-between">
              <dt>Criado em</dt>
              <dd className="tabular-nums text-foreground">{formatRelativeTime(trip.created_at)}</dd>
            </div>
            {trip.departure_date && (
              <div className="flex justify-between">
                <dt>Data de ida</dt>
                <dd className="tabular-nums text-foreground">{formatDate(trip.departure_date)}</dd>
              </div>
            )}
          </dl>
        </div>
      </Panel>
    </div>
  )
}