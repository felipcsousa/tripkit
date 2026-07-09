import type { ReceivableView } from "@/domains/payments"
import {
  DirectoryTable,
  DirectoryTableHeader,
} from "@/components/ui/directory-table"
import {
  RECEIVABLES_DIRECTORY_COLUMNS,
  RECEIVABLES_DIRECTORY_GRID,
} from "./receivables-directory-columns"
import { ReceivableRow } from "./receivable-row"

interface TableProps {
  receivables: ReceivableView[]
}

/** Desktop table — canonical DirectoryTable shell (no cardwall). */
export function ReceivablesTable({ receivables }: TableProps) {
  return (
    <div className="hidden md:block">
      <DirectoryTable aria-label="Lista de recebíveis">
        <DirectoryTableHeader
          columns={RECEIVABLES_DIRECTORY_COLUMNS}
          gridClassName={RECEIVABLES_DIRECTORY_GRID}
        />
        {receivables.map((r) => (
          <ReceivableRow key={r.id} receivable={r} variant="table" />
        ))}
      </DirectoryTable>
    </div>
  )
}
