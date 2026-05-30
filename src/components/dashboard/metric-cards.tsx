import { Users, MapPin, DollarSign, Receipt } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { mockMetrics, formatCurrency } from "@/lib/mock-data"

const metrics = [
  {
    label: "Grupos ativos",
    value: String(mockMetrics.activeGroups),
    icon: Users,
  },
  {
    label: "Total de viajantes",
    value: String(mockMetrics.totalTravelers),
    icon: MapPin,
  },
  {
    label: "Receita mensal",
    value: formatCurrency(mockMetrics.monthlyRevenue),
    icon: DollarSign,
  },
  {
    label: "Ticket medio",
    value: formatCurrency(mockMetrics.averageTicket),
    icon: Receipt,
  },
]

export function MetricCards() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.label}>
          <CardContent className="flex items-center gap-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
              <metric.icon className="size-5 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{metric.label}</p>
              <p className="text-lg font-semibold tracking-tight">{metric.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
