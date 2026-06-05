import { Badge } from "@/components/ui/badge"
import { tripGroupStatusLabel, type TripGroupStatus } from "@/domains/trips"

const variants: Record<TripGroupStatus, "default" | "secondary" | "outline" | "destructive"> = {
  draft: "outline",
  capturing: "default",
  negotiating: "secondary",
  attention: "destructive",
  confirmed: "default",
  closed: "secondary",
}

export function TripStatusBadge({ status }: { status: TripGroupStatus }) {
  return <Badge variant={variants[status]}>{tripGroupStatusLabel(status)}</Badge>
}
