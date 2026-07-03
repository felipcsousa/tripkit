import * as React from "react"
import { cn } from "@/lib/utils"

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
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {label}
          </div>
          <div className={cn(
            "font-mono mt-3 text-7xl font-medium leading-[0.95] tracking-[-0.04em] md:text-8xl",
            muted && "text-muted-foreground"
          )}>
            {value}
            {valueSuffix && (
              <span className={cn(!muted && "text-muted-foreground")}>{valueSuffix}</span>
            )}
          </div>
          <div className="font-display mt-3 max-w-md text-lg italic text-muted-foreground">
            {context}
          </div>
        </div>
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
