import { Panel } from "@/components/ui/panel"
import { MetricCard } from "@/components/metrics/metric-card"
import { LossBreakdown } from "@/components/metrics/loss-breakdown"
import { formatBRLFromCents } from "@/lib/format"
import type { LossReason } from "@/domains/leads"

interface Props {
  pipelineValueCents: number
  revenueLast30dCents: number
  conversionRate: number | null
  lossBreakdown: Array<{ reason: LossReason; count: number }>
}

function brl(cents: number) {
  return formatBRLFromCents(cents)
}

export function AdvancedMetrics({
  pipelineValueCents,
  revenueLast30dCents,
  conversionRate,
  lossBreakdown,
}: Props) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="Pipeline"
          value={brl(pipelineValueCents)}
          helper={pipelineValueCents === 0 ? "Nenhuma negociação aberta" : "Em negociação"}
        />
        <MetricCard
          label="Receita"
          value={brl(revenueLast30dCents)}
          helper={revenueLast30dCents === 0 ? "Nenhuma venda confirmada" : "Últimos 30 dias"}
        />
        <MetricCard
          label="Conversão"
          value={conversionRate === null ? "—" : `${Math.round(conversionRate * 100)}%`}
          helper={conversionRate === null ? "Sem leads no período" : "won / total (30d)"}
        />
      </div>
      <Panel title="Perdas">
        <LossBreakdown breakdown={lossBreakdown} />
      </Panel>
    </div>
  )
}
