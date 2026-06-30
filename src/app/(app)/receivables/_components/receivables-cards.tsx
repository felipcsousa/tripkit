import type { ReceivableView } from "@/domains/payments"
import { ReceivableRow } from "./receivable-row"

interface CardsProps {
  receivables: ReceivableView[]
}

/** Mobile card layout (one card per receivable). */
export function ReceivablesCards({ receivables }: CardsProps) {
  return (
    <div className="space-y-3 md:hidden">
      {receivables.map((r) => (
        <div key={r.id} className="rounded-xl border border-border bg-card p-4">
          <ReceivableRow receivable={r} />
        </div>
      ))}
    </div>
  )
}