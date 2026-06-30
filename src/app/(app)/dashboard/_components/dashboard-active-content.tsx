import { Panel } from "@/components/ui/panel"
import { PanelActionLink } from "@/components/ui/panel-action-link"
import { StaggerReveal, StaggerRevealItem } from "@/components/ui/stagger-reveal"
import { MetricCards } from "@/components/dashboard/metric-cards"
import { AdvancedMetrics } from "@/components/dashboard/advanced-metrics"
import { GroupsTable } from "@/components/dashboard/groups-table"
import { Pipeline } from "@/components/dashboard/pipeline"
import { PaymentsTable } from "@/components/dashboard/payments-table"
import type { DashboardData } from "@/domains/dashboard"

export function DashboardActiveContent({ data }: { data: DashboardData }) {
  const { trips, metrics } = data

  return (
    <StaggerReveal className="space-y-6 md:space-y-8">
      <StaggerRevealItem>
        <MetricCards metrics={metrics} />
      </StaggerRevealItem>

      <StaggerRevealItem>
        <AdvancedMetrics
          pipelineValueCents={metrics.pipelineValueCents}
          revenueLast30dCents={metrics.revenueLast30dCents}
          conversionRate={metrics.leadConversionRate}
          lossBreakdown={metrics.lossBreakdown}
        />
      </StaggerRevealItem>

      <StaggerRevealItem>
        <div className="grid gap-6 lg:grid-cols-3">
          <Panel
            title="Grupos ativos"
            counter={trips.length}
            action={<PanelActionLink href="/trips">Ver todos</PanelActionLink>}
            className="lg:col-span-2"
          >
            <GroupsTable trips={trips} />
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
      </StaggerRevealItem>

      <StaggerRevealItem>
        <Panel
          title="Recebíveis"
          action={<PanelActionLink href="/receivables">Ver todos</PanelActionLink>}
        >
          <PaymentsTable installments={data.upcomingInstallments} />
        </Panel>
      </StaggerRevealItem>
    </StaggerReveal>
  )
}