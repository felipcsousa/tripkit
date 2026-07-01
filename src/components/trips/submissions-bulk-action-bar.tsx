"use client"

import { Fragment, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { bulkUpdateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showSuccess, showError } from "@/lib/feedback"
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

function ClosedValueInput({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <label className="flex min-h-11 min-w-11 items-center justify-center md:min-h-9 md:min-w-9">
      <input
        type="number"
        min={0}
        max={MAX_CLOSED_CENTS}
        step={1}
        placeholder="Valor fechado em centavos (ex: 150000 = R$ 1.500,00)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Valor fechado"
        className="h-9 w-64 rounded-md border border-input bg-card px-3 text-sm"
      />
    </label>
  )
}

function LossReasonSelect({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <label className="flex min-h-11 min-w-11 items-center justify-center md:min-h-9 md:min-w-9">
      <select
        aria-label="Motivo da perda"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-card px-3 text-sm"
      >
        <option value="">Selecione…</option>
        {LOSS_REASON_VALUES.map((r) => (
          <option key={r} value={r}>
            {lossReasonLabel(r)}
          </option>
        ))}
      </select>
    </label>
  )
}

type FormField = {
  value: string
  onChange: (next: string) => void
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

// Display order — pipeline progression first, terminal outcomes last.
const DISPLAY_ORDER: SubmissionStatus[] = ["contacted", "negotiating", "won", "lost"]

// Cap on the closed_value_cents field (matches the HTML `max` so users
// can't bypass it via devtools paste). Server-side `.int()` +
// `.nonnegative()` in `STATUS_EXTRAS.won` is the hard ceiling.
const MAX_CLOSED_CENTS = 99999999999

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
  const router = useRouter()

  if (selectedCount === 0) return null

  const closedCents = Number(closedValue)
  const wonValid =
    Number.isInteger(closedCents) && closedCents > 0 && closedCents <= MAX_CLOSED_CENTS
  const lostValid = lossReason !== ""

  // Form state lookup keyed by form-kind. The render loop and the submit
  // callback both read from here so status→{input, value, validity,
  // metadata} lives in exactly one place. Two-term union because there
  // are only two form kinds (won, lost) and the kinds' state is
  // genuinely different shapes — collapsing into a generic record
  // would erase the type-level guarantee that the kind and its value
  // match.
  function formStateFor(s: "won" | "lost"): {
    value: string
    setValue: (next: string) => void
    isValid: boolean
    metadata: Record<string, unknown>
  } {
    if (s === "won") {
      return {
        value: closedValue,
        setValue: setClosedValue,
        isValid: wonValid,
        metadata: { closed_value_cents: closedCents },
      }
    }
    return {
      value: lossReason,
      setValue: setLossReason,
      isValid: lostValid,
      metadata: { loss_reason: lossReason },
    }
  }

  function resetForm() {
    setExpanded(null)
    setClosedValue("")
    setLossReason("")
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
      if (!f.isValid) return
      setBusyStatus(toStatus)
      startTransition(() => {
        void fire(toStatus, f.metadata)
      })
      return
    }
    setBusyStatus(toStatus)
    startTransition(() => {
      void fire(toStatus, {})
    })
  }

  async function fire(toStatus: SubmissionStatus, metadata: Record<string, unknown>) {
    try {
      const result = await bulkUpdateSubmissionStatusAction(submissionIds, toStatus, tripId, metadata)
      if (isActionError(result)) {
        // Keep selection + form state so the user can retry without
        // re-selecting or re-entering the value.
        showError(result.error)
        return
      }
      showSuccess(`${selectedCount} ${selectedCount === 1 ? "lead movido" : "leads movidos"} para ${statusLabel(toStatus)}`)
      // Both kinds clear the selection on success. For form kinds,
      // also wipe the form values so the bar is fully reset for the
      // next batch.
      if (STATUS_CONFIG[toStatus].kind === "form") resetForm()
      onClear()
      router.refresh()
    } finally {
      setBusyStatus(null)
    }
  }

  const disabledByBusy = busyStatus !== null

  return (
    <div
      role="region"
      aria-label="Ações em massa"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3"
    >
      <span className="text-sm font-medium">
        {selectedCount} {selectedCount === 1 ? "selecionado" : "selecionados"}
        {hiddenByFilter > 0 && (
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            (+{hiddenByFilter} {hiddenByFilter === 1 ? "oculto" : "ocultos"} pelo filtro)
          </span>
        )}
      </span>

      {DISPLAY_ORDER.map((s) => {
        const cfg = STATUS_CONFIG[s]
        if (cfg.kind === "direct") {
          return (
            <Button
              key={s}
              type="button"
              onClick={() => submit(s)}
              disabled={disabledByBusy}
              aria-busy={disabledByBusy || undefined}
            >
              Marcar como {statusLabel(s)}
            </Button>
          )
        }
        const sK = s as "won" | "lost"
        const f = formStateFor(sK)
        const isActive = expanded === sK
        const Input = cfg.Form as React.FC<FormField>
        return (
          <Fragment key={s}>
            <Button
              type="button"
              variant="outline"
              onClick={() => submit(s)}
              disabled={disabledByBusy}
              aria-busy={disabledByBusy || undefined}
              aria-expanded={isActive}
            >
              Marcar como {statusLabel(s)}
            </Button>
            {isActive && (
              <div className="flex items-center gap-2">
                <Input value={f.value} onChange={f.setValue} />
                <Button
                  type="button"
                  onClick={() => submit(s)}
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

      <Button type="button" variant="ghost" onClick={onClear} disabled={disabledByBusy}>
        Limpar
      </Button>
    </div>
  )
}
