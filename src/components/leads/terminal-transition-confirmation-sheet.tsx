"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  LOSS_REASON_VALUES,
  type LossReason,
  lossReasonLabel,
  statusLabel,
  type SubmissionStatus,
  type TerminalTransitionMetadata,
} from "@/domains/leads"
import { brlToCents, fmtBRL } from "@/lib/brl"

type TerminalTransitionStatus = Extract<SubmissionStatus, "won" | "lost">

interface TerminalTransitionConfirmationSheetProps {
  open: boolean
  targetStatus: TerminalTransitionStatus
  subjectLabel: string
  onOpenChange: (open: boolean) => void
  onConfirm: (metadata: TerminalTransitionMetadata) => void | Promise<void>
}

const MAX_CLOSED_CENTS = 100_000_000

export function TerminalTransitionConfirmationSheet({
  open,
  targetStatus,
  subjectLabel,
  onOpenChange,
  onConfirm,
}: TerminalTransitionConfirmationSheetProps) {
  const [closedValue, setClosedValue] = useState("")
  const [lossReason, setLossReason] = useState<LossReason | "">("")
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const closedCents = brlToCents(closedValue)
  const wonValid = closedCents > 0 && closedCents <= MAX_CLOSED_CENTS
  const selectedLossReason = lossReason === "" ? null : lossReason
  const lostValid = selectedLossReason !== null
  const isWon = targetStatus === "won"

  function close() {
    if (submitting) return
    onOpenChange(false)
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
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : close())}>
      <SheetContent
        side="bottom"
        role="alertdialog"
        className="border border-border bg-background md:bottom-auto md:left-1/2 md:max-w-md md:-translate-x-1/2 md:top-1/2 md:rounded-2xl md:-translate-y-1/2"
      >
        <SheetHeader>
          <SheetTitle>
            Marcar {subjectLabel} como {statusLabel(targetStatus)}?
          </SheetTitle>
          <SheetDescription>Esta ação não pode ser desfeita.</SheetDescription>
        </SheetHeader>

        <div className="px-6 pb-2">
          {isWon ? (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Valor fechado (R$)
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="ex: 1.500,00"
                value={closedValue}
                onChange={(e) => setClosedValue(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-label="Valor fechado"
                aria-invalid={(touched && !wonValid) || undefined}
                aria-describedby={touched && !wonValid ? "terminal-won-error" : undefined}
                className="h-11 rounded-lg border border-input bg-card px-3.5 font-mono text-sm tabular-nums"
              />
              {closedCents > 0 && (
                <p className="font-mono text-xs tabular-nums text-muted-foreground">R$ {fmtBRL(closedCents)}</p>
              )}
              {touched && !wonValid && (
                <span id="terminal-won-error" role="alert" className="text-xs text-destructive">
                  Informe um valor maior que zero.
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Motivo da perda
              </span>
              <select
                aria-label="Motivo da perda"
                value={lossReason}
                onChange={(e) => {
                  const next = e.target.value
                  setLossReason(next === "" ? "" : (next as LossReason))
                }}
                onBlur={() => setTouched(true)}
                aria-invalid={(touched && !lostValid) || undefined}
                aria-describedby={touched && !lostValid ? "terminal-lost-error" : undefined}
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
                <span id="terminal-lost-error" role="alert" className="text-xs text-destructive">
                  Selecione um motivo.
                </span>
              )}
            </div>
          )}
        </div>

        <SheetFooter className="gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button variant="ghost" onClick={close} disabled={submitting} className="flex-1">
            Cancelar
          </Button>
          <Button
            variant={isWon ? "success" : "destructive"}
            onClick={() => void submit()}
            disabled={submitting || (isWon ? !wonValid : !lostValid)}
            className="flex-1"
          >
            Marcar como {statusLabel(targetStatus)}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
