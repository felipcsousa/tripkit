import Link from "next/link"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type SupportingStat = {
  label: string
  value: string
  sub?: string
}

type DashboardHeroMetricProps = {
  label: string
  value: string
  valueSuffix?: string
  context: React.ReactNode
  darkActionLabel: string
  darkActionHref: string
  linkLabel: string
  linkHref: string
  supportingStats: SupportingStat[]
  muted?: boolean
}

export function DashboardHeroMetric({
  label,
  value,
  valueSuffix,
  context,
  darkActionLabel,
  darkActionHref,
  linkLabel,
  linkHref,
  supportingStats,
  muted = false,
}: DashboardHeroMetricProps) {
  return (
    <div className="grid grid-cols-1 gap-8 py-8 md:grid-cols-[1.4fr_1fr] md:gap-12 md:py-10">
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {label}
        </div>
        <div className={cn(
          "mt-3 text-7xl font-medium leading-[0.95] tracking-[-0.04em] md:text-8xl",
          muted && "text-muted-foreground"
        )}>
          <span className={cn("font-mono", muted && "text-muted-foreground")}>{value}</span>
          {valueSuffix ? (
            <span className="font-mono text-muted-foreground/60">{valueSuffix}</span>
          ) : null}
        </div>
        <div className="font-display mt-2 max-w-md text-lg italic text-muted-foreground">
          {context}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="dark" render={<Link href={darkActionHref} />}>
            {darkActionLabel}
          </Button>
          <Button variant="link" render={<Link href={linkHref} />}>
            {linkLabel}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-6 pt-2">
        {supportingStats.map((stat) => (
          <div key={stat.label}>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {stat.label}
            </div>
            <div className="font-mono mt-1 text-3xl font-medium">{stat.value}</div>
            {stat.sub ? (
              <div className="mt-1 text-xs text-muted-foreground">{stat.sub}</div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}
