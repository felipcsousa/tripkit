import Link from "next/link"
import { Sparkles, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InsightCallout } from "@/components/ui/insight-callout"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

interface CustomerNextActionBlockProps {
  model: CustomerDetail360ViewModel
}

/**
 * Single prioritized next-action block for the Customer 360 fiche.
 *
 * Presentational only: reads `model.nextAction` (resolved upstream by
 * `deriveCustomerNextAction`) and renders the matching surface — a
 * terracota `InsightCallout` for `collect`, an understated inline line
 * for `create_plan` / `follow_up`, or a passive reassurance line for `null`.
 *
 * Owns no data fetching and no mutations. The single CTA in every
 * non-null state deep-links into the work surface that owns the action
 * (Receivables for collect, the trip-submission drawer for the others).
 */
export function CustomerNextActionBlock({ model }: CustomerNextActionBlockProps) {
  const action = model.nextAction
  if (!action) {
    return <span className="text-xs text-muted-foreground">Tudo em dia por aqui.</span>
  }

  if (action.callout) {
    return (
      <InsightCallout
        data-testid="customer-next-action-callout"
        label="Atenção · pagamentos"
        headline={action.headline}
        action={<PrimaryLink href={action.href} label={action.label} variant="dark" />}
      >
        {action.body}
      </InsightCallout>
    )
  }

  // Soft actions (create_plan, follow_up) sit inline with body copy,
  // not inside a callout. They use a true Next-Link styled as an
  // underlined chip rather than a Button — `variant="link"` plus the
  // default size rendered the action as a 44px-tall fill that visually
  // outweighed the surrounding 12px text by ~3x. The inline Link keeps
  // the same hit-area contract on mobile (min-h-11) while reading as
  // a sentence on desktop (h-9 + md:min-h-0).
  if (action.kind === "create_plan") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Sparkles className="size-3.5 shrink-0 text-info" aria-hidden="true" />
        <span>
          {action.headline} · {action.body}
        </span>
        <SoftLink href={action.href} label={action.label} className="ml-1" />
      </span>
    )
  }

  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span>
        {action.headline} · {action.body}
      </span>
      <SoftLink href={action.href} label={action.label} className="ml-1" />
    </span>
  )
}

function SoftLink({ href, label, className }: { href: string; label: string; className?: string }) {
  return (
    <Link
      href={href}
      className={
        "inline-flex min-h-11 items-center rounded-md px-1 text-xs font-medium text-foreground underline underline-offset-4 transition-colors hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0 md:h-9 md:px-2 " +
        (className ?? "")
      }
    >
      {label}
    </Link>
  )
}

interface PrimaryLinkProps {
  href: string
  label: string
  variant: "dark" | "link"
  className?: string
}

function PrimaryLink({ href, label, variant, className }: PrimaryLinkProps) {
  return (
    <Button
      variant={variant}
      className={className}
      render={<Link href={href} />}
    >
      {label}
    </Button>
  )
}
