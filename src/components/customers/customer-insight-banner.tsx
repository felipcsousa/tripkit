import { AlertCircle, Sparkles, Clock } from "lucide-react"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

interface CustomerInsightBannerProps {
  model: CustomerDetail360ViewModel
}

type Insight = {
  icon: React.ReactNode
  message: string
}

function deriveInsight(model: CustomerDetail360ViewModel): Insight | null {
  const { customer, stats } = model

  if (stats.overdueInstallmentsCount > 0) {
    return {
      icon: <AlertCircle className="size-3.5 shrink-0 text-destructive" aria-hidden="true" />,
      message: `${stats.overdueInstallmentsCount} ${stats.overdueInstallmentsCount === 1 ? "parcela atrasada" : "parcelas atrasadas"}`,
    }
  }

  if (customer.status === "novo" && customer.submissionsCount <= 1) {
    return {
      icon: <Sparkles className="size-3.5 shrink-0 text-info" aria-hidden="true" />,
      message: "Interessado novo — entre em contato",
    }
  }

  if (customer.lastActivityAt) {
    const daysSinceActivity = Math.floor(
      (Date.now() - new Date(customer.lastActivityAt).getTime()) / 86_400_000,
    )
    if (daysSinceActivity > 14 && customer.status !== "vip") {
      return {
        icon: <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />,
        message: `Sem interação há ${daysSinceActivity} dias`,
      }
    }
  }

  return null
}

export function CustomerInsightBanner({ model }: CustomerInsightBannerProps) {
  const insight = deriveInsight(model)
  if (!insight) return null

  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {insight.icon}
      {insight.message}
    </span>
  )
}
