"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { TerminalTransitionConfirmationSheet } from "@/components/leads/terminal-transition-confirmation-sheet"
import { bulkUpdateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import {
  statusLabel,
  type SubmissionStatus,
  type TerminalTransitionMetadata,
} from "@/domains/leads"
import { showError, showSuccess } from "@/lib/feedback"

interface SubmissionsBulkActionBarProps {
  selectedCount: number
  /** Number of originally-selected ids hidden by the current filter.
   * Surfaced as "(+N ocultos pelo filtro)" so the user knows their
   * filter has hidden rows from the bulk batch. 0 when no rows are hidden. */
  hiddenByFilter: number
  tripId: string
  submissionIds: string[]
  onClear: () => void
}

export function SubmissionsBulkActionBar({
  selectedCount,
  hiddenByFilter,
  tripId,
  submissionIds,
  onClear,
}: SubmissionsBulkActionBarProps) {
  const [busyStatus, setBusyStatus] = useState<SubmissionStatus | null>(null)
  const [terminalTarget, setTerminalTarget] = useState<"won" | "lost" | null>(null)
  const router = useRouter()

  if (selectedCount === 0) return null

  async function fire(toStatus: SubmissionStatus, metadata: Record<string, unknown>) {
    setBusyStatus(toStatus)
    try {
      const result = await bulkUpdateSubmissionStatusAction(submissionIds, toStatus, tripId, metadata)
      if (isActionError(result)) {
        showError(result.error)
        return
      }
      showSuccess(`${selectedCount} ${selectedCount === 1 ? "lead movido" : "leads movidos"} para ${statusLabel(toStatus)}`)
      setTerminalTarget(null)
      onClear()
      router.refresh()
    } finally {
      setBusyStatus(null)
    }
  }

  function submit(toStatus: SubmissionStatus) {
    if (toStatus === "won" || toStatus === "lost") {
      setTerminalTarget(toStatus)
      return
    }
    void fire(toStatus, {})
  }

  function handleTerminalConfirm(metadata: TerminalTransitionMetadata) {
    if (!terminalTarget) return Promise.resolve()
    return fire(terminalTarget, metadata)
  }

  const disabledByBusy = busyStatus !== null
  const terminalSubjectLabel = `${selectedCount} ${selectedCount === 1 ? "lead selecionado" : "leads selecionados"}`

  return (
    <>
      <div
        role="region"
        aria-label="Ações em massa"
        className="flex flex-wrap items-center gap-2 border-t border-border-hairline bg-background/95 px-3 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80"
      >
        <span className="text-sm font-medium">
          {selectedCount} {selectedCount === 1 ? "selecionado" : "selecionados"}
          {hiddenByFilter > 0 && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              (+{hiddenByFilter} {hiddenByFilter === 1 ? "oculto" : "ocultos"} pelo filtro)
            </span>
          )}
        </span>

        <Button type="button" variant="ghost" onClick={onClear} disabled={disabledByBusy}>
          Limpar
        </Button>

        <div
          data-segmented="pipeline"
          role="group"
          aria-label="Avançar no pipeline"
          className="inline-flex items-center overflow-hidden rounded-lg border border-border bg-card"
        >
          <button
            type="button"
            onClick={() => submit("contacted")}
            disabled={disabledByBusy}
            aria-busy={disabledByBusy || undefined}
            className="inline-flex h-11 min-w-11 items-center justify-center border-r border-border px-3.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            Marcar como {statusLabel("contacted")}
          </button>
          <button
            type="button"
            onClick={() => submit("negotiating")}
            disabled={disabledByBusy}
            aria-busy={disabledByBusy || undefined}
            className="inline-flex h-11 min-w-11 items-center justify-center px-3.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            Marcar como {statusLabel("negotiating")}
          </button>
        </div>

        <Button
          type="button"
          variant="success"
          onClick={() => submit("won")}
          disabled={disabledByBusy}
          aria-busy={disabledByBusy || undefined}
          aria-expanded={terminalTarget === "won"}
        >
          Marcar como {statusLabel("won")}
        </Button>

        <Button
          type="button"
          variant="destructive"
          onClick={() => submit("lost")}
          disabled={disabledByBusy}
          aria-busy={disabledByBusy || undefined}
          aria-expanded={terminalTarget === "lost"}
        >
          Marcar como {statusLabel("lost")}
        </Button>
      </div>

      {terminalTarget && (
        <TerminalTransitionConfirmationSheet
          open
          targetStatus={terminalTarget}
          subjectLabel={terminalSubjectLabel}
          onOpenChange={(open) => {
            if (!open) setTerminalTarget(null)
          }}
          onConfirm={handleTerminalConfirm}
        />
      )}
    </>
  )
}
