import { UserPlus, Clock, UserCheck, DollarSign, TrendingUp, TrendingDown } from "lucide-react"
import { formatCurrency } from "@/lib/mock-data"

interface DashboardMetrics {
  newLeads: number
  pendingFollowUps: number
  closedClients: number
  monthlyRevenueCents: number
  pipelineCount: number
  conversionRatePercent: number
}

interface MetricCardsProps {
  metrics: DashboardMetrics
}

interface MetricView {
  label: string
  value: string
  rawValue: number
  icon: React.ElementType
  delta: string
  deltaType: "positive" | "negative" | "neutral"
}

/**
 * Renders the dashboard's top-row metric cards from REAL metrics.
 * Regression fix for dogfood bug #3 — the previous implementation
 * imported hardcoded mock metrics ("Novos interessados: 48",
 * "R$ 28.400") that every account, including brand-new ones, would see.
 */
export function MetricCards({ metrics }: MetricCardsProps) {
  const cards: MetricView[] = [
    {
      label: "Novos interessados",
      value: String(metrics.newLeads),
      rawValue: metrics.newLeads,
      icon: UserPlus,
      delta: metrics.newLeads === 0 ? "—" : "tempo real",
      deltaType: "neutral",
    },
    {
      label: "Follow-ups pendentes",
      value: String(metrics.pendingFollowUps),
      rawValue: metrics.pendingFollowUps,
      icon: Clock,
      delta: metrics.pendingFollowUps === 0 ? "—" : "requer atenção",
      deltaType: metrics.pendingFollowUps === 0 ? "neutral" : "negative",
    },
    {
      label: "Clientes fechados",
      value: String(metrics.closedClients),
      rawValue: metrics.closedClients,
      icon: UserCheck,
      delta: metrics.closedClients === 0 ? "—" : "no mês",
      deltaType: "positive",
    },
    {
      label: "Recebimentos no mês",
      value: formatCurrency(metrics.monthlyRevenueCents / 100),
      rawValue: metrics.monthlyRevenueCents,
      icon: DollarSign,
      delta: metrics.monthlyRevenueCents === 0 ? "—" : "tempo real",
      deltaType: "positive",
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon
        const deltaIsPositive = card.deltaType === "positive"
        return (
          <div key={card.label} className="rounded-2xl bg-card p-5">
            <div className="flex items-start justify-between">
              <span className="text-[13px] text-muted-foreground">{card.label}</span>
              <div className="flex size-8 items-center justify-center rounded-md text-muted-foreground">
                <Icon className="size-[18px] stroke-[1.75]" />
              </div>
            </div>
            <p className="mt-3 text-[1.625rem] font-bold leading-7 tracking-tight tabular-nums text-foreground">
              {card.value}
            </p>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {deltaIsPositive ? (
                <TrendingUp className="size-3 stroke-[2] text-success" />
              ) : card.deltaType === "negative" ? (
                <TrendingDown className="size-3 stroke-[2] text-destructive" />
              ) : null}
              <span>{card.delta}</span>
              {card.rawValue > 0 && <span>· vs período anterior</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
