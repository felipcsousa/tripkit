import * as React from "react"
import { HeroMetric } from "@/components/ui/hero-metric"

export type ReceivablesSupportingStat = {
  label: string
  value: string
  sub: string
}

interface ReceivablesHeroProps {
  label: string
  value: string
  valueSuffix?: string
  context: React.ReactNode
  supportingStats: ReceivablesSupportingStat[]
  muted?: boolean
}

export function ReceivablesHero({
  label,
  value,
  valueSuffix,
  context,
  supportingStats,
  muted = false,
}: ReceivablesHeroProps) {
  return (
    <section className="border-t border-border-hairline py-8 md:py-10">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12">
        <HeroMetric
          label={label}
          value={value}
          valueSuffix={valueSuffix}
          context={context}
          muted={muted}
        />
        {supportingStats.map((stat) => (
          <div key={stat.label} className="md:pt-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {stat.label}
            </div>
            <div className="font-mono mt-2 text-3xl font-medium text-muted-foreground">
              {stat.value}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">{stat.sub}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
