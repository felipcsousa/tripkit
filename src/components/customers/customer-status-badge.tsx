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

const FALLBACK = { variant: "outline" as const, className: undefined, label: "Cliente" }

function resolveStatus(status: CustomerStatus | string | null | undefined) {
  if (status && status in STATUS_BADGE) {
    const key = status as CustomerStatus
    return { ...STATUS_BADGE[key], label: LABEL[key] }
  }
  return FALLBACK
}

/**
 * Status chip for customer list/detail. Unknown statuses fall back to a
 * neutral outline badge so a bad row cannot blank the entire /travelers tree.
 */
export function CustomerStatusBadge({
  status,
}: {
  status: CustomerStatus | string | null | undefined
}) {
  const config = resolveStatus(status)
  return (
    <Badge variant={config.variant} className={config.className}>
      {config.label}
    </Badge>
  )
}
