import { Sparkles, Clock } from "lucide-react"
import { InsightCallout } from "@/components/ui/insight-callout"
import { formatBRLFromCents } from "@/lib/format"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

interface CustomerInsightBannerProps {
  model: CustomerDetail360ViewModel
}

type Insight =
  | { kind: "soft"; icon: React.ReactNode; message: React.ReactNode }
  | { kind: "callout"; label: string; headline: React.ReactNode; body: string }

function deriveInsight(model: CustomerDetail360ViewModel): Insight | null {
  const { customer, stats } = model

  if (stats.overdueInstallmentsCount > 0) {
    const amountLabel = formatBRLFromCents(stats.overdueAmountCents)
    const countLabel =
      stats.overdueInstallmentsCount === 1
        ? "parcela atrasada"
        : "parcelas atrasadas"
    const headline =
      stats.overdueAmountCents > 0 ? (
        <>
          {stats.overdueInstallmentsCount} {countLabel} —{" "}
          <span className="font-mono">{amountLabel}</span>
        </>
      ) : (
        `${stats.overdueInstallmentsCount} ${countLabel}`
      )
    return {
      kind: "callout",
      label: "Atenção · pagamentos",
      headline,
      body: `${amountLabel} em atraso. Entre em contato para regularizar o pagamento.`,
    }
  }

  if (customer.status === "novo" && customer.submissionsCount <= 1) {
    return {
      kind: "soft",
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
        kind: "soft",
        icon: <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />,
        message: (
          <>
            Sem interação há <span className="font-mono">{daysSinceActivity}</span> dias
          </>
        ),
      }
    }
  }

  return null
}

export function CustomerInsightBanner({ model }: CustomerInsightBannerProps) {
  const insight = deriveInsight(model)
  if (!insight) return null

  if (insight.kind === "callout") {
    return (
      <InsightCallout label={insight.label} headline={insight.headline}>
        {insight.body}
      </InsightCallout>
    )
  }

  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {insight.icon}
      {insight.message}
    </span>
  )
}
