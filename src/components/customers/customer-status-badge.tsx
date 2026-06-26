import { Badge } from "@/components/ui/badge"
import type { CustomerStatus } from "@/domains/travelers"

const LABEL: Record<CustomerStatus, string> = {
  novo: "Novo",
  recorrente: "Recorrente",
  "em-viagem": "Em viagem",
  vip: "VIP",
}

const STATUS_BADGE: Record<
  CustomerStatus,
  { variant: "secondary" | "outline"; className?: string }
> = {
  novo: { variant: "secondary" },
  recorrente: { variant: "outline" },
  "em-viagem": { variant: "secondary", className: "bg-success-container text-success" },
  vip: { variant: "secondary", className: "bg-info-container text-info" },
}

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  const config = STATUS_BADGE[status]
  return (
    <Badge variant={config.variant} className={config.className}>
      {LABEL[status]}
    </Badge>
  )
}
