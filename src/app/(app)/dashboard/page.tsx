import Link from "next/link"
import { CalendarDays, ChevronDown, Plus, Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import { PanelActionLink } from "@/components/ui/panel-action-link"
import { PageHeader } from "@/components/layouts/page-header"
import { MetricCards } from "@/components/dashboard/metric-cards"
import { AdvancedMetrics } from "@/components/dashboard/advanced-metrics"
import { GroupsTable } from "@/components/dashboard/groups-table"
import { Pipeline } from "@/components/dashboard/pipeline"
import { PaymentsTable } from "@/components/dashboard/payments-table"
import { loadDashboardData } from "@/domains/trips/services/dashboard"
import { toTripSummaryViewsFromDashboardTrips } from "@/components/trips/trip-summary-adapters"

export default async function DashboardPage() {
  const { trips, metrics } = await loadDashboardData()
  const totalPipelineCount = metrics.pipelineCount
  const tripViews = toTripSummaryViewsFromDashboardTrips(trips)
  // Pre-compute the percent -> fraction conversion so the JSX reads as
  // a clean props table and the brl-units lock doesn't false-positive
  // on the `*Cents {...}` / `... / 100` adjacency.
  const conversionRateFraction =
    metrics.conversionRatePercent != null ? metrics.conversionRatePercent / 100 : null

  const headerDescription =
    trips.length === 0
      ? "Comece criando sua primeira viagem para captar viajantes."
      : `${trips.length} ${trips.length === 1 ? "viagem ativa" : "viagens ativas"} no momento.`

  const primaryAction = (
    <Button render={<Link href="/trips/new" />}>
      <Plus />
      Criar viagem
    </Button>
  )

  const secondaryAction = (
    <Button
      render={<Link href="/trips" />}
      variant="ghost"
      size="icon-lg"
      className="hidden md:inline-flex"
      aria-label="Ver viagens em captação"
    >
      <Bell className="size-[18px] stroke-[1.75]" />
    </Button>
  )

  const meta = (
    <div className="flex">
      <Button variant="outline">
        <CalendarDays />
        {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        <ChevronDown />
      </Button>
    </div>
  )

  return (
    <div className="space-y-6 md:space-y-7">
      <PageHeader
        title="Visão geral"
        description={headerDescription}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
        meta={meta}
      />

      <MetricCards metrics={metrics} />

      <AdvancedMetrics
        pipelineValueCents={metrics.pipelineValueCents}
        revenueLast30dCents={metrics.monthlyRevenueCents}
        conversionRate={conversionRateFraction}
        lossBreakdown={metrics.lossBreakdown}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel
          title="Grupos ativos"
          counter={trips.length}
          action={<PanelActionLink href="/trips">Ver todos</PanelActionLink>}
          className="lg:col-span-3"
        >
          <GroupsTable trips={tripViews} />
        </Panel>
        <Panel
          title="Pipeline consolidado"
          counter={totalPipelineCount}
          action={
            <PanelActionLink href="/dashboard/pipeline" disabled>
              Ver detalhes
            </PanelActionLink>
          }
          className="lg:col-span-2"
        >
          <Pipeline conversionRate={metrics.conversionRatePercent} />
        </Panel>
      </div>

      <Panel
        title="Recebimentos"
        action={<PanelActionLink href="/recebimentos">Ver todos</PanelActionLink>}
      >
        <PaymentsTable monthlyRevenueCents={metrics.monthlyRevenueCents} />
      </Panel>
    </div>
  )
}
