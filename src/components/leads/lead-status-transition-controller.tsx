"use client"

import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ResponsiveConfirm,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { TerminalTransitionConfirm } from "@/components/leads/terminal-transition-confirm"
import {
  isRevenueStatus,
  statusLabel,
  type SubmissionStatus,
  type TerminalTransitionMetadata,
} from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showError, showSuccess } from "@/lib/feedback"

const DEFAULT_STAGES: SubmissionStatus[] = [
  "new",
  "contacted",
  "negotiating",
  "won",
  "lost",
]

/**
 * Explicit plan knowledge for revenue-exit UX:
 * - `active` / `none`: drawer (known from paymentPlanBundle)
 * - `unknown`: list/bulk surfaces without plan signal — server guard applies
 */
export type ActivePlanState = "active" | "none" | "unknown"

export type LeadStatusTransitionControllerProps = {
  submissionId: string
  travelerFirstName: string
  currentStatus: SubmissionStatus
  /** Required — never default unknown to "safe". */
  activePlanState: ActivePlanState
  triggerClassName: string
  triggerAriaLabel: string
  triggerContent: ReactNode
  align?: "start" | "end"
  onComplete?: () => void | Promise<void>
  stages?: SubmissionStatus[]
}

/** Single pending transition descriptor (orthogonal flags, not dual phases). */
type PendingTransition = {
  target: SubmissionStatus
  requiresTerminalMetadata: boolean
  requiresArchiveConfirm: boolean
}

function isTerminalStatus(status: SubmissionStatus): status is "won" | "lost" {
  return status === "won" || status === "lost"
}

/**
 * Thin UI for lead status change: menu → optional confirm → one server action.
 * Archive of active payment plans is owned by `updateSubmissionStatusAction`
 * when `confirmArchive=1` is set.
 */
export function LeadStatusTransitionController({
  submissionId,
  travelerFirstName,
  currentStatus,
  activePlanState,
  triggerClassName,
  triggerAriaLabel,
  triggerContent,
  align = "end",
  onComplete,
  stages: stagesProp,
}: LeadStatusTransitionControllerProps) {
  const [pending, setPending] = useState<PendingTransition | null>(null)
  const [busy, setBusy] = useState(false)

  const stages = (stagesProp ?? DEFAULT_STAGES).filter(
    (stage) => stage !== currentStatus,
  )

  function isLeavingRevenue(target: SubmissionStatus): boolean {
    return isRevenueStatus(currentStatus) && !isRevenueStatus(target)
  }

  /** Only known-active plans pre-empt a confirm. Unknown relies on server. */
  function requiresArchiveConfirm(target: SubmissionStatus): boolean {
    return activePlanState === "active" && isLeavingRevenue(target)
  }

  function goIdle() {
    if (busy) return
    setPending(null)
  }

  async function submit(
    target: SubmissionStatus,
    metadata: Record<string, unknown>,
    confirmArchive: boolean,
  ) {
    setBusy(true)
    try {
      const fd = new FormData()
      fd.set("toStatus", target)
      fd.set("metadata", JSON.stringify(metadata))
      if (confirmArchive) {
        fd.set("confirmArchive", "1")
      }

      const result = await updateSubmissionStatusAction(submissionId, fd)
      if (isActionError(result)) {
        showError(result.error)
        return
      }

      showSuccess(
        `${travelerFirstName} movido para ${statusLabel(target)}`,
      )
      setPending(null)
      if (onComplete) {
        await onComplete()
      }
    } finally {
      setBusy(false)
    }
  }

  function onMenuItemClick(target: SubmissionStatus) {
    const archiveConfirm = requiresArchiveConfirm(target)
    const terminal = isTerminalStatus(target)

    if (terminal || archiveConfirm) {
      setPending({
        target,
        requiresTerminalMetadata: terminal,
        requiresArchiveConfirm: archiveConfirm,
      })
      return
    }

    void submit(target, {}, false)
  }

  function onTerminalConfirm(metadata: TerminalTransitionMetadata) {
    if (!pending?.requiresTerminalMetadata) return
    void submit(pending.target, metadata, pending.requiresArchiveConfirm)
  }

  function onArchiveOnlyConfirm() {
    if (!pending || pending.requiresTerminalMetadata) return
    void submit(pending.target, {}, pending.requiresArchiveConfirm)
  }

  const showTerminalConfirm =
    pending !== null && pending.requiresTerminalMetadata
  const showArchiveOnlyConfirm =
    pending !== null &&
    pending.requiresArchiveConfirm &&
    !pending.requiresTerminalMetadata

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={triggerClassName}
          aria-label={triggerAriaLabel}
        >
          {triggerContent}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="min-w-48">
          {stages.map((stage) => (
            <DropdownMenuItem
              key={stage}
              onClick={() => onMenuItemClick(stage)}
            >
              Mover para {statusLabel(stage)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {showTerminalConfirm && pending && isTerminalStatus(pending.target) ? (
        <TerminalTransitionConfirm
          open
          targetStatus={pending.target}
          subjectLabel={travelerFirstName}
          revenueExitWarning={pending.requiresArchiveConfirm}
          busy={busy}
          onCancel={goIdle}
          onConfirm={onTerminalConfirm}
        />
      ) : null}

      {showArchiveOnlyConfirm ? (
        <ResponsiveConfirm
          open
          destructive
          title="Confirmar saída de Ganho"
          description="Ao sair de Ganho, parcelas pendentes serão canceladas e o plano será arquivado. Pagamentos já registrados serão mantidos."
          showCloseButton={false}
          onOpenChange={(next) => {
            if (next) return
            if (busy) return
            goIdle()
          }}
        >
          <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              variant="ghost"
              onClick={goIdle}
              disabled={busy}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive-solid"
              onClick={onArchiveOnlyConfirm}
              disabled={busy}
              className="flex-1"
            >
              {busy ? "Confirmando…" : "Confirmar"}
            </Button>
          </ResponsiveConfirmFooter>
        </ResponsiveConfirm>
      ) : null}
    </>
  )
}
