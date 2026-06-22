import { CalendarClock, AlertTriangle, CheckCircle2, Wallet } from "lucide-react"
import { formatCurrency } from "@/lib/format"
import type { ReceivablesKpis } from "@/domains/payments"

interface ReceivablesKpiCardsProps {
  kpis: ReceivablesKpis
}

export function ReceivablesKpiCards({ kpis }: ReceivablesKpiCardsProps) {
  const cards = [
    {
      label: "A receber este mês",
      value: formatCurrency(kpis.toReceiveThisMonthCents / 100),
      icon: CalendarClock,
      delta: kpis.toReceiveThisMonthCents === 0 ? "—" : "próximos vencimentos",
      deltaType: "neutral" as const,
    },
    {
      label: "Em atraso",
      value: formatCurrency(kpis.overdueCents / 100),
      icon: AlertTriangle,
      delta: kpis.overdueCents === 0 ? "—" : "requer atenção",
      deltaType: kpis.overdueCents === 0 ? ("neutral" as const) : ("negative" as const),
    },
    {
      label: "Recebido este mês",
      value: formatCurrency(kpis.receivedThisMonthCents / 100),
      icon: CheckCircle2,
      delta: kpis.receivedThisMonthCents === 0 ? "—" : "tempo real",
      deltaType:
        kpis.receivedThisMonthCents === 0
          ? ("neutral" as const)
          : ("positive" as const),
    },
  ]

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map(({ label, value, icon: Icon, delta, deltaType }) => (
        <div key={label} className="rounded-2xl bg-card p-5">
          <div className="flex items-start justify-between">
            <dt className="text-[13px] text-muted-foreground">{label}</dt>
            <div
              aria-hidden="true"
              className="flex size-8 items-center justify-center rounded-md text-muted-foreground"
            >
              <Icon className="size-[18px] stroke-[1.75]" />
            </div>
          </div>
          <dd className="mt-3 text-[1.625rem] font-bold leading-7 tracking-tight tabular-nums text-foreground">
            {value}
          </dd>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            {deltaType === "positive" ? (
              <CheckCircle2 className="size-3 stroke-[2] text-success" aria-hidden="true" />
            ) : deltaType === "negative" ? (
              <AlertTriangle className="size-3 stroke-[2] text-destructive" aria-hidden="true" />
            ) : (
              <Wallet className="size-3 stroke-[2]" aria-hidden="true" />
            )}
            <span>{delta}</span>
          </div>
        </div>
      ))}
    </dl>
  )
}