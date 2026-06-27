import { Panel } from "@/components/ui/panel"
import { PanelActionLink } from "@/components/ui/panel-action-link"
import { MetricCards } from "@/components/dashboard/metric-cards"
import { AdvancedMetrics } from "@/components/dashboard/advanced-metrics"
import { GroupsTable } from "@/components/dashboard/groups-table"
import { Pipeline } from "@/components/dashboard/pipeline"
import { PaymentsTable } from "@/components/dashboard/payments-table"
import type { DashboardData } from "@/domains/dashboard"
import { toTripSummaryViewsFromDashboardTrips } from "@/components/trips/trip-summary-adapters"

export function DashboardActiveContent({ data }: { data: DashboardData }) {
  const { trips, metrics } = data
  const tripViews = toTripSummaryViewsFromDashboardTrips(trips)

  return (
    <>
      <MetricCards metrics={metrics} />

      <AdvancedMetrics
        pipelineValueCents={metrics.pipelineValueCents}
        revenueLast30dCents={metrics.revenueLast30dCents}
        conversionRate={metrics.leadConversionRate}
        lossBreakdown={metrics.lossBreakdown}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title="Grupos ativos"
          counter={trips.length}
          action={<PanelActionLink href="/trips">Ver todos</PanelActionLink>}
          className="lg:col-span-2"
        >
          <GroupsTable trips={tripViews} />
        </Panel>
        <Panel
          title="Pipeline consolidado"
          counter={metrics.pipelineCount}
        >
          <Pipeline
            pipelineCount={metrics.pipelineCount}
            pipelineValueCents={metrics.pipelineValueCents}
            newLeads={metrics.newLeads}
            leadConversionRate={metrics.leadConversionRate}
          />
        </Panel>
      </div>

      <Panel
        title="Recebimentos"
        action={<PanelActionLink href="/recebimentos">Ver todos</PanelActionLink>}
      >
        <PaymentsTable monthlyRevenueCents={metrics.monthlyRevenueCents} />
      </Panel>
    </>
  )
}