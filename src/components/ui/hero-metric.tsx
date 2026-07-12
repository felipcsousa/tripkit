import { cn } from "@/lib/utils"

type HeroMetricProps = {
  label: string
  value: string
  valueSuffix?: string
  context: React.ReactNode
  muted?: boolean
}

/**
 * The editorial hero metric block: small uppercase label, giant mono
 * value (with muted `,cc` suffix), Fraunces-italic context line.
 *
 * Compose CTAs and supporting stats as siblings around this component —
 * it renders ONLY the metric block, not the full section layout.
 */
export function HeroMetric({
  label,
  value,
  valueSuffix,
  context,
  muted = false,
}: HeroMetricProps) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </div>
      <div
        data-testid="hero-metric-value"
        className={cn(
          "mt-3 text-7xl font-medium leading-[0.95] tracking-[-0.04em] md:text-8xl",
          muted && "text-muted-foreground"
        )}
      >
        <span className="font-mono tabular-nums whitespace-nowrap">{value}</span>
        {valueSuffix ? (
          <span className="font-mono tabular-nums text-muted-foreground/60">{valueSuffix}</span>
        ) : null}
      </div>
      <div className="font-display mt-2 max-w-md text-lg italic text-muted-foreground">
        {context}
      </div>
    </div>
  )
}
