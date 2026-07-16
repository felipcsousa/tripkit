import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { formatDate } from "@/lib/format"
import {
  directoryMobileItemClassName,
  directoryTableRowClassName,
} from "@/components/ui/directory-table"
import { MonoText } from "@/components/ui/mono-text"
import { cn } from "@/lib/utils"
import { TRAVELERS_DIRECTORY_GRID } from "./travelers-directory-columns"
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
      className={cn(directoryTableRowClassName, TRAVELERS_DIRECTORY_GRID)}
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
      <div role="cell" className="text-right">
        <MonoText>{customer.submissionsCount}</MonoText>
      </div>
      <div role="cell" className="text-right text-muted-foreground">
        <MonoText>
          {customer.lastActivityAt
            ? formatDate(customer.lastActivityAt.substring(0, 10))
            : "—"}
        </MonoText>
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
      className={directoryMobileItemClassName}
    >
      <Avatar initial={customer.avatarInitial} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{customer.fullName}</span>
          <CustomerStatusBadge status={customer.status} />
        </div>
        <div className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
          <span className="truncate">{customer.email}</span>
          <MonoText className="text-xs text-muted-foreground">
            {customer.submissionsCount}{" "}
            {customer.submissionsCount === 1 ? "inscrição" : "inscrições"} · última
            atividade em{" "}
            {customer.lastActivityAt
              ? formatDate(customer.lastActivityAt.substring(0, 10))
              : "—"}
          </MonoText>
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
