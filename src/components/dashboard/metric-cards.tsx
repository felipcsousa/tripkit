import { UserPlus, Clock, UserCheck, DollarSign, TrendingUp, TrendingDown } from "lucide-react"

import { mockMetrics, type MockMetric } from "@/lib/mock-data"

const iconMap: Record<string, React.ElementType> = {
  "Novos interessados": UserPlus,
  "Follow-ups pendentes": Clock,
  "Clientes fechados": UserCheck,
  "Recebimentos no mês": DollarSign,
}

function MetricCard({ metric }: { metric: MockMetric }) {
  const Icon = iconMap[metric.label] ?? DollarSign
  const deltaIsPositive = metric.deltaType === "positive"
  return (
    <div className="rounded-2xl bg-card p-5">
      <div className="flex items-start justify-between">
        <span className="text-[13px] text-muted-foreground">{metric.label}</span>
        <div className="flex size-8 items-center justify-center rounded-md text-muted-foreground">
          <Icon className="size-[18px] stroke-[1.75]" />
        </div>
      </div>
      <p className="mt-3 text-[1.625rem] font-bold leading-7 tracking-tight tabular-nums text-foreground">
        {metric.value}
      </p>
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {deltaIsPositive ? (
          <TrendingUp className="size-3 stroke-[2] text-success" />
        ) : metric.deltaType === "negative" ? (
          <TrendingDown className="size-3 stroke-[2] text-destructive" />
        ) : null}
        <span
          className={
            deltaIsPositive
              ? "font-semibold tabular-nums text-success"
              : metric.deltaType === "negative"
                ? "font-semibold tabular-nums text-destructive"
                : "font-semibold tabular-nums text-muted-foreground"
          }
        >
          {metric.delta}
        </span>
        <span className="text-muted-foreground">vs período anterior</span>
      </div>
    </div>
  )
}

export function MetricCards() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {mockMetrics.map((metric) => (
        <MetricCard key={metric.label} metric={metric} />
      ))}
    </div>
  )
}
