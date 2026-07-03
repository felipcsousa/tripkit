import type { Metadata } from "next"
import { PageHeader } from "@/components/layouts/page-header"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { selectInstallmentsForAgency } from "@/domains/payments/repositories/payment-installments"
import { selectWonSubmissionsWithoutActivePlan } from "@/domains/payments/repositories/payment-plans"
import { computeKpis } from "@/domains/payments/services/payments"
import {
  APP_TIME_ZONE,
  formatLocalDate,
  formatBRLFromCents,
  isSameMonthAs,
} from "@/lib/format"
import { ReceivablesHero } from "./_components/receivables-hero"
import { ReceivablesList } from "./_components/receivables-list"
import { ReceivablesEmpty } from "./_components/receivables-empty"

export const metadata: Metadata = {
  title: "Recebíveis · TripKit",
}

const monthNameFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long" })

/**
 * Split a formatted BRL string into its integer part and the trailing ",cc"
 * suffix so the hero metric can render the decimals muted, per the design
 * system's Hero Metric convention.
 */
function splitDecimal(formatted: string): { value: string; suffix: string } {
  const idx = formatted.lastIndexOf(",")
  if (idx === -1) return { value: formatted, suffix: "" }
  return { value: formatted.slice(0, idx), suffix: formatted.slice(idx) }
}

export default async function ReceivablesPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Recebíveis"
          description="Nenhuma agência ativa para esta conta."
          editorial
          hidePrimaryAction
        />
      </div>
    )
  }

  const today = new Date()
  const todayLocal = formatLocalDate(today, APP_TIME_ZONE)
  const [year, month] = todayLocal.split("-").map(Number)
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`
  // month here is 1..12; Date.UTC overflows to the next month and day=0
  // returns the last day of the desired month (e.g. month=6 → 2026-06-30).
  const monthEnd = formatLocalDate(
    new Date(Date.UTC(year, month, 0)),
    APP_TIME_ZONE
  )

  const [receivables, pendingWonLeads] = await Promise.all([
    selectInstallmentsForAgency(agencyId, {
      dateFrom: monthStart,
      dateTo: monthEnd,
    }),
    selectWonSubmissionsWithoutActivePlan(agencyId),
  ])

  const kpis = computeKpis(receivables, today)
  const monthName = monthNameFormatter.format(
    new Date(`${monthStart}T00:00:00`)
  )

  let pendingThisMonth = 0
  let overdueCount = 0
  for (const r of receivables) {
    if (r.effective_status === "pending" && isSameMonthAs(r.due_date, today)) {
      pendingThisMonth++
    } else if (r.effective_status === "overdue") {
      overdueCount++
    }
  }

  const toReceive = splitDecimal(
    formatBRLFromCents(kpis.toReceiveThisMonthCents)
  )

  const heroContext =
    pendingThisMonth === 0
      ? "Nenhuma parcela prevista para este mês."
      : `${pendingThisMonth} ${
          pendingThisMonth === 1 ? "parcela prevista" : "parcelas previstas"
        } · ${overdueCount === 0 ? "nenhuma em atraso" : `${overdueCount} em atraso`}`

  return (
    <div className="space-y-6 md:space-y-7">
      <PageHeader
        title="Recebíveis"
        description="Acompanhe datas, valores e status dos pagamentos confirmados."
        editorial
        hidePrimaryAction
      />
      <ReceivablesHero
        label={`A receber este mês · ${monthName}`}
        value={toReceive.value}
        valueSuffix={toReceive.suffix}
        muted={kpis.toReceiveThisMonthCents === 0}
        context={heroContext}
        supportingStats={[
          {
            label: "Em atraso",
            value:
              kpis.overdueCents === 0
                ? "R$ 0"
                : formatBRLFromCents(kpis.overdueCents),
            sub: kpis.overdueCents === 0 ? "Sem pendências" : "Requer atenção",
          },
          {
            label: "Recebido este mês",
            value:
              kpis.receivedThisMonthCents === 0
                ? "R$ 0"
                : formatBRLFromCents(kpis.receivedThisMonthCents),
            sub:
              kpis.receivedThisMonthCents === 0
                ? "Ainda sem confirmações"
                : "Confirmado em tempo real",
          },
        ]}
      />
      {receivables.length === 0 ? (
        <ReceivablesEmpty kind="no-data" />
      ) : (
        <ReceivablesList
          receivables={receivables}
          pendingWonLeads={pendingWonLeads}
        />
      )}
    </div>
  )
}
