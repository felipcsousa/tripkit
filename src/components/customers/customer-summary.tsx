import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { formatDate } from "@/lib/format"
import { CustomerStatusBadge } from "./customer-status-badge"
import type { CustomerListView } from "./customer-summary-adapters"

type CustomerSummaryProps = {
  customer: CustomerListView
  variant: "list-row" | "mobile-card"
}

function Avatar({ initial }: { initial: string }) {
  return (
    <div
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-[13px] font-semibold text-foreground"
    >
      {initial}
    </div>
  )
}

function ListRow({ customer }: { customer: CustomerListView }) {
  return (
    <div
      role="row"
      className="grid grid-cols-[1.5fr_1.4fr_auto_auto_auto] items-center gap-3 rounded-md px-4 py-3 transition-colors hover:bg-row-hover focus-within:bg-row-hover"
    >
      <div role="cell" className="flex items-center gap-3">
        <Avatar initial={customer.avatarInitial} />
        <Link
          href={customer.href}
          className="truncate text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {customer.fullName}
        </Link>
      </div>
      <div role="cell" className="truncate text-muted-foreground">
        {customer.email}
      </div>
      <div role="cell" className="text-right tabular-nums">
        {customer.submissionsCount}
      </div>
      <div role="cell" className="text-right tabular-nums text-muted-foreground">
        {customer.lastActivityAt ? formatDate(customer.lastActivityAt.substring(0, 10)) : "—"}
      </div>
      <div role="cell">
        <CustomerStatusBadge status={customer.status} />
      </div>
    </div>
  )
}

function MobileCard({ customer }: { customer: CustomerListView }) {
  return (
    <Link
      href={customer.href}
      aria-label={customer.fullName}
      className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Avatar initial={customer.avatarInitial} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{customer.fullName}</span>
          <CustomerStatusBadge status={customer.status} />
        </div>
        <div className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
          <span className="truncate">{customer.email}</span>
          <span>
            {customer.submissionsCount} viagens · última em{" "}
            {customer.lastActivityAt
              ? formatDate(customer.lastActivityAt.substring(0, 10))
              : "—"}
          </span>
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}

export function CustomerSummary({ customer, variant }: CustomerSummaryProps) {
  if (variant === "list-row") return <ListRow customer={customer} />
  return <MobileCard customer={customer} />
}
