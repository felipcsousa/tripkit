import Link from "next/link"
import { Send } from "lucide-react"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { formatDate } from "@/lib/format"
import { CustomerPanelHeader } from "./customer-panel-header"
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
    <section
      aria-label="Interessados"
      className="border-t border-border-hairline pt-6 md:pt-8"
    >
      <CustomerPanelHeader
        title="Interessados"
        counter={submissionCounter(items.length)}
      />
      <div className="mt-5">
        {items.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Send className="size-4 shrink-0" aria-hidden="true" />
            Esse cliente ainda não tem interessados. Quando ele se inscrever em uma viagem, aparece aqui.
          </p>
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
                        className="flex min-h-11 items-center gap-2 border-b border-border-subtle px-1 py-2 text-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0"
                      >
                        <SubmissionStatusBadge status={s.status} />
                        <span className="ml-auto font-mono text-xs text-muted-foreground">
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
      </div>
      {model.hasMoreSubmissions && (
        <p className="mt-4 text-xs text-muted-foreground">
          Mostrando as mais recentes
        </p>
      )}
    </section>
  )
}
