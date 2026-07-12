import * as React from "react"
import { HeroMetric } from "@/components/ui/hero-metric"
import type { ReceivablesPeriod } from "@/domains/payments"

export type ReceivablesSupportingStat = {
  label: string
  value: string
  sub: string
}

export function buildReceivablesHeroLabel(
  period: ReceivablesPeriod,
  monthName: string,
): string {
  if (period === "next30") return "A receber nos próximos 30 dias"
  if (period === "all") return "A receber (cronograma)"
  return `A receber este mês · ${monthName}`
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
            <div className="text-sm font-medium text-muted-foreground whitespace-nowrap">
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
