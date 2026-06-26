import { Badge } from "@/components/ui/badge"
import { statusLabel, type LeadStageKey } from "@/domains/leads"

type BadgeVariant = "default" | "secondary" | "outline" | "destructive"

const VARIANT: Record<LeadStageKey, BadgeVariant> = {
  new: "secondary",
  contacted: "outline",
  // docs/design.md single-primary rule: only one stage may carry the
  // highlighted/primary treatment at a time. `won` is the terminal
  // success state, so it owns the primary (default) highlight;
  // `negotiating` is an intermediate state and uses the muted secondary
  // treatment so the two never read as the same "active" color. The Badge
  // component has no success/green variant, so secondary is the distinct
  // non-primary option.
  negotiating: "secondary",
  won: "default",
  lost: "destructive",
}

export function SubmissionStatusBadge({ status }: { status: LeadStageKey }) {
  // Defensive: a status outside the VARIANT map (e.g. a value that slips
  // through from the DB despite the narrowed type) renders a neutral
  // secondary badge instead of crashing on an undefined variant.
  const variant: BadgeVariant = VARIANT[status] ?? "secondary"
  return <Badge variant={variant}>{statusLabel(status)}</Badge>
}
