"use client"

import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { PostWonBeat } from "@/components/leads/post-won-beat"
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
  onComplete?: () => void | Promise<void>
  stages?: SubmissionStatus[]
  /**
   * When true, successful won opens post_won instead of toast+idle.
   * Drawer passes true; list row keeps default false.
   */
  offerPostWonPlan?: boolean
  /** Whether "Criar plano" is enabled on post_won. */
  canCreatePlan?: boolean
  /** Fired when user chooses "Criar plano" on post_won (parent opens plan surface). */
  onRequestCreatePlan?: (ctx: { closedCents: number }) => void
}

/**
 * Option C status machine (dedicated surface, drawer stays context-only):
 * - idle → pick (stage list on ResponsiveConfirm)
 * - intermediate (no archive) → submit + close (never stacks a second overlay)
 * - terminal / archive → same surface advances to confirm step
 * - post_won → after successful won when offerPostWonPlan (no toast yet)
 *
 * Never: drawer + dropdown + confirm nested. One job, one surface.
 */
type Phase =
  | { step: "idle" }
  | { step: "pick" }
  | {
      step: "confirm"
      target: SubmissionStatus
      requiresTerminalMetadata: boolean
      requiresArchiveConfirm: boolean
    }
  | {
      step: "post_won"
      closedCents: number
      fromStatus: SubmissionStatus
    }

type TerminalConfirmPhase = {
  step: "confirm"
  target: "won" | "lost"
  requiresTerminalMetadata: true
  requiresArchiveConfirm: boolean
}

function isTerminalStatus(status: SubmissionStatus): status is "won" | "lost" {
  return status === "won" || status === "lost"
}

function isTerminalConfirmPhase(phase: Phase): phase is TerminalConfirmPhase {
  return (
    phase.step === "confirm" &&
    phase.requiresTerminalMetadata &&
    isTerminalStatus(phase.target)
  )
}

export function LeadStatusTransitionController({
  submissionId,
  travelerFirstName,
  currentStatus,
  activePlanState,
  triggerClassName,
  triggerAriaLabel,
  triggerContent,
  onComplete,
  stages: stagesProp,
  offerPostWonPlan = false,
  canCreatePlan = false,
  onRequestCreatePlan,
}: LeadStatusTransitionControllerProps) {
  const [phase, setPhase] = useState<Phase>({ step: "idle" })
  const [busy, setBusy] = useState(false)

  const stages = (stagesProp ?? DEFAULT_STAGES).filter(
    (stage) => stage !== currentStatus,
  )

  function isLeavingRevenue(target: SubmissionStatus): boolean {
    return isRevenueStatus(currentStatus) && !isRevenueStatus(target)
  }

  function requiresArchiveConfirm(target: SubmissionStatus): boolean {
    return activePlanState === "active" && isLeavingRevenue(target)
  }

  function goIdle() {
    if (busy) return
    setPhase({ step: "idle" })
  }

  function goPick() {
    if (busy) return
    setPhase({ step: "pick" })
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

      if (
        target === "won" &&
        offerPostWonPlan &&
        typeof metadata.closed_value_cents === "number"
      ) {
        setPhase({
          step: "post_won",
          closedCents: metadata.closed_value_cents,
          fromStatus: currentStatus,
        })
        return
      }

      showSuccess(
        `${travelerFirstName} movido para ${statusLabel(target)}`,
      )
      setPhase({ step: "idle" })
      if (onComplete) {
        await onComplete()
      }
    } finally {
      setBusy(false)
    }
  }

  function onStagePick(target: SubmissionStatus) {
    const archiveConfirm = requiresArchiveConfirm(target)
    const terminal = isTerminalStatus(target)

    if (terminal || archiveConfirm) {
      setPhase({
        step: "confirm",
        target,
        requiresTerminalMetadata: terminal,
        requiresArchiveConfirm: archiveConfirm,
      })
      return
    }

    void submit(target, {}, false)
  }

  function onTerminalConfirm(metadata: TerminalTransitionMetadata) {
    if (phase.step !== "confirm" || !phase.requiresTerminalMetadata) return
    void submit(phase.target, metadata, phase.requiresArchiveConfirm)
  }

  function onArchiveOnlyConfirm() {
    if (phase.step !== "confirm" || phase.requiresTerminalMetadata) return
    void submit(phase.target, {}, phase.requiresArchiveConfirm)
  }

  const machineOpen = phase.step === "pick" || phase.step === "confirm"
  const showTerminalStep = isTerminalConfirmPhase(phase)
  const showArchiveOnlyStep =
    phase.step === "confirm" &&
    phase.requiresArchiveConfirm &&
    !phase.requiresTerminalMetadata
  const showPostWon = phase.step === "post_won"

  const trigger = (
    <button
      type="button"
      className={triggerClassName}
      aria-label={triggerAriaLabel}
      onClick={goPick}
    >
      {triggerContent}
    </button>
  )

  // Terminal form owns its own ResponsiveConfirm (fields + footer).
  // Pick / archive-only share a single machine shell so we never nest
  // dropdown + confirm on the lead drawer.
  if (showTerminalStep) {
    return (
      <>
        {trigger}
        <TerminalTransitionConfirm
          open
          targetStatus={phase.target}
          fromStatus={currentStatus}
          subjectLabel={travelerFirstName}
          revenueExitWarning={phase.requiresArchiveConfirm}
          busy={busy}
          scrim="strong"
          onCancel={goIdle}
          onConfirm={onTerminalConfirm}
        />
      </>
    )
  }

  return (
    <>
      {trigger}

      {showPostWon && phase.step === "post_won" ? (
        <PostWonBeat
          open
          firstName={travelerFirstName}
          closedCents={phase.closedCents}
          fromStatus={phase.fromStatus}
          canCreatePlan={canCreatePlan}
          busy={busy}
          onCreatePlan={() => {
            onRequestCreatePlan?.({ closedCents: phase.closedCents })
            setPhase({ step: "idle" })
          }}
          onLater={async () => {
            showSuccess(
              `${travelerFirstName} movido para ${statusLabel("won")}`,
            )
            setPhase({ step: "idle" })
            await onComplete?.()
          }}
        />
      ) : null}

      {machineOpen && !showTerminalStep ? (
        <ResponsiveConfirm
          open
          destructive={showArchiveOnlyStep}
          scrim="strong"
          title={
            showArchiveOnlyStep
              ? "Confirmar saída de Ganho"
              : `Mudar status de ${travelerFirstName}`
          }
          description={
            showArchiveOnlyStep
              ? "Ao sair de Ganho, parcelas pendentes serão canceladas e o plano será arquivado. Pagamentos já registrados serão mantidos."
              : `Agora: ${statusLabel(currentStatus)}. Escolha o próximo estágio. Ganho e Perdido pedem um detalhe a mais.`
          }
          showCloseButton={false}
          onOpenChange={(next) => {
            if (next) return
            if (busy) return
            goIdle()
          }}
        >
          {phase.step === "pick" ? (
            <>
              <ResponsiveConfirmBody className="flex flex-col gap-1 px-2 pb-2">
                <ul className="flex flex-col" role="list">
                  {stages.map((stage) => (
                    <li key={stage}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onStagePick(stage)}
                        className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                      >
                        Mover para {statusLabel(stage)}
                      </button>
                    </li>
                  ))}
                </ul>
              </ResponsiveConfirmBody>
              <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button
                  variant="ghost"
                  onClick={goIdle}
                  disabled={busy}
                  className="flex-1"
                >
                  Cancelar
                </Button>
              </ResponsiveConfirmFooter>
            </>
          ) : null}

          {showArchiveOnlyStep ? (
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
          ) : null}
        </ResponsiveConfirm>
      ) : null}
    </>
  )
}
