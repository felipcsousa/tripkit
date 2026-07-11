import { Check } from "lucide-react"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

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

/**
 * Read-only pipeline visualization for the lead drawer.
 * Not interactive — "Mudar status" owns transitions (option C).
 */
export function LeadDrawerStatusStepper({ currentStatus, statusSince }: Props) {
  return (
    <div
      className="space-y-4"
      data-testid="lead-drawer-status-stepper"
      aria-label={`Pipeline do lead: ${statusLabel(currentStatus)}`}
    >
      <ol
        className="flex items-start gap-0.5 sm:gap-1"
        role="list"
        aria-label="Estágios ativos"
      >
        {ACTIVE_STAGES.map((stage, idx) => {
          const current = currentStatus === stage
          const done = isDone(currentStatus, stage)
          const isLast = idx === ACTIVE_STAGES.length - 1
          const filled = isConnectorFilled(idx, currentStatus)
          return (
            <li
              key={stage}
              className="flex min-w-0 flex-1 flex-col items-center"
              data-stage={stage}
              data-current={current || undefined}
            >
              <div className="flex w-full items-center">
                <div
                  className={cn(
                    "h-0.5 flex-1 rounded-full",
                    idx === 0
                      ? "bg-transparent"
                      : filled
                        ? "bg-foreground"
                        : "bg-border",
                  )}
                  aria-hidden="true"
                />
                <div
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full",
                    done || current
                      ? "bg-foreground text-background"
                      : "border-2 border-border bg-card",
                    current && "ring-2 ring-foreground/15 ring-offset-2 ring-offset-card",
                  )}
                >
                  {done && !current ? <Check className="size-3.5" /> : null}
                </div>
                <div
                  className={cn(
                    "h-0.5 flex-1 rounded-full",
                    isLast
                      ? "bg-transparent"
                      : filled
                        ? "bg-foreground"
                        : "bg-border",
                  )}
                  aria-hidden="true"
                />
              </div>
              <span
                className={cn(
                  "mt-2 max-w-full px-0.5 text-center text-[11px] leading-tight sm:px-1 sm:text-xs",
                  current
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground",
                )}
              >
                {statusLabel(stage)}
              </span>
              {current && statusSince ? (
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {formatRelativeTime(statusSince)}
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>

      <div
        className="flex items-start gap-2 border-t border-border-hairline pt-3 sm:gap-3"
        aria-label="Estágios finais"
      >
        {TERMINAL_STAGES.map((stage) => {
          const current = currentStatus === stage
          return (
            <div
              key={stage}
              className="flex flex-1 flex-col items-center gap-1"
              data-stage={stage}
              data-current={current || undefined}
            >
              <div
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5",
                  current
                    ? stage === "won"
                      ? "bg-foreground text-background"
                      : "bg-accent-terracota-soft text-accent-terracota"
                    : "border border-border text-muted-foreground",
                  current &&
                    stage === "lost" &&
                    "ring-2 ring-accent-terracota/25 ring-offset-2 ring-offset-card",
                  current &&
                    stage === "won" &&
                    "ring-2 ring-foreground/15 ring-offset-2 ring-offset-card",
                )}
              >
                <span
                  className={cn(
                    "size-[6px] shrink-0 rounded-full",
                    current
                      ? stage === "won"
                        ? "bg-background"
                        : "bg-accent-terracota"
                      : "bg-muted-foreground",
                  )}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium leading-none">
                  {statusLabel(stage)}
                </span>
              </div>
              {current && statusSince ? (
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {formatRelativeTime(statusSince)}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
