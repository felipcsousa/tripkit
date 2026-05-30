import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { mockPayments, formatCurrency, formatDate, type PaymentStatus } from "@/lib/mock-data"

const statusConfig: Record<PaymentStatus, { label: string; className: string }> = {
  paid: { label: "Pago", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
  pending: { label: "Pendente", className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  overdue: { label: "Atrasado", className: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20" },
  partial: { label: "Parcial", className: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20" },
}

export function PaymentsTable() {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Cliente</TableHead>
          <TableHead>Grupo</TableHead>
          <TableHead>Valor</TableHead>
          <TableHead>Vencimento</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {mockPayments.map((payment) => {
          const config = statusConfig[payment.status]
          return (
            <TableRow key={payment.id}>
              <TableCell className="font-medium">{payment.clientName}</TableCell>
              <TableCell>{payment.group}</TableCell>
              <TableCell>{formatCurrency(payment.amount)}</TableCell>
              <TableCell>{formatDate(payment.dueDate)}</TableCell>
              <TableCell>
                <Badge variant="outline" className={config.className}>
                  {config.label}
                </Badge>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
