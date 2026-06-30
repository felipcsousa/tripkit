import { Users } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"
import { formatBRLFromCents } from "@/lib/format"

interface PipelineProps {
  pipelineCount: number
  pipelineValueCents: number
  newLeads: number
  leadConversionRate: number | null
}

export function Pipeline({
  pipelineCount,
  pipelineValueCents,
  newLeads,
  leadConversionRate,
}: PipelineProps) {
  const hasActivity = pipelineCount > 0 || newLeads > 0 || pipelineValueCents > 0

  if (!hasActivity) {
    return (
      <EmptyState
        icon={<Users className="size-4" />}
        title="Sem leads ativos"
        description="O pipeline consolidado aparece assim que você tiver leads ativos."
      />
    )
  }

  return (
    <div>
      <div className="space-y-3">
        <PipelineStat
          label="Em negociação"
          value={formatBRLFromCents(pipelineValueCents)}
        />
        <PipelineStat
          label="Interessados ativos"
          value={String(newLeads)}
        />
        <PipelineStat
          label="Viagens no pipeline"
          value={String(pipelineCount)}
        />
      </div>
      <ConversionRow leadConversionRate={leadConversionRate} />
    </div>
  )
}

function PipelineStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold tabular-nums text-foreground">{value}</span>
    </div>
  )
}

function ConversionRow({ leadConversionRate }: { leadConversionRate: number | null }) {
  const conversionPct =
    leadConversionRate !== null
      ? `${(leadConversionRate * 100).toFixed(1).replace(".", ",")}%`
      : "—"

  return (
    <div className="mt-4 flex items-baseline justify-between border-t border-border-subtle pt-3">
      <span className="text-xs text-muted-foreground">
        Conversão (won / total)
      </span>
      <span className="text-sm font-semibold tabular-nums text-foreground">
        {conversionPct}
      </span>
    </div>
  )
}
