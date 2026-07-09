import { statusLabel, type LeadStage } from "@/domains/leads"
import { EmptyState } from "@/components/ui/empty-state"
import { Inbox } from "lucide-react"

/** Per-stage submission counts (key: lead stage, value: count). */
export type FunnelDatum = Record<LeadStage["key"] | string, number>

interface Props {
  funnel: FunnelDatum
}

const STAGE_ORDER: LeadStage["key"][] = ["new", "contacted", "negotiating", "won", "lost"]

export function FunnelChart({ funnel }: Props) {
  const max = Math.max(0, ...STAGE_ORDER.map((s) => funnel[s] ?? 0))
  const total = STAGE_ORDER.reduce((acc, s) => acc + (funnel[s] ?? 0), 0)
  if (total === 0) {
    return (
      <EmptyState
        icon={<Inbox className="size-4" />}
        title="Sem submissões nesta viagem"
        description="Quando o formulário público receber manifestações, a distribuição aparece aqui."
      />
    )
  }
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:gap-2">
      {STAGE_ORDER.map((stage) => {
        const count = funnel[stage] ?? 0
        const pct = max > 0 ? Math.round((count / max) * 100) : 0
        return (
          <div key={stage} className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{statusLabel(stage)}</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-foreground">{count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-foreground"
                style={{ width: `${pct}%` }}
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${statusLabel(stage)}: ${count}`}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}