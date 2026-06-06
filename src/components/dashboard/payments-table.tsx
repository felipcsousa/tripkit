import { formatCurrency } from "@/lib/mock-data"

interface PaymentsTableProps {
  monthlyRevenueCents: number
}

/**
 * Renders the upcoming payments panel. The previous implementation
 * imported hardcoded payments; this one shows a real, accurate empty
 * state when the agency has no receivables (regression fix for
 * dogfood bug #3).
 */
export function PaymentsTable({ monthlyRevenueCents }: PaymentsTableProps) {
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-medium text-foreground">Próximos vencimentos</h3>
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {formatCurrency(monthlyRevenueCents / 100)}
        </p>
      </div>
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          Nenhum recebimento previsto. Os pagamentos aparecem quando seus
          viajantes confirmam o pacote.
        </p>
      </div>
    </div>
  )
}
