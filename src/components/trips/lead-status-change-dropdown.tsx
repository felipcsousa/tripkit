"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import {
  LEAD_STAGES,
  LOSS_REASON_VALUES,
  lossReasonLabel,
  type SubmissionStatus,
} from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showError, showSuccess } from "@/lib/feedback"
import { brlToCents } from "@/lib/brl"

const PIPELINE_STAGES: SubmissionStatus[] = ["new", "contacted", "negotiating", "won", "lost"]

const MAX_CLOSED_CENTS = 100_000_000

interface Props {
  submissionId: string
  travelerName: string
  currentStatus: SubmissionStatus
  triggerClassName: string
  triggerAriaLabel: string
  triggerContent: ReactNode
  align?: "start" | "end"
  onComplete?: () => void | Promise<void>
  onBeforeChange?: (target: SubmissionStatus) => boolean | Promise<boolean>
}

export function LeadStatusChangeDropdown({
  submissionId,
  travelerName,
  currentStatus,
  triggerClassName,
  triggerAriaLabel,
  triggerContent,
  align = "end",
  onComplete,
  onBeforeChange,
}: Props) {
  const router = useRouter()
  const [pendingConfirm, setPendingConfirm] = useState<"won" | "lost" | null>(null)
  const [closedValue, setClosedValue] = useState("")
  const [lossReason, setLossReason] = useState("")
  const [touched, setTouched] = useState<Record<"won" | "lost", boolean>>({ won: false, lost: false })
  const [busy, setBusy] = useState(false)

  const closedCents = brlToCents(closedValue)
  const wonValid = closedCents > 0 && closedCents <= MAX_CLOSED_CENTS
  const lostValid = lossReason !== ""

  function resetDialog() {
    setPendingConfirm(null)
    setClosedValue("")
    setLossReason("")
    setTouched({ won: false, lost: false })
  }

  async function handleStatusChange(target: SubmissionStatus, metadata: Record<string, unknown>) {
    setBusy(true)
    try {
      const fd = new FormData()
      fd.set("toStatus", target)
      fd.set("metadata", JSON.stringify(metadata))
      const result = await updateSubmissionStatusAction(submissionId, fd)
      if (isActionError(result)) {
        showError(result.error)
        return
      }
      const label = LEAD_STAGES.find((s) => s.key === target)?.label ?? target
      showSuccess(`${travelerName} movido para ${label}`)
      resetDialog()
      if (onComplete) {
        await onComplete()
      } else {
        router.refresh()
      }
    } finally {
      setBusy(false)
    }
  }

  async function onMenuItemClick(target: SubmissionStatus) {
    if (onBeforeChange) {
      const proceed = await onBeforeChange(target)
      if (!proceed) return
    }
    if (target === "won" || target === "lost") {
      setPendingConfirm(target)
      return
    }
    void handleStatusChange(target, {})
  }

  function confirmPending() {
    if (!pendingConfirm) return
    if (pendingConfirm === "won") {
      if (!wonValid) {
        setTouched((prev) => ({ ...prev, won: true }))
        return
      }
      void handleStatusChange("won", { closed_value_cents: closedCents })
      return
    }
    if (!lostValid) {
      setTouched((prev) => ({ ...prev, lost: true }))
      return
    }
    void handleStatusChange("lost", { loss_reason: lossReason })
  }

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
          {PIPELINE_STAGES.filter((stage) => stage !== currentStatus).map((stage) => (
            <DropdownMenuItem key={stage} onClick={() => void onMenuItemClick(stage)}>
              Mover para {LEAD_STAGES.find((s) => s.key === stage)?.label ?? stage}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {pendingConfirm && (
        <Sheet
          open
          onOpenChange={(open) => {
            if (open) return
            if (busy) return
            resetDialog()
          }}
        >
          <SheetContent
            side="bottom"
            role="alertdialog"
            className="gap-0 md:max-w-md md:!start-1/2 md:!end-auto md:!bottom-auto md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl border border-border bg-background"
          >
            <SheetHeader className="p-5 pb-0">
              <SheetTitle>
                Marcar {travelerName} como{" "}
                {LEAD_STAGES.find((s) => s.key === pendingConfirm)?.label ?? pendingConfirm}?
              </SheetTitle>
              <SheetDescription>Esta ação não pode ser desfeita.</SheetDescription>
            </SheetHeader>
            <div className="px-5 py-4">
              {pendingConfirm === "won" ? (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Valor fechado (R$)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="ex: 1.500,00"
                    value={closedValue}
                    onChange={(e) => setClosedValue(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, won: true }))}
                    aria-label="Valor fechado"
                    aria-invalid={(touched.won && !wonValid) || undefined}
                    aria-describedby={touched.won && !wonValid ? "status-won-error" : undefined}
                    className="h-11 rounded-lg border border-input bg-card px-3.5 font-mono text-sm"
                  />
                  {touched.won && !wonValid && (
                    <span id="status-won-error" role="alert" className="text-xs text-destructive">
                      Informe um valor maior que zero.
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Motivo da perda
                  </span>
                  <select
                    aria-label="Motivo da perda"
                    value={lossReason}
                    onChange={(e) => setLossReason(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, lost: true }))}
                    aria-invalid={(touched.lost && !lostValid) || undefined}
                    aria-describedby={touched.lost && !lostValid ? "status-lost-error" : undefined}
                    className="h-11 rounded-lg border border-input bg-card px-3.5 text-sm"
                  >
                    <option value="">Selecione…</option>
                    {LOSS_REASON_VALUES.map((r) => (
                      <option key={r} value={r}>
                        {lossReasonLabel(r)}
                      </option>
                    ))}
                  </select>
                  {touched.lost && !lostValid && (
                    <span id="status-lost-error" role="alert" className="text-xs text-destructive">
                      Selecione um motivo.
                    </span>
                  )}
                </div>
              )}
            </div>
            <SheetFooter className="mt-0 md:flex-row gap-2 px-5 pb-5 pt-0">
              <Button
                variant="ghost"
                onClick={resetDialog}
                disabled={busy}
                className="flex-1"
              >
                Cancelar
              </Button>
              <Button
                variant={pendingConfirm === "lost" ? "destructive" : "success"}
                onClick={confirmPending}
                disabled={busy || (pendingConfirm === "won" ? !wonValid : !lostValid)}
                className="flex-1"
              >
                Marcar como {LEAD_STAGES.find((s) => s.key === pendingConfirm)?.label ?? pendingConfirm}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
