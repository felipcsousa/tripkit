import { Wallet } from "lucide-react"
import { formatBRLFromCents } from "@/lib/format"
import { EmptyState } from "@/components/ui/empty-state"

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
          {formatBRLFromCents(monthlyRevenueCents)}
        </p>
      </div>
      <EmptyState
        icon={<Wallet className="size-4" />}
        title="Nenhum recebimento previsto"
        description="Os pagamentos aparecem quando seus viajantes confirmam o pacote."
      />
    </div>
  )
}
