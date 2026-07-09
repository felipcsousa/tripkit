import { cn } from "@/lib/utils"
import { MonoText } from "@/components/ui/mono-text"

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
 * Fill uses structural ink (`bg-foreground`), not Passport Yellow — design.md
 * Passport Yellow Rule (create CTAs only).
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
        <span className="text-foreground">
          <MonoText className="font-semibold">{filled}</MonoText>
          <MonoText className="text-muted-foreground"> / {total}</MonoText>
        </span>
        <MonoText className="text-muted-foreground">{pct}%</MonoText>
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
          className="h-full rounded-full bg-foreground transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
