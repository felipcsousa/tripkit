"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import {
  LOSS_REASON_VALUES,
  type LossReason,
  lossReasonLabel,
  statusLabel,
  type SubmissionStatus,
  type TerminalTransitionMetadata,
} from "@/domains/leads"
import { brlToCents, fmtBRL } from "@/lib/brl"
import { cn } from "@/lib/utils"

export type TerminalTransitionConfirmProps = {
  open: boolean
  targetStatus: "won" | "lost"
  subjectLabel: string
  /** Current pipeline status — shown as "de X → Y" for orientation. */
  fromStatus?: SubmissionStatus
  /** When true, show archive-plan warning above the terminal fields */
  revenueExitWarning?: boolean
  busy?: boolean
  /**
   * Scrim when stacking above another surface (drawer). Prefer strong dim
   * over extra blur — see product register / glassmorphism ban.
   */
  scrim?: "default" | "strong"
  onCancel: () => void
  onConfirm: (metadata: TerminalTransitionMetadata) => void | Promise<void>
}

const MAX_CLOSED_CENTS = 100_000_000

function descriptionFor(target: "won" | "lost"): string {
  if (target === "won") {
    return "O valor fechado fica no histórico; você pode corrigir o status depois se precisar."
  }
  return "O motivo fica no histórico e ajuda a entender as perdas; você pode corrigir o status depois se precisar."
}

/**
 * Shared terminal status confirmation (won/lost) built on
 * `ResponsiveConfirm`. Collects closed value or loss reason, optional
 * revenue-exit warning, and confirms with domain metadata.
 */
export function TerminalTransitionConfirm({
  open,
  targetStatus,
  subjectLabel,
  fromStatus,
  revenueExitWarning = false,
  busy = false,
  scrim = "default",
  onCancel,
  onConfirm,
}: TerminalTransitionConfirmProps) {
  const [closedValue, setClosedValue] = useState("")
  const [lossReason, setLossReason] = useState<LossReason | "">("")
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const isBusy = busy || submitting
  const closedCents = brlToCents(closedValue)
  const wonOverMax = closedCents > MAX_CLOSED_CENTS
  const wonValid = closedCents > 0 && !wonOverMax
  const selectedLossReason = lossReason === "" ? null : lossReason
  const lostValid = selectedLossReason !== null
  const isWon = targetStatus === "won"
  // Destructive chrome is for archive/cancel-plan risk, not for "Perdido"
  // itself (problem language lives in CTA + reason chips — One Voice).
  const destructiveChrome = revenueExitWarning

  function wonErrorMessage(): string {
    if (wonOverMax) {
      return "Informe um valor de até R$ 1.000.000,00."
    }
    return "Informe um valor maior que zero."
  }

  function handleCancel() {
    if (isBusy) return
    onCancel()
  }

  async function submit() {
    setTouched(true)
    if (isWon ? !wonValid : !lostValid) return

    setSubmitting(true)
    try {
      if (isWon) {
        await onConfirm({ closed_value_cents: closedCents })
      } else {
        if (selectedLossReason === null) return
        await onConfirm({ loss_reason: selectedLossReason })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ResponsiveConfirm
      open={open}
      destructive={destructiveChrome}
      scrim={scrim}
      title={`Marcar ${subjectLabel} como ${statusLabel(targetStatus)}?`}
      description={descriptionFor(targetStatus)}
      showCloseButton={false}
      onOpenChange={(next) => {
        if (next) return
        if (isBusy) return
        onCancel()
      }}
    >
      <ResponsiveConfirmBody className="flex flex-col gap-3">
        {fromStatus ? (
          <p
            className="font-mono text-xs tabular-nums text-muted-foreground"
            data-testid="terminal-status-transition"
          >
            {statusLabel(fromStatus)}
            <span
              className="mx-1.5 text-muted-foreground"
              aria-hidden="true"
            >
              →
            </span>
            <span
              className={cn(
                "font-sans text-xs font-semibold",
                isWon ? "text-foreground" : "text-accent-terracota",
              )}
            >
              {statusLabel(targetStatus)}
            </span>
          </p>
        ) : null}

        {revenueExitWarning ? (
          <p className="rounded-lg bg-accent-terracota-soft px-3 py-2 text-sm text-accent-terracota">
            Ao sair de Ganho, parcelas pendentes serão canceladas e o plano será
            arquivado. Pagamentos já registrados serão mantidos.
          </p>
        ) : null}

        {isWon ? (
          <div className="flex flex-col gap-1">
            <label
              htmlFor="terminal-closed-value"
              className="text-sm font-medium text-muted-foreground"
            >
              Valor fechado (R$)
            </label>
            <input
              id="terminal-closed-value"
              type="text"
              inputMode="decimal"
              placeholder="ex: 1.500,00"
              maxLength={20}
              value={closedValue}
              onChange={(e) => setClosedValue(e.target.value.slice(0, 20))}
              onBlur={() => setTouched(true)}
              aria-label="Valor fechado"
              aria-invalid={(touched && !wonValid) || undefined}
              aria-describedby={
                touched && !wonValid ? "terminal-won-error" : undefined
              }
              disabled={isBusy}
              className="h-11 rounded-lg border border-input bg-card px-3.5 font-mono text-sm tabular-nums"
            />
            {closedCents > 0 && !wonOverMax && (
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                R$ {fmtBRL(closedCents)}
              </p>
            )}
            {touched && !wonValid && (
              <span
                id="terminal-won-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {wonErrorMessage()}
              </span>
            )}
          </div>
        ) : (
          <fieldset className="flex flex-col gap-3 border-0 p-0">
            <legend className="mb-0.5 text-sm font-medium text-muted-foreground">
              Motivo da perda
            </legend>
            <div
              role="radiogroup"
              aria-label="Motivo da perda"
              aria-invalid={(touched && !lostValid) || undefined}
              aria-describedby={
                touched && !lostValid ? "terminal-lost-error" : undefined
              }
              className="flex flex-wrap gap-2"
            >
              {LOSS_REASON_VALUES.map((reason) => {
                const selected = lossReason === reason
                return (
                  <button
                    key={reason}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isBusy}
                    onClick={() => {
                      setLossReason(reason)
                      setTouched(true)
                    }}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                      selected
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-foreground hover:bg-muted",
                      isBusy && "opacity-50",
                    )}
                  >
                    {lossReasonLabel(reason)}
                  </button>
                )
              })}
            </div>
            {touched && !lostValid && (
              <span
                id="terminal-lost-error"
                role="alert"
                className="text-xs text-destructive"
              >
                Selecione um motivo.
              </span>
            )}
          </fieldset>
        )}
      </ResponsiveConfirmBody>

      <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          onClick={handleCancel}
          disabled={isBusy}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button
          variant={isWon ? "dark" : "destructive-solid"}
          onClick={() => void submit()}
          disabled={isBusy || (isWon ? !wonValid : !lostValid)}
          className="flex-1"
        >
          Marcar como {statusLabel(targetStatus)}
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
