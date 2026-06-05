import { mockPayments, receivementsSummary, formatCurrency, type PaymentStatus } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

const statusConfig: Record<PaymentStatus, { label: string; dot: string; pill: string }> = {
  paid: { label: "Pago", dot: "bg-success", pill: "text-success" },
  pending: { label: "Em aberto", dot: "bg-muted-foreground/50", pill: "text-muted-foreground" },
  overdue: { label: "Atrasado", dot: "bg-destructive", pill: "text-destructive" },
  due_today: { label: "Vence hoje", dot: "bg-warning", pill: "text-warning" },
}

export function PaymentsTable() {
  return (
    <div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Previsto</p>
          <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
            {formatCurrency(receivementsSummary.forecast)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Recebido</p>
          <p className="mt-1 text-base font-semibold tabular-nums text-success">
            {formatCurrency(receivementsSummary.received)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Em aberto</p>
          <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
            {formatCurrency(receivementsSummary.open)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Atrasado</p>
          <p className="mt-1 text-base font-semibold tabular-nums text-destructive">
            {formatCurrency(receivementsSummary.overdue)}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-muted-foreground">
            Realização do mês
            <span className="ml-1 text-muted-foreground/70">do previsto</span>
          </span>
          <span className="text-[13px] font-semibold tabular-nums text-foreground">
            {receivementsSummary.realizationPercent}%
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-progress-track">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${receivementsSummary.realizationPercent}%` }}
          />
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-baseline justify-between border-b border-border-subtle pb-2">
          <h3 className="text-[13px] font-semibold tracking-tight text-foreground">Próximos vencimentos</h3>
          <span className="text-[11px] tabular-nums text-muted-foreground">{mockPayments.length} pendentes</span>
        </div>

        <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,.7fr)_minmax(0,.7fr)_minmax(0,.7fr)] gap-4 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70 md:grid">
          <span>Cliente</span>
          <span>Grupo</span>
          <span>Vencimento</span>
          <span className="text-right">Valor</span>
          <span className="text-right">Status</span>
        </div>

        <ul>
          {mockPayments.map((payment) => {
            const config = statusConfig[payment.status]
            return (
              <li
                key={payment.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border-subtle py-3 last:border-b-0 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,.7fr)_minmax(0,.7fr)_minmax(0,.7fr)] md:gap-4"
              >
                <p className="truncate text-[13px] font-medium text-foreground">{payment.clientName}</p>
                <p className="hidden truncate text-[13px] text-muted-foreground md:block">{payment.group}</p>
                <p className="hidden text-[13px] text-muted-foreground md:block">{payment.dueDate}</p>
                <p className="text-right text-[13px] font-semibold tabular-nums text-foreground">
                  {formatCurrency(payment.amount)}
                </p>
                <div className="hidden justify-end md:flex">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-[11px] font-medium",
                      config.pill
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", config.dot)} />
                    {config.label}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
