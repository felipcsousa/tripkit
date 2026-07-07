import { CalendarClock, AlertTriangle, CheckCircle2, Wallet } from "lucide-react"
import type { Database } from "@/integrations/supabase/types"
import { formatBRLFromCents, formatDate } from "@/lib/format"
import type { ReceivableEffectiveStatus, ReceivableView } from "@/domains/payments"
import { MarkAsPaidTrigger } from "./mark-as-paid-trigger"

interface ReceivableRowProps {
  receivable: ReceivableView
  variant?: "table" | "card"
}

function StatusBadge({ status }: { status: ReceivableEffectiveStatus }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
        <CheckCircle2 className="size-3 stroke-[2]" aria-hidden="true" />
        Pago
      </span>
    )
  }
  if (status === "overdue") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
        <AlertTriangle className="size-3 stroke-[2]" aria-hidden="true" />
        Vencido
      </span>
    )
  }
  if (status === "canceled") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        <Wallet className="size-3 stroke-[2]" aria-hidden="true" />
        Cancelado
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      <CalendarClock className="size-3 stroke-[2]" aria-hidden="true" />
      Pendente
    </span>
  )
}

const DEFAULT_PAYMENT_METHOD: Database["public"]["Enums"]["payment_method"] =
  "pix"

export function ReceivableRow({ receivable, variant = "card" }: ReceivableRowProps) {
  const trip = receivable.payment_plans?.trip_groups
  const traveler = receivable.payment_plans?.travelers
  const position = receivable.position
  const total = receivable.payment_plans ? receivable.payment_plans.total_cents : 0
  const amount = receivable.amount_cents
  const paidMethod = receivable.payment_plans?.payment_method ?? DEFAULT_PAYMENT_METHOD
  const isTable = variant === "table"

  return (
    <div
      role={isTable ? "row" : undefined}
      className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 text-sm md:grid-cols-[1fr_1fr_1fr_auto_auto] md:gap-4"
    >
      <div role={isTable ? "cell" : undefined} className="md:order-1">
        <p className="font-mono font-medium text-foreground">{formatDate(receivable.due_date)}</p>
        <p className="text-[11px] text-muted-foreground md:hidden">
          {traveler?.full_name ?? "—"}
        </p>
      </div>
      <div role={isTable ? "cell" : undefined} className="hidden md:order-2 md:block">
        <p className="truncate text-sm text-foreground">
          {traveler?.full_name ?? "—"}
        </p>
      </div>
      <div role={isTable ? "cell" : undefined} className="hidden md:order-3 md:block">
        <p className="truncate text-sm text-foreground">
          {trip?.name ?? "—"}
        </p>
      </div>
      <div role={isTable ? "cell" : undefined} className="md:order-4">
        <p className="font-mono text-right text-sm font-semibold text-foreground">
          {formatBRLFromCents(amount)}
        </p>
        <p className="font-mono text-right text-[11px] text-muted-foreground md:hidden">
          {position}ª de {formatBRLFromCents(total)}
        </p>
      </div>
      <div role={isTable ? "cell" : undefined} className="flex items-center justify-end gap-3 md:order-5">
        <StatusBadge status={receivable.effective_status} />
        {receivable.effective_status !== "paid" &&
          receivable.effective_status !== "canceled" && (
            <MarkAsPaidTrigger
              installmentId={receivable.id}
              amountCents={receivable.amount_cents}
              paidMethod={paidMethod}
            />
          )}
      </div>
    </div>
  )
}
