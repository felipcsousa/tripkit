import { Panel } from "@/components/ui/panel"
import { MetricCard } from "@/components/metrics/metric-card"
import { FunnelChart } from "@/components/metrics/funnel-chart"
import { CopyLinkButton } from "@/components/trips/copy-link-button"
import { publicTripHref, type TripWithAgency } from "@/domains/trips"
import type { TripMetrics } from "@/domains/leads/services/metrics"
import type { getStats } from "@/domains/leads/services/submissions"
import { formatBRLFromCents } from "@/lib/format"

interface NextStepsProps {
  trip: TripWithAgency
}

export function OverviewNextSteps({ trip }: NextStepsProps) {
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

/** Derived data for the overview's operational sections. */
export interface OverviewData {
  stats: Awaited<ReturnType<typeof getStats>>
  metrics: TripMetrics
}

/**
 * Consolidated props for `OverviewNextSteps` and `OverviewMetrics`. Both
 * sections are always rendered together from the same call site with
 * the same `trip` + `OverviewData`, so we collapse to one prop shape to
 * avoid drifting.
 */
interface MetricsProps {
  trip: TripWithAgency
  data: OverviewData
}

export function OverviewMetrics({ trip, data }: MetricsProps) {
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
        <MetricCard
          label="Ocupação"
          value={`${occupancyPct}%`}
          helper={`${stats.partySizeSum} de ${trip.total_spots} vagas`}
        />
        <MetricCard
          label="Receita"
          value={formatBRLFromCents(metrics.closedRevenueCents)}
          helper={`${stats.won} vendas`}
        />
        <MetricCard
          label="Pipeline orçado"
          value={formatBRLFromCents(metrics.pipelineQuotedCents)}
          helper="Em negociação"
        />
      </div>
    </>
  )
}