import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { getStats } from "@/domains/leads/services/submissions"
import { getTripMetrics } from "@/domains/leads/services/metrics"
import { MetricCard } from "@/components/metrics/metric-card"
import { FunnelChart } from "@/components/metrics/funnel-chart"
import { contactMethodLabel, lossReasonLabel, type ContactMethod } from "@/domains/leads"
import Link_ from "next/link"
import { formatCurrency, formatDate } from "@/lib/format"

type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }

export async function OverviewTab({ trip }: { trip: TripWithAgency }) {
  const [stats, metrics] = await Promise.all([
    getStats(trip.id),
    getTripMetrics(trip.id),
  ])
  const occupancyPct = trip.total_spots > 0
    ? Math.min(100, Math.round((stats.partySizeSum / trip.total_spots) * 100))
    : 0

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Próximos passos</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {trip.status === "draft"
              ? "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto."
              : "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link_ href={`/trips/${trip.id}/form`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 md:min-h-9")}>
              Configurar formulário
            </Link_>
            <a href={`/f/${trip.agencies?.slug ?? trip.agency_id}/${trip.slug}`} target="_blank" rel="noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 md:min-h-9")}>
              Ver formulário
            </a>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Métricas</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Submissões</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{stats.total}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Fechados</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{stats.won}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ocupação</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{occupancyPct}%</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Receita</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">
                {formatCurrency(metrics.closedRevenueCents / 100)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Distribuição por status</h2>
          <p className="mt-1 text-xs text-muted-foreground">Onde estão seus leads agora</p>
          <div className="mt-4">
            <FunnelChart funnel={metrics.funnel} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard label="Receita" value={formatCurrency(metrics.closedRevenueCents / 100)} helper={`${stats.won} vendas`} />
          <MetricCard label="Pipeline orçado" value={formatCurrency(metrics.pipelineQuotedCents / 100)} helper="Em negociação" />
          <MetricCard label="Ticket médio" value={metrics.averageTicketCents === null ? "—" : formatCurrency(metrics.averageTicketCents / 100)} helper="Em vendas ganhas" />
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span><span className="text-muted-foreground">Booking: </span><span className="font-semibold tabular-nums">{metrics.bookingConfirmed ? `${metrics.bookingConfirmed.confirmed}/${metrics.bookingConfirmed.total}` : "—"}</span></span>
            <span><span className="text-muted-foreground">Canal top: </span><span className="font-semibold">{metrics.topContactMethod ? contactMethodLabel(metrics.topContactMethod.method as ContactMethod) : "—"}</span></span>
            <span><span className="text-muted-foreground">Perda nº 1: </span><span className="font-semibold">{metrics.topLossReason ? lossReasonLabel(metrics.topLossReason.reason) : "—"}</span></span>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Detalhes</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-muted-foreground">Destino</dt><dd className="font-medium">{trip.destination}</dd></div>
          <div><dt className="text-muted-foreground">Ida</dt><dd className="font-medium">{formatDate(trip.departure_date)}</dd></div>
          <div><dt className="text-muted-foreground">Volta</dt><dd className="font-medium">{formatDate(trip.return_date)}</dd></div>
          <div><dt className="text-muted-foreground">Vagas</dt><dd className="font-medium">{trip.total_spots}</dd></div>
          <div><dt className="text-muted-foreground">Valor por pessoa</dt><dd className="font-medium">{formatCurrency(trip.price_per_person_cents / 100)}</dd></div>
          <div><dt className="text-muted-foreground">Slug</dt><dd className="font-mono text-xs">{trip.slug}</dd></div>
        </dl>
      </div>
    </div>
  )
}
