import { cn } from "@/lib/utils"

interface OccupancyBarProps {
  /** How many spots are taken (interested or confirmed — caller decides semantics). */
  filled: number
  /** Total capacity. */
  total: number
  className?: string
}

/**
 * Compact occupancy indicator: a thin track + fill, with "filled / total · pct%"
 * label. The fill clamps to 100% when `filled` exceeds `total`.
 *
 * When `total` is 0/missing, renders "Vagas não definidas" instead of a bar
 * (a 0% bar would mislead — the trip has no capacity set yet).
 */
export function OccupancyBar({ filled, total, className }: OccupancyBarProps) {
  if (!total || total <= 0) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        Vagas não definidas
      </p>
    )
  }

  const pct = Math.min(100, Math.round((filled / total) * 100))
  const clampedFilled = Math.min(filled, total)

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="tabular-nums text-foreground">
          <span className="font-semibold">{filled}</span>
          <span className="text-muted-foreground"> / {total}</span>
        </span>
        <span className="tabular-nums text-muted-foreground">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={clampedFilled}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label="Ocupação"
        className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-progress-track"
      >
        <div
          data-slot="occupancy-fill"
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
