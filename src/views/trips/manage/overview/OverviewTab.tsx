import { Panel } from "@/components/ui/panel"
import { OccupancyBar } from "@/components/ui/occupancy-bar"
import { FunnelChart } from "@/components/metrics/funnel-chart"
import { CopyLinkButton } from "@/components/trips/copy-link-button"
import { TripStatusBadge } from "@/components/trips/trip-status-badge"
import { contactMethodLabel, lossReasonLabel, type ContactMethod } from "@/domains/leads"
import { getStats } from "@/domains/leads/services/submissions"
import { getTripMetrics, type TripMetrics } from "@/domains/leads/services/metrics"
import { formatBRLFromCents, formatDate, formatRelativeTime } from "@/lib/format"
import { publicTripHref, type TripWithAgency } from "@/domains/trips"

interface MetricTileProps {
  label: string
  value: string
  helper?: string
}

/**
 * Recede-tone metric tile (per `design.md` §2 Warm Muted +
 * §4 Tonal layering). Used by all five metric occurrences on the
 * Overview tab: Ocupação, Receita, Pipeline orçado, Canal top,
 * Perda nº 1. The tile never paints with yellow (`bg-primary` is
 * reserved for the single primary CTA on a screen) and never wraps
 * in a `bg-card` Panel (Panel is reserved for genuinely contained
 * units). The value carries the locked mono+tabular-nums pair
 * (mono rule per `design.md` §3).
 */
function MetricTile({ label, value, helper }: MetricTileProps) {
  return (
    <div
      data-testid="metric-tile"
      className="rounded-xl border border-border-subtle bg-muted/30 p-5"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      <p
        data-testid="metric-tile-value"
        className="mt-2 text-2xl font-semibold tabular-nums text-foreground font-mono"
      >
        {value}
      </p>
      {helper && (
        <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
      )}
    </div>
  )
}

interface OverviewData {
  stats: Awaited<ReturnType<typeof getStats>>
  metrics: TripMetrics
}

function OverviewNextStepsInline({ trip }: { trip: TripWithAgency }) {
  const publicHref = publicTripHref(trip)
  const description =
    trip.status === "draft"
      ? "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto."
      : "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse."

  return (
    <Panel title="Próximos passos" bodyClassName="space-y-4">
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-wrap gap-2">
        <CopyLinkButton href={publicHref} />
        <a
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted md:min-h-9"
        >
          Ver formulário
        </a>
      </div>
    </Panel>
  )
}

function OverviewMetricsInline({
  trip,
  data,
}: {
  trip: TripWithAgency
  data: OverviewData
}) {
  const { stats, metrics } = data
  const occupancyPct =
    trip.total_spots > 0
      ? Math.min(100, Math.round((stats.partySizeSum / trip.total_spots) * 100))
      : 0

  return (
    <>
      <Panel title="Distribuição por status" description="Onde estão seus interessados agora">
        <FunnelChart funnel={metrics.funnel} />
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile
          label="Ocupação"
          value={`${occupancyPct}%`}
          helper={`${stats.partySizeSum} de ${trip.total_spots} vagas`}
        />
        <MetricTile
          label="Receita"
          value={formatBRLFromCents(metrics.closedRevenueCents)}
          helper={`${stats.won} vendas`}
        />
        <MetricTile
          label="Pipeline orçado"
          value={formatBRLFromCents(metrics.pipelineQuotedCents)}
          helper="Em negociação"
        />
      </div>
    </>
  )
}

export async function OverviewTab({ trip }: { trip: TripWithAgency }) {
  const [stats, metrics] = await Promise.all([
    getStats(trip.id),
    getTripMetrics(trip.id, trip.price_per_person_cents),
  ])
  const projectedRevenueCents = trip.total_spots * trip.price_per_person_cents
  // Build the public form href through the canonical `publicTripHref`
  // helper. The helper enforces a single error policy (throws when
  // `agencies.slug` is missing) instead of falling back to the raw
  // `agency_id` UUID, which would produce malformed URLs that no
  // route handler accepts (`src/domains/trips/urls.ts`).
  const publicHref = publicTripHref(trip)

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <OverviewNextStepsInline trip={trip} />
        <OverviewMetricsInline trip={trip} data={{ stats, metrics }} />
        <Panel flush bodyClassName="px-5 py-4 md:px-0">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MetricTile
              label="Canal top"
              value={
                metrics.topContactMethod
                  ? contactMethodLabel(metrics.topContactMethod.method as ContactMethod)
                  : "—"
              }
              helper="Preferência de contato"
            />
            <MetricTile
              label="Perda nº 1"
              value={
                metrics.topLossReason ? lossReasonLabel(metrics.topLossReason.reason) : "—"
              }
              helper="Motivo mais frequente"
            />
          </div>
        </Panel>
      </div>

      {/* Status / progresso rail — replaces the old read-only "Editar" card that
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
