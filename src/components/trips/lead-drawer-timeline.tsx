import {
  statusLabel,
  CONTACT_METHOD_VALUES,
  LOSS_REASON_VALUES,
  type SubmissionStatus,
} from "@/domains/leads"
import { formatRelativeTime } from "@/lib/format"
import { formatMetadataChips } from "./metadata-chips"
import { getStatusColor } from "./status-color"

interface HistoryEntry {
  id: string
  from_status: SubmissionStatus | null
  to_status: SubmissionStatus
  changed_at: string
  metadata: Record<string, unknown> | null
}

const VALID_CONTACT_METHODS = new Set(CONTACT_METHOD_VALUES as readonly string[])
const VALID_LOSS_REASONS = new Set(LOSS_REASON_VALUES as readonly string[])

interface Props {
  history: HistoryEntry[]
}

export function LeadDrawerTimeline({ history }: Props) {
  return (
    <section className="border-t border-border-hairline pt-4">
      <div className="flex items-baseline gap-2 mb-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Histórico
        </h3>
        {history.length > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">{history.length}</span>
        )}
      </div>
      {history.length === 0 ? null : (
        <ol className="space-y-4">
          {history.map((h, idx) => {
            const chips = formatMetadataChips(h.metadata, {
              contactMethods: VALID_CONTACT_METHODS,
              lossReasons: VALID_LOSS_REASONS,
            })
            const isLast = idx === history.length - 1
            const fromLabel = h.from_status ? statusLabel(h.from_status) : "(início)"
            return (
              <li key={h.id} className="relative pl-7">
                <span
                  aria-hidden="true"
                  className={`absolute left-[10px] top-1 size-3.5 rounded-full border-2 border-card ${getStatusColor(h.to_status).bg}`}
                />
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[16px] top-5 bottom-0 -mb-4 w-0.5 rounded-full bg-border"
                  />
                )}
                <p className="text-sm text-foreground">
                  <span className={h.from_status ? "text-muted-foreground" : "text-muted-foreground italic"}>
                    {fromLabel}
                  </span>
                  <span className="mx-1.5 text-muted-foreground">→</span>
                  <span className="font-medium">{statusLabel(h.to_status)}</span>
                  <span className="mx-1.5 text-border-subtle">·</span>
                  <span className="text-muted-foreground">
                    <span title={new Date(h.changed_at).toLocaleString("pt-BR")}>
                      {formatRelativeTime(h.changed_at)}
                    </span>
                  </span>
                </p>
                {chips.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {chips.map((c, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-muted px-1.5 py-0.5 text-[11px] text-foreground"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
