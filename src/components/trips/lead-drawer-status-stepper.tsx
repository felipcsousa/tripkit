import { Check } from "lucide-react"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import { formatRelativeTime } from "@/lib/format"

const ACTIVE_STAGES: SubmissionStatus[] = ["new", "contacted", "negotiating"]
const TERMINAL_STAGES: SubmissionStatus[] = ["won", "lost"]

interface Props {
  currentStatus: SubmissionStatus
  statusSince?: string
}

function isDone(current: SubmissionStatus, stage: SubmissionStatus): boolean {
  if (stage === "won" || stage === "lost") return false
  if (current === "won" || current === "lost") return true
  const currentIdx = ACTIVE_STAGES.indexOf(current)
  const stageIdx = ACTIVE_STAGES.indexOf(stage)
  if (currentIdx === -1) return false
  return stageIdx < currentIdx
}

/**
 * Returns true if the connector to the RIGHT of the dot at `idx`
 * should be filled (dark). The connector is filled when the dot
 * at `idx` is done OR current (the path has reached this far).
 */
function isConnectorFilled(
  idx: number,
  current: SubmissionStatus,
): boolean {
  if (current === "won" || current === "lost") return true
  const currentIdx = ACTIVE_STAGES.indexOf(current)
  return idx < currentIdx
}

export function LeadDrawerStatusStepper({ currentStatus, statusSince }: Props) {
  return (
    <div className="space-y-4">
      <ol className="flex items-start gap-1" role="list">
        {ACTIVE_STAGES.map((stage, idx) => {
          const current = currentStatus === stage
          const done = isDone(currentStatus, stage)
          const isLast = idx === ACTIVE_STAGES.length - 1
          const dotClasses = done || current
            ? "bg-foreground text-background"
            : "border-2 border-border bg-card"
          const labelClasses = current
            ? "text-xs font-semibold text-foreground"
            : "text-xs font-medium text-muted-foreground"
          const filled = isConnectorFilled(idx, currentStatus)
          return (
            <li key={stage} className="flex-1 min-w-0 flex flex-col items-center">
              <div className="flex items-center w-full">
                <div
                  className={`flex-1 h-0.5 rounded-full ${idx === 0 ? "bg-transparent" : filled ? "bg-foreground" : "bg-border"}`}
                  aria-hidden="true"
                />
                <div
                  aria-current={current ? "step" : undefined}
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full ${dotClasses}`}
                >
                  {done && !current ? <Check className="size-3.5" /> : null}
                </div>
                <div
                  className={`flex-1 h-0.5 rounded-full ${isLast ? "bg-transparent" : filled ? "bg-foreground" : "bg-border"}`}
                  aria-hidden="true"
                />
              </div>
              <span className={`mt-2 text-center px-1 leading-tight ${labelClasses}`}>
                {statusLabel(stage)}
              </span>
              {current && statusSince && (
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {formatRelativeTime(statusSince)}
                </span>
              )}
            </li>
          )
        })}
      </ol>

      <div className="flex items-start gap-3 pt-3 border-t border-border-hairline">
        {TERMINAL_STAGES.map((stage) => {
          const current = currentStatus === stage
          const pillClasses = current
            ? stage === "won"
              ? "bg-foreground text-background"
              : "bg-accent-terracota-soft text-accent-terracota"
            : "border border-border text-muted-foreground"
          return (
            <div key={stage} className="flex-1 flex flex-col items-center gap-1">
              <div className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${pillClasses}`}>
                <span
                  className={`size-[6px] shrink-0 rounded-full ${current ? (stage === "won" ? "bg-background" : "bg-accent-terracota") : "bg-muted-foreground"}`}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium leading-none">{statusLabel(stage)}</span>
              </div>
              {current && statusSince && (
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {formatRelativeTime(statusSince)}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
