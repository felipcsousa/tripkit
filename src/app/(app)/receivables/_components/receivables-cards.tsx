import type { ReceivableView } from "@/domains/payments"
import { DirectoryMobileStack } from "@/components/ui/directory-table"
import { ReceivableRow } from "./receivable-row"

interface CardsProps {
  receivables: ReceivableView[]
}

/** Mobile hairline stack (same family as trips/travelers mobile). */
export function ReceivablesCards({ receivables }: CardsProps) {
  return (
    <DirectoryMobileStack>
      {receivables.map((r) => (
        <div
          key={r.id}
          className="border-t border-border-hairline first:border-t-0"
        >
          <ReceivableRow receivable={r} />
        </div>
      ))}
    </DirectoryMobileStack>
  )
}
