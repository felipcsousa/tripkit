import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import { formatRelativeTime } from "@/lib/format"

const PIPELINE_ORDER: SubmissionStatus[] = ["new", "contacted", "negotiating", "won", "lost"]

interface Props {
  currentStatus: SubmissionStatus
  statusSince?: string
  onSelect: (key: SubmissionStatus) => void
  disabled?: boolean
  flush?: boolean
}

function isDone(current: SubmissionStatus, stage: SubmissionStatus): boolean {
  const activeStages: SubmissionStatus[] = ["new", "contacted", "negotiating"]
  if (stage === "won" || stage === "lost") return false
  const currentIdx = activeStages.indexOf(current)
  const stageIdx = activeStages.indexOf(stage)
  if (currentIdx === -1) return false
  return stageIdx < currentIdx
}

export function LeadDrawerStatusStepper({ currentStatus, statusSince, onSelect, disabled = false, flush }: Props) {
  return (
    <Panel title="Status" flush={flush}>
      <ol className="flex items-start gap-1" role="list">
        {PIPELINE_ORDER.map((stage, idx) => {
          const current = currentStatus === stage
          const done = isDone(currentStatus, stage)
          const isLast = idx === PIPELINE_ORDER.length - 1
          const dotClasses = current
            ? "bg-card text-foreground border-foreground ring-2 ring-primary"
            : done
              ? "bg-foreground text-background border-foreground"
              : "bg-card text-muted-foreground border-border"
          const labelClasses = current
            ? "text-xs font-semibold text-foreground"
            : "text-xs font-medium text-muted-foreground"
          return (
            <li key={stage} className="flex-1 min-w-0 flex flex-col items-center">
              <div className="flex items-center w-full">
                <div className="flex-1 h-0.5 bg-border rounded-full" aria-hidden="true" />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={`Mudar status para ${statusLabel(stage)}`}
                  aria-current={current ? "step" : undefined}
                  disabled={disabled || current}
                  onClick={() => onSelect(stage)}
                  className={`size-7 rounded-full border-2 shrink-0 min-h-11 min-w-11 md:min-h-9 md:min-w-9 ${dotClasses}`}
                >
                  {done ? (
                    <Check className="size-3.5" />
                  ) : (
                    <span className="text-[10px] font-semibold tabular-nums">{idx + 1}</span>
                  )}
                </Button>
                <div
                  className={`flex-1 h-0.5 rounded-full ${isLast ? "bg-transparent" : "bg-border"}`}
                  aria-hidden="true"
                />
              </div>
              <span className={`mt-2 text-center px-1 leading-tight ${labelClasses}`}>
                {statusLabel(stage)}
              </span>
              {current && statusSince && (
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  há {formatRelativeTime(statusSince)}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
