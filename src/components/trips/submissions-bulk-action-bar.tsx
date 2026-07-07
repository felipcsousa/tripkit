"use client"

import { Fragment, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { bulkUpdateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showSuccess, showError } from "@/lib/feedback"
import { brlToCents, fmtBRL } from "@/lib/brl"
import {
  LOSS_REASON_VALUES,
  lossReasonLabel,
  statusLabel,
  type SubmissionStatus,
} from "@/domains/leads"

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

function ClosedValueInput({
  value,
  onChange,
  onBlur,
  invalid,
  errorMessageId,
}: {
  value: string
  onChange: (next: string) => void
  onBlur: () => void
  invalid: boolean
  errorMessageId: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Valor fechado (R$)
      </span>
      <input
        type="text"
        inputMode="decimal"
        placeholder="ex: 1.500,00"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-label="Valor fechado"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorMessageId : undefined}
        className="h-9 w-40 rounded-md border border-input bg-card px-3 font-mono text-sm"
      />
    </div>
  )
}

function LossReasonSelect({
  value,
  onChange,
  onBlur,
  invalid,
  errorMessageId,
}: {
  value: string
  onChange: (next: string) => void
  onBlur: () => void
  invalid: boolean
  errorMessageId: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Motivo da perda
      </span>
      <select
        aria-label="Motivo da perda"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorMessageId : undefined}
        className="h-9 rounded-md border border-input bg-card px-3 text-sm"
      >
        <option value="">Selecione…</option>
        {LOSS_REASON_VALUES.map((r) => (
          <option key={r} value={r}>
            {lossReasonLabel(r)}
          </option>
        ))}
      </select>
    </div>
  )
}

type FormField = {
  value: string
  onChange: (next: string) => void
  onBlur: () => void
  invalid: boolean
  errorMessageId: string
}

type StatusConfig = {
  /** True for terminal statuses (won, lost) that open an inline sub-form. */
  kind: "direct" | "form"
  /** Sub-form input component. Required when `kind === "form"`. */
  Form?: React.FC<FormField>
}

const STATUS_CONFIG: Record<SubmissionStatus, StatusConfig> = {
  new: { kind: "direct" }, // unreachable in the bar
  contacted: { kind: "direct" },
  negotiating: { kind: "direct" },
  won: { kind: "form", Form: ClosedValueInput },
  lost: { kind: "form", Form: LossReasonSelect },
}

// Display order is now encoded in the JSX: the segmented control carries
// the two direct pipeline transitions; the terminal outcomes follow.

// Cap on the closed_value_cents field. ~R$ 1.000.000,00 is a realistic
// group-trip ceiling; the previous ~R$ 100 billion cap was theatrical.
// Server-side `.int()` + `.nonnegative()` is the hard ceiling.
const MAX_CLOSED_CENTS = 100_000_000

export function SubmissionsBulkActionBar({
  selectedCount,
  hiddenByFilter,
  tripId,
  submissionIds,
  onClear,
}: SubmissionsBulkActionBarProps) {
  const [, startTransition] = useTransition()
  const [busyStatus, setBusyStatus] = useState<SubmissionStatus | null>(null)
  const [expanded, setExpanded] = useState<"won" | "lost" | null>(null)
  const [closedValue, setClosedValue] = useState("")
  const [lossReason, setLossReason] = useState("")
  const [touched, setTouched] = useState<Record<"won" | "lost", boolean>>({
    won: false,
    lost: false,
  })
  const [pendingConfirm, setPendingConfirm] = useState<"won" | "lost" | null>(null)
  const router = useRouter()

  if (selectedCount === 0) return null

  const closedCents = brlToCents(closedValue)
  const wonValid = closedCents > 0 && closedCents <= MAX_CLOSED_CENTS
  const lostValid = lossReason !== ""

  function formStateFor(s: "won" | "lost"): {
    value: string
    setValue: (next: string) => void
    onBlur: () => void
    isValid: boolean
    errorMessageId: string
    metadata: Record<string, unknown>
  } {
    const markTouched = () => setTouched((prev) => ({ ...prev, [s]: true }))
    if (s === "won") {
      return {
        value: closedValue,
        setValue: setClosedValue,
        onBlur: markTouched,
        isValid: wonValid,
        errorMessageId: "bulk-won-error",
        metadata: { closed_value_cents: closedCents },
      }
    }
    return {
      value: lossReason,
      setValue: setLossReason,
      onBlur: markTouched,
      isValid: lostValid,
      errorMessageId: "bulk-lost-error",
      metadata: { loss_reason: lossReason },
    }
  }

  function resetForm() {
    setExpanded(null)
    setClosedValue("")
    setLossReason("")
    setTouched({ won: false, lost: false })
    setPendingConfirm(null)
  }

  function fire(toStatus: SubmissionStatus, metadata: Record<string, unknown>) {
    setBusyStatus(toStatus)
    startTransition(() => {
      void runFire(toStatus, metadata)
    })
  }

  async function runFire(toStatus: SubmissionStatus, metadata: Record<string, unknown>) {
    try {
      const result = await bulkUpdateSubmissionStatusAction(submissionIds, toStatus, tripId, metadata)
      if (isActionError(result)) {
        showError(result.error)
        return
      }
      showSuccess(`${selectedCount} ${selectedCount === 1 ? "lead movido" : "leads movidos"} para ${statusLabel(toStatus)}`)
      resetForm()
      onClear()
      router.refresh()
    } finally {
      setBusyStatus(null)
    }
  }

  function submit(toStatus: SubmissionStatus) {
    const cfg = STATUS_CONFIG[toStatus]
    if (cfg.kind === "form") {
      const s = toStatus as "won" | "lost"
      if (expanded !== s) {
        setExpanded(s)
        return
      }
      const f = formStateFor(s)
      if (!f.isValid) {
        setTouched((prev) => ({ ...prev, [s]: true }))
        return
      }
      // DESIGN.md §2 + the irreversible cost of terminal transitions:
      // EVERY batch of Ganho/Lost confirms — no exception for count=1.
      // The cost of a stray click is too high to skip the gate.
      setPendingConfirm(s)
      return
    }
    fire(toStatus, {})
  }

  function confirmPending() {
    if (!pendingConfirm) return
    const f = formStateFor(pendingConfirm)
    fire(pendingConfirm, f.metadata)
  }

  const disabledByBusy = busyStatus !== null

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

        {/* Segmented control: the two direct pipeline transitions.
            DESIGN.md §6 — neither wears yellow (not a creation CTA).
            Sharing one rounded container cuts horizontal noise. */}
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

        {/* Terminal outcomes — semantic variants. Ganho = success (green),
            Perdido = destructive (red). No yellow here either. */}
        {(["won", "lost"] as const).map((sK) => {
          const cfg = STATUS_CONFIG[sK]
          const f = formStateFor(sK)
          const isActive = expanded === sK
          const showErrorMsg = touched[sK] && !f.isValid
          const Input = cfg.Form as React.FC<FormField>
          return (
            <Fragment key={sK}>
              <Button
                type="button"
                variant={sK === "won" ? "success" : "destructive"}
                onClick={() => submit(sK)}
                disabled={disabledByBusy}
                aria-busy={disabledByBusy || undefined}
                aria-expanded={isActive}
              >
                Marcar como {statusLabel(sK)}
              </Button>
              {isActive && (
                <div className="flex flex-wrap items-end gap-2">
                  <Input
                    value={f.value}
                    onChange={f.setValue}
                    onBlur={f.onBlur}
                    invalid={showErrorMsg}
                    errorMessageId={f.errorMessageId}
                  />
                  {sK === "won" && wonValid && (
                    <span className="font-mono text-xs text-muted-foreground">
                      = R$ {fmtBRL(closedCents)}
                    </span>
                  )}
                  {showErrorMsg && (
                    <span id={f.errorMessageId} role="alert" className="text-xs text-destructive">
                      {sK === "won" ? "Informe um valor maior que zero." : "Selecione um motivo."}
                    </span>
                  )}
                  <Button
                    type="button"
                    onClick={() => submit(sK)}
                    disabled={disabledByBusy || !f.isValid}
                    aria-busy={disabledByBusy || undefined}
                  >
                    Confirmar
                  </Button>
                </div>
              )}
            </Fragment>
          )
        })}
      </div>

      {pendingConfirm && (
        <Sheet
          open
          onOpenChange={(open) => {
            if (open) return
            if (disabledByBusy) return
            setPendingConfirm(null)
          }}
        >
          <SheetContent
            side="bottom"
            role="alertdialog"
            className="md:max-w-md md:!start-1/2 md:!end-auto md:!bottom-auto md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl border border-border bg-background"
          >
            <SheetHeader>
              <SheetTitle>
                Marcar {selectedCount} {selectedCount === 1 ? "lead" : "leads"} como {statusLabel(pendingConfirm)}?
              </SheetTitle>
              <SheetDescription>
                Esta ação não pode ser desfeita.
              </SheetDescription>
            </SheetHeader>
            <SheetFooter className="gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button
                variant="ghost"
                onClick={() => setPendingConfirm(null)}
                disabled={disabledByBusy}
                className="flex-1"
              >
                Cancelar
              </Button>
              <Button
                variant={pendingConfirm === "lost" ? "destructive" : "success"}
                onClick={confirmPending}
                disabled={disabledByBusy}
                className="flex-1"
              >
                Marcar como {statusLabel(pendingConfirm)}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
