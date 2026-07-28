import Link from "next/link"
import { Plane } from "lucide-react"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { TripSummary } from "@/components/trips/trip-summary"
import { formatDate } from "@/lib/format"
import { CustomerPanelHeader } from "./customer-panel-header"
import type { CustomerDetailTripView, CustomerDetail360ViewModel } from "./customer-detail-adapters"
import type { SubmissionListItem } from "@/domains/leads/schemas/submission"

interface CustomerTripsPanelProps {
  model: CustomerDetail360ViewModel
}

function tripsCounter(count: number): string {
  return `${count} ${count === 1 ? "viagem" : "viagens"}`
}

/**
 * Deep link to the lead drawer for a single submission. Matches the URL
 * the previous `CustomerSubmissionsPanel` produced so existing flows keep
 * working.
 */
function submissionHref(tripGroupId: string, submissionId: string): string {
  return `/trips/${tripGroupId}/submissions?submission=${submissionId}`
}

function leadStatusSlot(status: SubmissionListItem["status"] | null | undefined) {
  if (!status) return null
  return (
    <span data-testid="customer-trip-lead-status">
      <SubmissionStatusBadge status={status} />
    </span>
  )
}

/**
 * One trip on the Customer 360 participation surface.
 *
 * Always uses the shared `TripSummary` entity visual (AGENTS.md). Nested
 * submission history (status + date + deep link) mounts *under* that
 * summary when the trip has 2+ submissions — never a parallel trip card.
 *
 * Shapes:
 * - 0 submissions in the recent window: TripSummary → trip page; leadStatus badge if known
 * - 1 submission: TripSummary href → that submission's lead drawer; badge = submission status
 * - 2+: TripSummary → trip page + leadStatus; list of submission deep-links below
 */
function TripParticipation({
  trip,
  submissions,
}: {
  trip: CustomerDetailTripView
  submissions: SubmissionListItem[]
}) {
  if (submissions.length <= 1) {
    const only = submissions[0]
    const href = only ? submissionHref(trip.id, only.id) : trip.href
    const status = only?.status ?? trip.leadStatus
    return (
      <TripSummary
        trip={trip}
        variant="mobile-card"
        href={href}
        statusSlot={leadStatusSlot(status) ?? undefined}
        data-testid="customer-trip-row"
      />
    )
  }

  return (
    <div data-testid="customer-trip-block" className="space-y-0">
      <TripSummary
        trip={trip}
        variant="mobile-card"
        statusSlot={leadStatusSlot(trip.leadStatus) ?? undefined}
      />
      <ul className="ml-14 border-t border-border-hairline">
        {submissions.map((s) => (
          <li key={s.id} className="border-b border-border-subtle last:border-b-0">
            <Link
              href={submissionHref(trip.id, s.id)}
              data-testid="customer-trip-submission"
              className="flex min-h-11 items-center gap-2 px-1 py-2 text-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0"
            >
              <SubmissionStatusBadge status={s.status} />
              <span className="ml-auto font-mono text-xs text-muted-foreground">
                {formatDate(s.submittedAt.substring(0, 10))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function submissionsByTrip(
  submissions: SubmissionListItem[],
): Map<string, SubmissionListItem[]> {
  const grouped = new Map<string, SubmissionListItem[]>()
  for (const s of submissions) {
    const bucket = grouped.get(s.tripGroupId)
    if (bucket) {
      bucket.push(s)
    } else {
      grouped.set(s.tripGroupId, [s])
    }
  }
  return grouped
}

export function CustomerTripsPanel({ model }: CustomerTripsPanelProps) {
  const trips = model.trips
  const byTrip = submissionsByTrip(model.recentSubmissions)
  return (
    <section
      aria-label="Viagens de interesse"
      className="border-t border-border-hairline pt-6 md:pt-8"
    >
      <CustomerPanelHeader
        title="Viagens de interesse"
        counter={tripsCounter(trips.length)}
      />
      <div className="mt-5">
        {trips.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Plane className="size-4 shrink-0" aria-hidden="true" />
            Nenhuma viagem de interesse ainda. Quando o cliente demonstrar interesse em
            uma viagem, ela aparece aqui.
          </p>
        ) : (
          <div className="space-y-3">
            {trips.map((trip) => (
              <TripParticipation
                key={trip.id}
                trip={trip}
                submissions={byTrip.get(trip.id) ?? []}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
