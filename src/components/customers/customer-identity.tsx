import type { CustomerView } from "@/domains/travelers"
import { formatPhone, formatBRLFromCents, formatRelativeTime } from "@/lib/format"
import { buildMailHref, buildTelHref } from "./customer-contact-links"

interface CustomerIdentityProps {
  customer: CustomerView
}

export function CustomerIdentity({ customer }: CustomerIdentityProps) {
  const firstName = customer.fullName.split(" ")[0] ?? customer.fullName
  const avatarInitial = firstName.charAt(0).toUpperCase()
  const mailHref = buildMailHref(customer)
  const telHref = buildTelHref(customer)
  const hasRevenue = customer.lifetimeRevenueCents > 0

  return (
    <section
      aria-label="Dados do cliente"
      className="rounded-2xl bg-card px-5 py-4 md:px-6"
    >
      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground"
        >
          {avatarInitial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-foreground">{customer.fullName}</p>
          <a
            href={mailHref}
            className="mt-0.5 block truncate text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            {customer.email}
          </a>
          {telHref && (
            <a
              href={telHref}
              className="mt-0.5 block truncate text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {formatPhone(customer.phone)}
            </a>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-subtle pt-3 text-xs text-muted-foreground">
        {hasRevenue && (
          <span>
            <span className="font-semibold text-foreground">{formatBRLFromCents(customer.lifetimeRevenueCents)}</span> recebido
          </span>
        )}
        {customer.submissionsCount > 0 && (
          <span>
            <span className="font-semibold text-foreground">{customer.submissionsCount}</span> {customer.submissionsCount === 1 ? "inscrição" : "inscrições"}
          </span>
        )}
        {customer.lastActivityAt && (
          <span>
            Ativo <span className="font-medium text-foreground">{formatRelativeTime(customer.lastActivityAt)}</span>
          </span>
        )}
      </div>
    </section>
  )
}
