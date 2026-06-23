"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import {
  statusLabel,
  LOSS_REASON_VALUES,
  CONTACT_METHOD_VALUES,
  lossReasonLabel,
  contactMethodLabel,
  type SubmissionStatus,
} from "@/domains/leads"

interface Props {
  targetStatus: SubmissionStatus
  onCancel: () => void
  onSave: (metadata: Record<string, unknown>) => void | Promise<void>
  saving?: boolean
}

interface FormState {
  contactMethod: string
  quotedValueCents: number
  closedValueCents: number
  bookingConfirmed: boolean
  lossReason: string
  notes: string
}

const EMPTY_STATE: FormState = {
  contactMethod: "",
  quotedValueCents: 0,
  closedValueCents: 0,
  bookingConfirmed: false,
  lossReason: "",
  notes: "",
}

const LOSS_REASONS = LOSS_REASON_VALUES.map((v) => ({ value: v, label: lossReasonLabel(v) }))
const CONTACT_METHODS = CONTACT_METHOD_VALUES.map((v) => ({ value: v, label: contactMethodLabel(v) }))

/**
 * Per-status dispatch table. Each entry:
 * - `validate`: returns true if the form is submittable
 * - `toMetadata`: projects the FormState into the server-validated shape
 *
 * Centralizes the per-status logic so adding a new status is a single
 * config entry instead of two new if-branches in `requiredMissing` and
 * `handleSubmit`.
 */
const STATUS_CONFIG: Record<SubmissionStatus, {
  validate: (s: FormState) => boolean
  toMetadata: (s: FormState) => Record<string, unknown>
}> = {
  new: {
    validate: () => true,
    toMetadata: () => ({}),
  },
  contacted: {
    validate: () => true,
    toMetadata: (s) =>
      s.contactMethod ? { contact_method: s.contactMethod } : {},
  },
  negotiating: {
    validate: () => true,
    toMetadata: (s) =>
      s.quotedValueCents > 0 ? { quoted_value_cents: s.quotedValueCents } : {},
  },
  won: {
    validate: (s) => s.closedValueCents > 0,
    toMetadata: (s) => ({
      closed_value_cents: s.closedValueCents,
      booking_confirmed: s.bookingConfirmed,
    }),
  },
  lost: {
    validate: (s) => s.lossReason !== "",
    toMetadata: (s) => ({ loss_reason: s.lossReason }),
  },
}

export function StatusExpansionForm({ targetStatus, onCancel, onSave, saving }: Props) {
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_STATE)
  const [touched, setTouched] = useState(false)

  // Reset the form whenever the parent opens it for a different status.
  // Without this, switching from "won" (with closedValueCents set) to
  // "lost" would carry the cents value over and silently mis-validate.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(EMPTY_STATE)
    setTouched(false)
  }, [targetStatus])

  const isDisabled = (saving ?? false) || submitting
  const config = STATUS_CONFIG[targetStatus]
  const requiredMissing = !config.validate(form)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (requiredMissing) return
    setSubmitting(true)
    try {
      const metadata = { ...config.toMetadata(form) }
      if (form.notes.trim()) metadata.notes = form.notes.trim()
      await onSave(metadata)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-border bg-background p-4"
    >
      <p className="text-sm font-semibold">Mudando para: {statusLabel(targetStatus)}</p>

      {targetStatus === "contacted" && (
        <Field label="Como você contatou?" htmlFor="cm">
          <select
            id="cm"
            disabled={isDisabled}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-60"
            value={form.contactMethod}
            onChange={(e) => setForm((f) => ({ ...f, contactMethod: e.target.value }))}
          >
            <option value="">—</option>
            {CONTACT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      {targetStatus === "negotiating" && (
        <Field label="Valor orçado" htmlFor="qv">
          <CurrencyInput
            name="quoted_value_cents"
            value={form.quotedValueCents}
            onChange={(cents) => setForm((f) => ({ ...f, quotedValueCents: cents }))}
            disabled={isDisabled}
          />
        </Field>
      )}

      {targetStatus === "won" && (
        <>
          <Field label="Valor fechado" htmlFor="cv" required>
            <CurrencyInput
              name="closed_value_cents"
              value={form.closedValueCents}
              onChange={(cents) => setForm((f) => ({ ...f, closedValueCents: cents }))}
              disabled={isDisabled}
            />
          </Field>
          {touched && form.closedValueCents === 0 && (
            <p className="text-xs text-destructive">
              Informe o valor fechado para registrar a receita.
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              id="bc"
              type="checkbox"
              disabled={isDisabled}
              className="size-4 rounded border-input disabled:opacity-60"
              checked={form.bookingConfirmed}
              onChange={(e) => setForm((f) => ({ ...f, bookingConfirmed: e.target.checked }))}
            />
            <label htmlFor="bc" className="text-sm">
              Reserva confirmada
            </label>
          </div>
        </>
      )}

      {targetStatus === "lost" && (
        <Field label="Motivo da perda" htmlFor="lr" required>
          <select
            id="lr"
            aria-label="motivo"
            disabled={isDisabled}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-60"
            value={form.lossReason}
            onChange={(e) => setForm((f) => ({ ...f, lossReason: e.target.value }))}
          >
            <option value="">—</option>
            {LOSS_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      {targetStatus === "lost" && touched && !form.lossReason && (
        <p className="text-xs text-destructive">
          Selecione um motivo para registrar a perda.
        </p>
      )}

      <Field label="Notas (opcional)" htmlFor="nt">
        <textarea
          id="nt"
          rows={3}
          maxLength={2000}
          disabled={isDisabled}
          className="w-full rounded-lg border border-input bg-card p-3 text-sm disabled:opacity-60"
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
      </Field>

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isDisabled}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isDisabled}>
          {submitting ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  )
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <div className="mt-1">{children}</div>
    </div>
  )
}
