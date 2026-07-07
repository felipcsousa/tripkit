import { Badge } from "@/components/ui/badge"
import { statusLabel, type LeadStageKey } from "@/domains/leads"

type BadgeVariant = "default" | "secondary" | "outline" | "destructive" | "success"

const VARIANT: Record<LeadStageKey, BadgeVariant> = {
  new: "secondary",
  contacted: "outline",
  // docs/design.md Passport Yellow Rule: Passport Yellow (the `default`
  // variant, bg-primary) is reserved for the single primary CTA on a
  // screen. `won` is a terminal success state, not a creation action, so
  // it uses the green `success` variant — keeping yellow scarce. The Badge
  // component gained a `success` variant for this.
  negotiating: "secondary",
  won: "success",
  lost: "destructive",
}

export function SubmissionStatusBadge({ status }: { status: LeadStageKey }) {
  // Defensive: a status outside the VARIANT map (e.g. a value that slips
  // through from the DB despite the narrowed type) renders a neutral
  // secondary badge instead of crashing on an undefined variant.
  const variant: BadgeVariant = VARIANT[status] ?? "secondary"
  return <Badge variant={variant}>{statusLabel(status)}</Badge>
}
