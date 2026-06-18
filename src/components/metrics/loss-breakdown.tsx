import { lossReasonLabel, type LossReason } from "@/domains/leads"

interface Props {
  breakdown: Array<{ reason: LossReason; count: number }>
}

export function LossBreakdown({ breakdown }: Props) {
  if (breakdown.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-surface-secondary px-6 py-10 text-center">
        <p className="text-sm font-medium text-foreground">Sem perdas registradas</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Quando você move leads para Perdido com motivo, a distribuição aparece aqui.
        </p>
      </div>
    )
  }
  const total = breakdown.reduce((acc, b) => acc + b.count, 0)
  return (
    <div className="space-y-2.5">
      {breakdown.map((b) => {
        const pct = Math.round((b.count / total) * 100)
        return (
          <div key={b.reason} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">{lossReasonLabel(b.reason)}</span>
              <span className="flex items-baseline gap-1.5 tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">{b.count}</span>
                <span aria-hidden="true">·</span>
                <span>{pct}%</span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-destructive/30"
                style={{ width: `${pct}%` }}
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${lossReasonLabel(b.reason)}: ${b.count}`}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}