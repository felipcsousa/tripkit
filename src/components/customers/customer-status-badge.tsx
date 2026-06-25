import { Badge } from "@/components/ui/badge"
import type { CustomerStatus } from "@/domains/travelers"

const LABEL: Record<CustomerStatus, string> = {
  novo: "Novo",
  recorrente: "Recorrente",
  "em-viagem": "Em viagem",
  vip: "VIP",
}

const VARIANT: Record<CustomerStatus, "default" | "secondary" | "outline" | "destructive"> = {
  novo: "secondary",
  recorrente: "outline",
  "em-viagem": "default",
  vip: "default",
}

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return <Badge variant={VARIANT[status]}>{LABEL[status]}</Badge>
}
