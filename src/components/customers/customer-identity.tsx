import type { CustomerView } from "@/domains/travelers"
import { formatPhone, formatBRLFromCents, formatRelativeTime } from "@/lib/format"
import { MonoText } from "@/components/ui/mono-text"
import { buildMailHref, buildTelHref } from "./customer-contact-links"

interface CustomerIdentityProps {
  customer: CustomerView
}

const metricLabelClass =
  "text-sm font-medium text-muted-foreground"

export function CustomerIdentity({ customer }: CustomerIdentityProps) {
  const firstName = customer.fullName.split(" ")[0] ?? customer.fullName
  const avatarInitial = firstName.charAt(0).toUpperCase()
  const mailHref = buildMailHref(customer)
  const telHref = buildTelHref(customer)
  const hasRevenue = customer.lifetimeRevenueCents > 0
  const hasCount = customer.submissionsCount > 0
  const hasActivity = Boolean(customer.lastActivityAt)

  return (
    <section
      aria-label="Dados do cliente"
      className="border-t border-border-hairline pt-6 md:pt-8"
    >
      <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
        Dados do cliente
      </h2>
      <div className="mt-4 flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground"
        >
          {avatarInitial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-foreground">
            {customer.fullName}
          </p>
          <a
            href={mailHref}
            className="mt-0.5 block truncate rounded-sm text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {customer.email}
          </a>
          {telHref && (
            <a
              href={telHref}
              className="mt-0.5 block truncate rounded-sm font-mono text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {formatPhone(customer.phone)}
            </a>
          )}
        </div>
      </div>

      {(hasRevenue || hasCount || hasActivity) && (
        <dl className="mt-5 grid grid-cols-1 gap-2 border-t border-border-subtle pt-4 text-xs text-muted-foreground sm:grid-cols-3">
          {hasRevenue && (
            <div className="flex flex-col">
              <dt className={metricLabelClass}>Recebido</dt>
              <MonoText
                as="dd"
                className="mt-0.5 text-sm font-semibold text-foreground"
              >
                {formatBRLFromCents(customer.lifetimeRevenueCents)}
              </MonoText>
            </div>
          )}
          {hasCount && (
            <div className="flex flex-col">
              <dt className={metricLabelClass}>Inscrições</dt>
              <MonoText
                as="dd"
                className="mt-0.5 text-sm font-semibold text-foreground"
              >
                {customer.submissionsCount}{" "}
                <span className="font-sans text-xs font-normal text-muted-foreground">
                  {customer.submissionsCount === 1 ? "inscrição" : "inscrições"}
                </span>
              </MonoText>
            </div>
          )}
          {hasActivity && (
            <div className="flex flex-col">
              <dt className={metricLabelClass}>Ativo</dt>
              <MonoText
                as="dd"
                className="mt-0.5 text-sm font-medium text-foreground"
              >
                {formatRelativeTime(customer.lastActivityAt!)}
              </MonoText>
            </div>
          )}
        </dl>
      )}
    </section>
  )
}
