import type { ReceivableView } from "@/domains/payments"
import { ReceivableRow } from "./receivable-row"

interface TableProps {
  receivables: ReceivableView[]
}

/** Desktop table layout (semantic role=table). */
export function ReceivablesTable({ receivables }: TableProps) {
  return (
    <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
      <div
        role="table"
        aria-label="Lista de recebíveis"
        className="text-sm"
      >
        <div
          role="row"
          className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-center gap-4 border-b border-border-subtle px-4 py-2 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground"
        >
          <div role="columnheader">Vencimento</div>
          <div role="columnheader">Cliente</div>
          <div role="columnheader">Viagem</div>
          <div role="columnheader" className="text-right">Valor</div>
          <div role="columnheader" className="text-right">Status</div>
        </div>
        {receivables.map((r) => (
          <ReceivableRow key={r.id} receivable={r} variant="table" />
        ))}
      </div>
    </div>
  )
}