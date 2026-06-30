import { Wallet } from "lucide-react"
import { formatBRLFromCents, formatDate } from "@/lib/format"
import { EmptyState } from "@/components/ui/empty-state"
import type { ReceivableView } from "@/domains/payments"

const PREVIEW_LIMIT = 5

interface PaymentsTableProps {
  installments: ReceivableView[]
}

/**
 * Upcoming payments panel for the dashboard. Pure renderer: the dashboard
 * loader (`loadDashboardData`) fetches `installments` so this component
 * never owns a database roundtrip or swallows its own errors.
 */
export function PaymentsTable({ installments }: PaymentsTableProps) {
  const upcoming = installments.slice(0, PREVIEW_LIMIT)
  // Total reflects the whole upcoming set (header reads "Próximos
  // vencimentos"), not just the 5 rendered rows. "Ver todos" deep-links
  // to the full receivables page.
  const totalCents = installments.reduce((sum, i) => sum + (i.amount_cents ?? 0), 0)

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-medium text-foreground">Próximos vencimentos</h3>
        {upcoming.length > 0 && (
          <p className="text-sm font-semibold tabular-nums text-foreground">
            {formatBRLFromCents(totalCents)}
          </p>
        )}
      </div>
      {upcoming.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-4" />}
          title="Nenhum recebimento previsto"
          description="Os pagamentos aparecem quando seus viajantes confirmam o pacote."
        />
      ) : (
        <ul className="divide-y divide-border-subtle">
          {upcoming.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {i.payment_plans?.travelers?.full_name ?? "—"}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {i.payment_plans?.trip_groups?.name ?? "—"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold tabular-nums text-foreground">
                  {formatBRLFromCents(i.amount_cents)}
                </p>
                <p className="text-xs tabular-nums text-muted-foreground">
                  vence {formatDate(i.due_date)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}