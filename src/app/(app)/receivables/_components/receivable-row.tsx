import type { ReactNode } from "react"
import Link from "next/link"
import { CalendarClock, AlertTriangle, CheckCircle2, Wallet } from "lucide-react"
import type { Database } from "@/integrations/supabase/types"
import { formatBRLFromCents, formatDate } from "@/lib/format"
import { directoryTableRowClassName } from "@/components/ui/directory-table"
import { cn } from "@/lib/utils"
import type { ReceivableEffectiveStatus, ReceivableView } from "@/domains/payments"
import { RECEIVABLES_DIRECTORY_GRID } from "./receivables-directory-columns"
import { MarkAsPaidTrigger } from "./mark-as-paid-trigger"
import { CollectOnWhatsappTrigger } from "./collect-on-whatsapp-trigger"

interface ReceivableRowProps {
  receivable: ReceivableView
  variant?: "table" | "card"
}

function StatusBadge({ status }: { status: ReceivableEffectiveStatus }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
        <CheckCircle2 className="size-3 stroke-[2]" aria-hidden="true" />
        Pago
      </span>
    )
  }
  if (status === "overdue") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
        <AlertTriangle className="size-3 stroke-[2]" aria-hidden="true" />
        Vencido
      </span>
    )
  }
  if (status === "canceled") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        <Wallet className="size-3 stroke-[2]" aria-hidden="true" />
        Cancelado
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      <CalendarClock className="size-3 stroke-[2]" aria-hidden="true" />
      Pendente
    </span>
  )
}

const DEFAULT_PAYMENT_METHOD: Database["public"]["Enums"]["payment_method"] =
  "pix"

function buildTripHref(
  tripId: string | undefined,
  submissionId: string | undefined,
): string | null {
  if (!tripId) return null
  if (submissionId) return `/trips/${tripId}/submissions?submission=${submissionId}`
  return `/trips/${tripId}`
}

function EntityLink({
  href,
  children,
  className,
  accessibleName,
}: {
  href: string | null
  children: ReactNode
  className?: string
  accessibleName?: string
}) {
  if (!href) {
    return <p className={className}>{children}</p>
  }
  const isPlaceholder = children === "—"
  return (
    <Link
      href={href}
      title={accessibleName}
      aria-label={isPlaceholder ? accessibleName : undefined}
      className={cn(
        className,
        "underline-offset-2 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {children}
    </Link>
  )
}

interface ReceivableRowActionsProps {
  phone: string | null
  travelerName: string | undefined
  tripName: string | undefined
  installmentId: string
  amountCents: number
  paidMethod: Database["public"]["Enums"]["payment_method"]
  position: number
  dueDate: string
  canMarkPaid: boolean
}

/**
 * Action bar shared by the directory table row and the mobile hairline
 * stack. Renders nothing when the installment is not actionable (paid or
 * canceled). When a phone is available, shows the WhatsApp collection
 * trigger alongside the mark-as-paid trigger; otherwise only the
 * mark-as-paid trigger is shown.
 */
function ReceivableRowActions({
  phone,
  travelerName,
  tripName,
  installmentId,
  amountCents,
  paidMethod,
  position,
  dueDate,
  canMarkPaid,
}: ReceivableRowActionsProps) {
  if (!canMarkPaid) return null

  return (
    <div className="flex items-center gap-1">
      {phone && (
        <CollectOnWhatsappTrigger
          phone={phone}
          travelerName={travelerName}
          tripName={tripName}
          amountCents={amountCents}
          dueDate={dueDate}
        />
      )}
      <MarkAsPaidTrigger
        installmentId={installmentId}
        amountCents={amountCents}
        paidMethod={paidMethod}
        position={position}
        dueDate={dueDate}
        travelerName={travelerName ?? "Viajante não identificado"}
        tripName={tripName ?? "Viagem não identificada"}
        compact
      />
    </div>
  )
}

export function ReceivableRow({ receivable, variant = "card" }: ReceivableRowProps) {
  const trip = receivable.payment_plans?.trip_groups
  const traveler = receivable.payment_plans?.travelers
  const position = receivable.position
  const total = receivable.payment_plans ? receivable.payment_plans.total_cents : 0
  const amount = receivable.amount_cents
  const paidMethod = receivable.payment_plans?.payment_method ?? DEFAULT_PAYMENT_METHOD
  const isTable = variant === "table"
  const canMarkPaid =
    receivable.effective_status !== "paid" &&
    receivable.effective_status !== "canceled"
  const phone = traveler?.phone?.trim() || null
  const travelerHref = traveler?.id ? `/travelers/${traveler.id}` : null
  const submissionId = receivable.payment_plans?.submission_id
  const tripHref = buildTripHref(trip?.id, submissionId)
  const planContext = `${position}ª de ${formatBRLFromCents(total)}`

  if (isTable) {
    // Desktop-only: 6 cells — Status (badge) and Ações (CTA) never share a cell.
    return (
      <div
        role="row"
        className={cn(directoryTableRowClassName, RECEIVABLES_DIRECTORY_GRID)}
      >
        <div role="cell" className="min-w-0">
          <p className="font-mono text-sm font-medium tabular-nums text-foreground">
            {formatDate(receivable.due_date)}
          </p>
        </div>
        <div role="cell" className="min-w-0">
          <EntityLink
            href={travelerHref}
            className="block truncate text-sm text-foreground"
            accessibleName={traveler?.full_name ?? "Viajante não identificado"}
          >
            {traveler?.full_name ?? "—"}
          </EntityLink>
        </div>
        <div role="cell" className="min-w-0">
          <EntityLink
            href={tripHref}
            className="block truncate text-sm text-foreground"
            accessibleName={trip?.name ?? "Viagem não identificada"}
          >
            {trip?.name ?? "—"}
          </EntityLink>
        </div>
        <div role="cell" className="text-right">
          <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
            {formatBRLFromCents(amount)}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {planContext}
          </p>
        </div>
        <div role="cell" className="flex justify-end">
          <StatusBadge status={receivable.effective_status} />
        </div>
        <div role="cell" className="flex justify-end gap-1">
          {canMarkPaid ? (
            <ReceivableRowActions
              phone={phone}
              travelerName={traveler?.full_name}
              tripName={trip?.name}
              installmentId={receivable.id}
              amountCents={receivable.amount_cents}
              paidMethod={paidMethod}
              position={position}
              dueDate={receivable.due_date}
              canMarkPaid={canMarkPaid}
            />
          ) : (
            <span className="sr-only">Sem ação</span>
          )}
        </div>
      </div>
    )
  }

  // Mobile hairline stack — badge + action stay on separate visual lines.
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-1 py-3 text-sm">
      <div className="min-w-0">
        <p className="font-mono font-medium tabular-nums text-foreground">
          {formatDate(receivable.due_date)}
        </p>
        <EntityLink
          href={travelerHref}
          className="block truncate text-[11px] text-muted-foreground"
          accessibleName={traveler?.full_name ?? "Viajante não identificado"}
        >
          {traveler?.full_name ?? "—"}
        </EntityLink>
        {trip?.name ? (
          <EntityLink
            href={tripHref}
            className="mt-0.5 block truncate text-[11px] text-muted-foreground"
            accessibleName={trip.name}
          >
            {trip.name}
          </EntityLink>
        ) : null}
      </div>
      <div className="min-w-0 text-right">
        <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
          {formatBRLFromCents(amount)}
        </p>
        <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {planContext}
        </p>
        <div className="mt-1.5 flex justify-end">
          <StatusBadge status={receivable.effective_status} />
        </div>
      </div>
      <div className="flex items-center justify-end gap-1">
        <ReceivableRowActions
          phone={phone}
          travelerName={traveler?.full_name}
          tripName={trip?.name}
          installmentId={receivable.id}
          amountCents={receivable.amount_cents}
          paidMethod={paidMethod}
          position={position}
          dueDate={receivable.due_date}
          canMarkPaid={canMarkPaid}
        />
      </div>
    </div>
  )
}