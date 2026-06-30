import Link from "next/link"
import { Send } from "lucide-react"
import { Panel } from "@/components/ui/panel"
import { EmptyState } from "@/components/ui/empty-state"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { formatDate } from "@/lib/format"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"
import type { SubmissionListItem } from "@/domains/leads/schemas/submission"

interface CustomerSubmissionsPanelProps {
  model: CustomerDetail360ViewModel
}

function submissionCounter(count: number): string {
  return `${count} ${count === 1 ? "interessado" : "interessados"}`
}

function groupByTrip(items: SubmissionListItem[]): Map<string, { tripName: string; items: SubmissionListItem[] }> {
  const grouped = new Map<string, { tripName: string; items: SubmissionListItem[] }>()
  for (const item of items) {
    const existing = grouped.get(item.tripGroupId)
    if (existing) {
      existing.items.push(item)
    } else {
      grouped.set(item.tripGroupId, { tripName: item.tripName, items: [item] })
    }
  }
  return grouped
}

export function CustomerSubmissionsPanel({ model }: CustomerSubmissionsPanelProps) {
  const items = model.recentSubmissions
  return (
    <Panel title="Interessados" counter={submissionCounter(items.length)}>
      {items.length === 0 ? (
        <EmptyState
          icon={<Send className="size-4" aria-hidden="true" />}
          title="Esse cliente ainda não tem interessados."
        />
      ) : (
        <div className="space-y-4">
          {Array.from(groupByTrip(items).entries()).map(([tripGroupId, group]) => (
            <section key={tripGroupId} aria-label={`Interessados em ${group.tripName}`} className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">{group.tripName}</h3>
              <ul className="space-y-1">
                {group.items.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/trips/${s.tripGroupId}/submissions?submission=${s.id}`}
                      className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle px-3 py-2 text-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0"
                    >
                      <SubmissionStatusBadge status={s.status} />
                      <span className="text-muted-foreground">
                        {s.partySize} pessoa{s.partySize === 1 ? "" : "s"}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        {formatDate(s.submittedAt.substring(0, 10))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {model.hasMoreSubmissions && (
        <p className="mt-3 text-xs text-muted-foreground">
          Mostrando as mais recentes
        </p>
      )}
    </Panel>
  )
}
