import type { DashboardData, DashboardTrip } from "@/domains/dashboard"
import { buildOnboardingSteps } from "@/domains/dashboard"
import { lossReasonLabel } from "@/domains/leads"
import { InsightCallout } from "@/components/ui/insight-callout"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { DashboardHeroMetric, type SupportingStat } from "./dashboard-hero-metric"
import { DashboardChecklist } from "./dashboard-checklist"
import {
  DashboardTripsPipeline,
  type TripRow,
  type PipelineBar,
} from "./dashboard-trips-pipeline"

const TRIP_STATUS_LABELS: Record<DashboardTrip["status"], string> = {
  capturing: "Captando",
  negotiating: "Em negociação",
  attention: "Atenção",
  confirmed: "Confirmada",
  draft: "Rascunho",
  closed: "Encerrada",
}

/** Splits a cents value into a whole-reais display value and a `,cc` suffix. */
function formatBRLWhole(cents: number): { value: string; suffix: string } {
  const reais = cents / 100
  const integerPart = Math.floor(reais)
  const decimals = Math.round((reais - integerPart) * 100)
  return {
    value: `R$ ${integerPart.toLocaleString("pt-BR")}`,
    suffix: `,${String(decimals).padStart(2, "0")}`,
  }
}

/** Compact currency for pipeline bars: R$ 800k / R$ 0. */
function formatBRLCompact(cents: number): string {
  const reais = cents / 100
  if (reais <= 0) return "R$ 0"
  if (reais >= 1000) return `R$ ${Math.round(reais / 1000)}k`
  return `R$ ${Math.round(reais)}`
}

function buildHeroProps(data: DashboardData) {
  const { monthlyRevenueCents, leadConversionRate, newLeads } = data.metrics
  const { value, suffix } = formatBRLWhole(monthlyRevenueCents)

  const installments = data.upcomingInstallments
  const firstTripName =
    installments[0]?.payment_plans?.trip_groups?.name ?? data.trips[0]?.name
  const context =
    installments.length > 0 ? (
      <>
        <span className="font-mono">{installments.length}</span> vencimento
        {installments.length > 1 ? "s" : ""} previsto
        {firstTripName ? (
          <>
            {" "}
            de <b>{firstTripName}</b>
          </>
        ) : null}
      </>
    ) : (
      <>sem vencimentos previstos neste mês</>
    )

  const conversionValue =
    leadConversionRate !== null
      ? `${Math.round(leadConversionRate * 100)}%`
      : "0%"
  const conversionSub =
    leadConversionRate === null || leadConversionRate === 0
      ? "Sem interessados no período"
      : undefined
  const newLeadsSub = newLeads === 0 ? "Convide via formulário público" : undefined

  const supportingStats: SupportingStat[] = [
    { label: "Conversão 30d", value: conversionValue, sub: conversionSub },
    { label: "Novos interessados", value: String(newLeads), sub: newLeadsSub },
  ]

  const installmentCount = installments.length
  return {
    label: "A receber este mês",
    value,
    valueSuffix: suffix,
    muted: monthlyRevenueCents === 0,
    context,
    darkActionLabel: "Ver recebíveis",
    darkActionHref: "/receivables",
    linkLabel:
      installmentCount > 0
        ? `${installmentCount} vencimento${
            installmentCount > 1 ? "s" : ""
          } previsto${installmentCount > 1 ? "s" : ""}`
        : "Sem vencimentos previstos",
    linkHref: "/receivables",
    supportingStats,
  }
}

function buildTrips(data: DashboardData): TripRow[] {
  return data.trips.map((t) => ({
    id: t.id,
    name: t.name,
    destination: t.destination,
    departureDate: t.departureDate,
    slotsTotal: t.totalSpots,
    slotsFilled: t.filledSpots,
    revenue: t.revenue,
    statusLabel: TRIP_STATUS_LABELS[t.status],
  }))
}

function buildPipeline(data: DashboardData): PipelineBar[] {
  const { pipelineValueCents, revenueLast30dCents, pipelineCount, lossBreakdown } =
    data.metrics
  const currencyMax = Math.max(pipelineValueCents, revenueLast30dCents, 1)
  const totalLoss = lossBreakdown.reduce((sum, l) => sum + l.count, 0)
  const topLoss = lossBreakdown[0]

  const bars: PipelineBar[] = [
    {
      label: "Em negociação",
      value: formatBRLCompact(pipelineValueCents),
      count: pipelineCount > 0 ? `${pipelineCount} viagens` : undefined,
      fillPercent: Math.round((pipelineValueCents / currencyMax) * 100),
      fillClass: "muted",
    },
    {
      label: "Ganho (30d)",
      value: formatBRLCompact(revenueLast30dCents),
      fillPercent: Math.round((revenueLast30dCents / currencyMax) * 100),
      fillClass: "foreground",
    },
  ]

  if (topLoss) {
    bars.push({
      label: `Perdido · ${lossReasonLabel(topLoss.reason)}`,
      value: "",
      count: `${topLoss.count}`,
      fillPercent:
        totalLoss > 0 ? Math.round((topLoss.count / totalLoss) * 100) : 0,
      fillClass: "terracota",
    })
  }

  return bars
}

export function DashboardActiveContent({ data }: { data: DashboardData }) {
  const steps = buildOnboardingSteps(data)

  return (
    <>
      {data.wonWithoutPlanCount > 0 && (
        <div className="border-t border-border-hairline py-6 md:py-8">
          <InsightCallout
            label="Atenção · ganhos sem plano"
            headline={
              <>
                <span className="font-mono not-italic">{data.wonWithoutPlanCount}</span>{" "}
                {data.wonWithoutPlanCount === 1 ? "lead ganho" : "leads ganhos"} sem plano de pagamento.
              </>
            }
            action={
              <Button variant="dark" size="sm" render={<Link href="/receivables" />}>
                Criar plano →
              </Button>
            }
          >
            Crie um plano pra cada lead para destravar o recebimento e acompanhar parcelas.
          </InsightCallout>
        </div>
      )}
      <DashboardHeroMetric {...buildHeroProps(data)} />
      <DashboardChecklist title="Passos pra fechar o mês" steps={steps} />
      <DashboardTripsPipeline trips={buildTrips(data)} pipeline={buildPipeline(data)} />
    </>
  )
}
