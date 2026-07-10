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
  type TerminalTransitionMetadata,
} from "@/domains/leads"
import { brlToCents, fmtBRL } from "@/lib/brl"

export type TerminalTransitionConfirmProps = {
  open: boolean
  targetStatus: "won" | "lost"
  subjectLabel: string
  /** When true, show archive-plan warning above the terminal fields */
  revenueExitWarning?: boolean
  busy?: boolean
  onCancel: () => void
  onConfirm: (metadata: TerminalTransitionMetadata) => void | Promise<void>
}

const MAX_CLOSED_CENTS = 100_000_000

/**
 * Shared terminal status confirmation (won/lost) built on
 * `ResponsiveConfirm`. Collects closed value or loss reason, optional
 * revenue-exit warning, and confirms with domain metadata. Replaces
 * the Sheet-only terminal confirmation surfaces for drawer and list.
 */
export function TerminalTransitionConfirm({
  open,
  targetStatus,
  subjectLabel,
  revenueExitWarning = false,
  busy = false,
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
  const isDestructive = !isWon || revenueExitWarning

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
      destructive={isDestructive}
      title={`Marcar ${subjectLabel} como ${statusLabel(targetStatus)}?`}
      description="O valor e o motivo ficam no histórico; você pode corrigir o status depois se precisar."
      showCloseButton={false}
      onOpenChange={(next) => {
        if (next) return
        if (isBusy) return
        onCancel()
      }}
    >
      <ResponsiveConfirmBody className="flex flex-col gap-3">
        {revenueExitWarning ? (
          <p className="text-sm text-muted-foreground">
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
          <div className="flex flex-col gap-1">
            <label
              htmlFor="terminal-loss-reason"
              className="text-sm font-medium text-muted-foreground"
            >
              Motivo da perda
            </label>
            <select
              id="terminal-loss-reason"
              aria-label="Motivo da perda"
              value={lossReason}
              onChange={(e) => {
                const next = e.target.value
                setLossReason(next === "" ? "" : (next as LossReason))
              }}
              onBlur={() => setTouched(true)}
              aria-invalid={(touched && !lostValid) || undefined}
              aria-describedby={
                touched && !lostValid ? "terminal-lost-error" : undefined
              }
              disabled={isBusy}
              className="h-11 rounded-lg border border-input bg-card px-3.5 text-sm"
            >
              <option value="">Selecione…</option>
              {LOSS_REASON_VALUES.map((reason) => (
                <option key={reason} value={reason}>
                  {lossReasonLabel(reason)}
                </option>
              ))}
            </select>
            {touched && !lostValid && (
              <span
                id="terminal-lost-error"
                role="alert"
                className="text-xs text-destructive"
              >
                Selecione um motivo.
              </span>
            )}
          </div>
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
